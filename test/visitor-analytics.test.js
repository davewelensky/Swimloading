// The figures on /admin, the marks put on each visit, the Explore search matching and the outbound link labels.
// Each browser script is loaded through vm exactly as a page loads it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { linkKind, linkAction, secondaryLink, isOldYearLink } from '../api/_lib/event-links.js';
import { inTown } from '../api/explore/events.js';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const plain = (x) => JSON.parse(JSON.stringify(x));

function browser({ ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1', search = '', store = {}, blocked = false, webdriver = false } = {}) {
  const w = { navigator: { userAgent: ua, webdriver }, location: { search }, crypto: { randomUUID: () => 'id-' + Object.keys(store).length },
    localStorage: {
      getItem: (k) => { if (blocked) throw new Error('blocked'); return k in store ? store[k] : null; },
      setItem: (k, v) => { if (blocked) throw new Error('blocked'); store[k] = String(v); },
      removeItem: (k) => { delete store[k]; } },
    document: { body: null, addEventListener() {} }, setTimeout };
  w.window = w;
  vm.runInNewContext(read('sl-visit.js'), vm.createContext(w));
  return { v: w.slVisit, store };
}
const A = (() => { const w = {}; w.window = w; vm.runInNewContext(read('admin-analytics.js'), vm.createContext(w)); return w.slAnalytics; })();
const S = (() => { const w = {}; w.window = w; vm.runInNewContext(read('explore-search.js'), vm.createContext(w)); return w.slSearch; })();

let n = 0;
const row = (event_name, at, properties = null, user_id = null) => ({ id: ++n, event_name, created_at: at, properties, user_id });
const T = (d, h = 10, m = 0) => `2026-12-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+00:00`;

test('a visit carries an anonymous id that stays the same, and keeps the event properties', () => {
  const { v, store } = browser();
  const a = plain(v.props({ event_id: 'x' })), b = plain(v.props(null));
  assert.equal(a.event_id, 'x');
  assert.ok(a.vid && a.vid === b.vid && store.sl_vid === a.vid);
  assert.equal('bot' in a, false);
  assert.equal('internal' in a, false);
});

test('a browser that blocks storage still records the event, without an id', () => {
  const { v } = browser({ blocked: true });
  assert.deepEqual(plain(v.props({ a: 1 })), { a: 1 });
  assert.equal(v.setInternal(true), false);
});

test('declared crawlers are named; real phones are not', () => {
  const { v } = browser();
  assert.equal(v.botName('meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)'), 'meta');
  assert.equal(v.botName('Mozilla/5.0 (compatible; bingbot/2.0)'), 'bing');
  assert.equal(v.botName('Mozilla/5.0 (Linux; Android 6.0.1) (compatible; Googlebot/2.1)'), 'google');
  assert.equal(v.botName('SomethingBot/1.0'), 'other bot');
  assert.equal(v.botName('Mozilla/5.0 (Linux; Android 13; CUBOT X70) Chrome/120 Mobile'), null);
  assert.equal(v.botName('Mozilla/5.0 (Macintosh) Chrome/131 Safari/537.36'), null);
  assert.equal(v.botName('Mozilla/5.0 (Macintosh) Chrome/131', true), 'automation');
});

test('?sl_test=1 marks this browser as ours and ?sl_test=0 undoes it', () => {
  const store = {};
  assert.equal(browser({ search: '?sl_test=1', store }).v.props({}).internal, true);
  assert.equal(browser({ store }).v.props({}).internal, true);
  assert.equal('internal' in browser({ search: '?country=ZA&sl_test=0', store }).v.props({}), false);
  assert.equal(browser({ search: '?xsl_test=1' }).v.isInternal(), false);
});

test('one opening of a link is one event, however fast it is repeated', () => {
  const { v } = browser();
  const link = (href) => { const h = {}; return { href, addEventListener: (t, f) => { h[t] = f; }, fire: (t, e = {}) => h[t]({ type: t, button: 0, ...e }) }; };
  let hits = 0; const a = link('https://x.org/a'), again = link('https://x.org/a'), other = link('https://x.org/b');
  [a, again, other].forEach((l) => v.onOpen(l, () => hits++));
  a.fire('click'); a.fire('click'); again.fire('click');
  assert.equal(hits, 1);
  other.fire('auxclick', { button: 2 });                       // right-click opens a menu, not the page
  assert.equal(hits, 1);
  other.fire('auxclick', { button: 1 });
  assert.equal(hits, 2);
});

test('diagnostics are kept but never counted as visitors', () => {
  const r = A.build([
    row('story_card_eligible', T(10), { vid: 'a' }), row('story_event_duplicate_suppressed', T(10), null), row('ui_design_auto', T(10), null, 'u1'),
    row('explore_page_view', T(10), { vid: 'a' }), row('event_registration_click', T(10, 10, 1), { vid: 'a', event_id: 'e' })]);
  assert.deepEqual(plain(r.buckets), { visitor: 2, diagnostic: 3, internal: 0, automated: 0 });
  assert.equal(r.totalRows, 5);
  assert.equal(r.actions, 1);
  assert.equal(r.visitors.unique, 1, 'an account seen only in a diagnostic is not a visitor');
  assert.equal(r.events.find((e) => e.name === 'story_card_eligible').total, 1);
  assert.equal(r.events.find((e) => e.name === 'story_card_eligible').visitor, 0);
});

test('our testing: the chosen account, its signed-out browser and a marked browser are out; other admins and strangers are in', () => {
  const rows = [
    row('explore_page_view', T(10), { vid: 'ours' }, 'dave'),
    row('event_detail_view', T(11), { vid: 'ours', cta: 'register', event_id: 'e' }),      // same browser, signed out, later
    row('event_detail_view', T(11), { vid: 'phone', internal: true }),
    row('event_detail_view', T(9), { vid: 'phone' }),                                       // before it was marked
    row('explore_page_view', T(10), null, 'other-admin'),
    row('explore_page_view', T(10), { vid: 'stranger' }),
    row('explore_page_view', T(10), null)];
  const r = A.build(rows, { internalUserIds: ['dave'] });
  assert.equal(r.buckets.internal, 4);
  assert.equal(r.buckets.visitor, 3);
  assert.equal(r.visitors.unique, 2);
  assert.equal(r.visitors.unknownRows, 1);
  const all = A.build(rows, { internalUserIds: ['dave'], includeInternal: true });
  assert.equal(all.buckets.internal, 0);
  assert.equal(all.buckets.visitor, 7);
  assert.equal(A.build(rows).buckets.internal, 2, 'with no list, only the marked browser is ours');
});

test('declared crawlers are set apart and named', () => {
  const r = A.build([row('explore_search', T(10), { trigger: 'load', filters: ['country'], country: 'JP', bot: 'meta', vid: 'b1', results: 0 }),
    row('explore_search_no_results', T(10), { country: 'JP', bot: 'meta', vid: 'b1' })]);
  assert.equal(r.buckets.automated, 2);
  assert.deepEqual(plain(r.automatedBy), { meta: 2 });
  assert.equal(r.search.unsuccessful.length, 0);
  assert.equal(r.visitors.unique, 0);
});

test('unique, returning and sessions: signing in does not make a second visitor, days are Cape Town days', () => {
  const r = A.build([
    row('explore_page_view', T(10, 9), { vid: 'a' }), row('explore_page_view', T(10, 9, 10), { vid: 'a' }, 'u1'), row('explore_page_view', T(10, 12), { vid: 'a' }, 'u1'),
    row('explore_page_view', T(10, 21, 50), { vid: 'b' }), row('explore_page_view', T(10, 22, 5), { vid: 'b' }),      // 23:50 and 00:05 in Cape Town
    row('explore_page_view', T(10), null)]);
  assert.equal(r.visitors.unique, 2);
  assert.equal(r.visitors.signedIn, 1);
  assert.equal(r.visitors.returning, 1);
  assert.equal(r.visitors.sessions, 3);
  assert.equal(r.visitors.unknownRows, 1);
  assert.equal(r.daily['2026-12-10'].people, 2);
  assert.equal(r.daily['2026-12-11'].people, 1);
});

test('two accounts sharing one browser stay two people', () => {
  const r = A.build([row('explore_page_view', T(10), { vid: 's' }, 'u1'), row('explore_page_view', T(10), { vid: 's' }, 'u2')]);
  assert.equal(r.visitors.unique, 2);
});

test('percentages show small shares, and never round nearly all up to all', () => {
  assert.deepEqual([A.pct(0, 100), A.pct(1, 5000), A.pct(1, 200), A.pct(23, 554), A.pct(25, 396), A.pct(45, 100), A.pct(995, 1000), A.pct(1999, 2000), A.pct(5, 5), A.pct(1, 0)],
    ['0%', '<0.1%', '0.5%', '4.2%', '6.3%', '45%', '99.5%', '>99.9%', '100%', null]);
});

test('seven days is seven calendar days in Cape Town, not eight', () => {
  assert.equal(A.windowStart(7, Date.parse('2026-12-17T10:00:00Z')), '2026-12-10T22:00:00.000Z');
  assert.equal(A.windowStart(1, Date.parse('2026-12-17T22:30:00Z')), '2026-12-17T22:00:00.000Z');
});

test('searches: map moves and bare page loads are not searches; links are told from choices; rate uses measured rows', () => {
  const s = (props) => row('explore_search', T(10), props);
  const r = A.build([s({ trigger: 'load', filters: [], results: 625 }), s({ trigger: 'map', filters: ['x'], results: 0 }), s({ trigger: 'page', filters: ['country'], results: 9 }),
    s({ trigger: 'load', filters: ['country'], country: 'JP', results: 0 }), s({ trigger: 'filter', filters: ['country'], country: 'FR', results: 11 }),
    s({ trigger: 'text', filters: [], typed: 'atlantis', results: 0 }), s({ country: 'ZA' })]);
  assert.equal(r.search.all.count, 4);
  assert.equal(r.search.link.count, 1);
  assert.equal(r.search.chosen.count, 3);
  assert.equal(r.search.measured, 3, 'the old row did not record a result count');
  assert.equal(r.search.empty, 2);
  assert.equal(r.search.chosenEmpty, 1);
});

test('unsuccessful searches are grouped, with filters, dates and an honest reason', () => {
  const e = (d, p) => row('explore_search_no_results', T(d), p);
  const g = A.build([e(10, { trigger: 'load', filters: ['country'], country: 'JP', place: 'Honshu' }), e(12, { trigger: 'load', filters: ['country'], country: 'JP', place: 'Honshu' }),
    e(12, { trigger: 'filter', filters: ['country', 'minimum_distance_m', 'date_from'], country: 'ZA', minimum_distance_m: 10000, date_from: '2027-01-01', broader: 11 }),
    e(12, { trigger: 'text', typed: 'Atlantis', filters: [] }), e(9, { place: null })]).search.unsuccessful;
  assert.equal(g.length, 4);
  assert.equal(g[0].label, 'Honshu'); assert.equal(g[0].count, 2); assert.equal(g[0].fromLink, 2);
  assert.ok(g[0].first < g[0].last);
  assert.equal(g[0].reason, 'No upcoming races listed there');
  const za = g.find((x) => x.country === 'ZA');
  assert.deepEqual(plain(za.filters), ['country: ZA', 'distance: 10 km or more', 'from date: 2027-01-01']);
  assert.equal(za.reason, 'Filters: 11 swims without them');
  assert.equal(g.find((x) => x.typed).reason, 'No place or swim matches what was typed');
  assert.equal(g.find((x) => !x.label).reason, 'Not recorded (older row)');
});

test('a conversion needs the same visitor, the same visit and the same event', () => {
  const view = (vid, t, id = 'e1', cta = 'register') => row('event_detail_view', t, { vid, event_id: id, cta });
  const reg = (vid, t, id = 'e1') => row('event_registration_click', t, { vid, event_id: id, link: 'register' });
  const r = A.build([
    view('a', T(10, 9)), reg('a', T(10, 9, 5)), reg('a', T(10, 9, 6)),     // counts, once
    view('b', T(10, 9)), reg('b', T(10, 14)),                               // hours later: another visit
    view('c', T(10, 9)), reg('c', T(10, 9, 1), 'e2'),                       // another event
    view('d', T(10, 9), 'e1', 'website'),                                   // no registration link was offered
    row('event_registration_click', T(10, 9), { event_id: 'e1' })]);        // nobody known
  assert.deepEqual(plain(r.journey), { eligible: 3, registered: 1 });
  assert.equal(r.outbound.register.count, 5);
  assert.equal(r.outbound.register.unknown, 1);
  assert.equal(A.build([row('event_detail_view', T(1), { event_id: 'e' }), row('event_registration_click', T(1), { event_id: 'e' })]).journey.eligible, 0);
});

const places = [
  { label: 'South Africa', name: 'South Africa', alt: S.ALIASES.ZA }, { label: 'France', name: 'France' }, { label: 'United Kingdom', name: 'United Kingdom', alt: S.ALIASES.GB },
  { label: 'New York, United States', name: 'New York' }, { label: 'Cape Town, Western Cape', name: 'Cape Town', alt: ['South Africa Cape Town'] },
  { label: 'São Paulo, Brazil', name: 'São Paulo' }, { label: 'Cuma, Turkey', name: 'Cuma' }, { label: 'Marseille, France', name: 'Marseille' }];
const labels = (q) => S.match(places, q).items.map((x) => x.label);

test('search forgives case, spacing, accents, punctuation and other names', () => {
  assert.equal(labels('  cape   TOWN ')[0], 'Cape Town, Western Cape');
  assert.equal(labels('capetown')[0], 'Cape Town, Western Cape');
  assert.equal(labels('cape-town')[0], 'Cape Town, Western Cape');
  assert.equal(labels('sao paulo')[0], 'São Paulo, Brazil');
  assert.equal(labels('england')[0], 'United Kingdom');
  assert.equal(labels('new york united states')[0], 'New York, United States');
  assert.equal(S.match(places, 'france').fuzzy, false);
});

test('a misspelling is offered as a suggestion, never silently swapped; short or unrelated words find nothing', () => {
  const m = S.match(places, 'marsielle');
  assert.equal(m.fuzzy, true); assert.equal(m.items[0].label, 'Marseille, France');
  assert.equal(labels('fracne')[0], 'France');
  assert.deepEqual(plain(labels('cuba')), []);
  assert.deepEqual(plain(labels('atlantis')), []);
});

test('what is recorded of a typed search has contact details taken out', () => {
  assert.equal(S.sanitise('  Robben   Island '), 'Robben Island');
  assert.equal(S.sanitise('swim jo@example.com +27 82 555 1234 durban'), 'swim durban');
  assert.equal(S.sanitise('https://x.org/a?b=c'), null);
  assert.equal(S.sanitise('x'.repeat(200)).length, 60);
});

test('the town filter matches spelling variants of the town and nothing else', () => {
  const rows = [{ city: 'Cape Town' }, { city: 'CAPE  TOWN' }, { city: 'Cape Coral' }, { city: null }];
  assert.equal(inTown(rows, 'cape town').length, 2);
});

test('links are called what their address says they are', () => {
  for (const [u, k] of [['https://runsignup.com/Race/CA/X/Y', 'register'], ['https://www.entryninja.com/events/1', 'register'], ['https://swim.org/enter/', 'register'],
    ['https://swim.org/', 'website'], ['https://swim.org/training-center', 'website'], ['https://www.carpentryswim.org/', 'website'],
    ['https://oceanswims.com/event/x/', 'listing'], ['javascript:alert(1)', null], ['', null], [null, null]]) assert.equal(linkKind(u), k, u);
});

const today = '2026-12-17';
const ev = (o) => ({ status: 'announced', registration_status: 'unknown', start_date: '2027-06-01', registration_url: 'https://runsignup.com/Race/x', official_url: 'https://swim.org/', ...o });
test('registration is offered only where there is an entry page and entries are not shut', () => {
  const a = linkAction(ev(), today);
  assert.equal(a.label, 'Register with organiser');
  assert.match(a.note, /not confirmed that entries are open/);
  assert.equal(secondaryLink(ev(), a).label, 'Visit organiser website');
  assert.equal(linkAction(ev({ registration_status: 'open' }), today).note, 'Entries are open.');
  for (const o of [{ registration_status: 'closed' }, { registration_status: 'sold_out' }, { registration_status: 'not_open' }, { status: 'cancelled' }, { status: 'postponed' }, { start_date: '2026-06-01' }]) {
    const b = linkAction(ev(o), today);
    assert.notEqual(b.kind, 'register', JSON.stringify(o));
    assert.ok(b.note);
  }
});

test('the same home page in both columns is a website; last year\'s entry page is not this year\'s; no link is never invented', () => {
  const same = ev({ registration_url: 'https://swim.org/', official_url: 'https://www.swim.org' });
  assert.equal(linkAction(same, today).label, 'Visit organiser website');
  assert.equal(secondaryLink(same, linkAction(same, today)), null);
  assert.equal(isOldYearLink('https://raceroster.com/events/2026/1/x', '2027-06-01'), true);
  assert.equal(isOldYearLink('https://raceroster.com/events/2027/1/x', '2027-06-01'), false);
  assert.equal(linkAction(ev({ registration_url: 'https://raceroster.com/events/2026/1/x' }), today).kind, 'website');
  assert.equal(linkAction(ev({ registration_url: null, official_url: null }), today), null);
});

test('every page that posts analytics loads sl-visit.js first, and none posts without it', () => {
  const pages = [...fs.readdirSync(new URL('../partners/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => 'partners/' + f),
    'welcome.html', 'install.html', 'uk-challenge.html', 'live.html', 'explore.html'];
  for (const p of pages) {
    const s = read(p);
    if (!/rest\/v1\/analytics_events/.test(s)) continue;
    assert.ok(s.indexOf('/sl-visit.js') > -1 && s.indexOf('/sl-visit.js') < s.indexOf('analytics_events'), p);
    assert.match(s, /slVisit\.props\(/, p);
  }
});

test('an outbound link is tracked from one place only', () => {
  const x = read('explore.html'), h = read('api/events-handler.js');
  assert.equal((x.match(/explore_registration_click/g) || []).length, 1);
  assert.equal((h.match(/'event_registration_click'/g) || []).length, 1);
  assert.equal((h.match(/track\('event_detail_view'/g) || []).length, 1);
  assert.doesNotMatch(h, /regBtn|offBtn/);
});
