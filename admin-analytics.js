/* admin-analytics.js — turns raw analytics_events rows into the figures on /admin.
 *
 * Pure functions, no page access, so test/admin-analytics.test.js can run exactly what the dashboard runs.
 *
 * Every row lands in exactly one bucket and none is dropped:
 *   diagnostic  the app reporting on itself (a story card was eligible, an email was sent). Nobody did anything.
 *   internal    our own testing: a chosen account, or a browser marked with ?sl_test=1 (see sl-visit.js).
 *   automated   a declared crawler or driven browser, marked by sl-visit.js when the row was written.
 *   visitor     everything else. These are the only rows in the visitor figures.
 *
 * What a row cannot tell us is said, not guessed. Rows written before sl-visit.js (and any from a browser that blocks
 * storage) have no account and no visitor id: they are visitor activity of UNKNOWN origin, counted as actions, and
 * reported separately because crawlers are known to be among them.
 */
(function (root) {
  'use strict';

  var TZ = 'Africa/Johannesburg';
  var SESSION_GAP_MS = 30 * 60 * 1000;

  var DIAGNOSTIC = { ui_design_auto: 1, welcome_email_sent: 1, welcome_email_failed: 1 };
  var DIAGNOSTIC_RE = /_(eligible|duplicate_suppressed|duplicate_display_suppressed|generated|generation_failed|load_failed|failed_fallback|pending_verification)$/;
  // Something was put in front of a person, or a page opened. Not something they chose to do.
  var VIEW_RE = /_(page_view|newsletter_view|detail_view|view|viewed|shown|opened|earned|standalone)$/;
  var SEARCH = 'explore_search', EMPTY = 'explore_search_no_results';
  var DETAIL = 'event_detail_view';
  var REGISTER = { event_registration_click: 1, explore_registration_click: 1 };
  var ORGANISER = { event_official_link_click: 1, explore_official_link_click: 1 };

  function props(row) { return (row && row.properties) || {}; }
  function isDiagnostic(name) { return DIAGNOSTIC[name] === 1 || DIAGNOSTIC_RE.test(name); }

  // Moving the map or turning a page re-runs the query but is not somebody looking for something, and opening Explore with
  // nothing chosen is a page view. Rows from before `trigger` existed count when they carried a filter or a place.
  function isRealSearch(row) {
    var p = props(row);
    if (p.trigger === 'map' || p.trigger === 'page') return false;
    if (p.typed) return true;
    if (Array.isArray(p.filters)) return p.filters.length > 0;
    return !!(p.place || p.country || p.region || p.minimum_distance_m || p.water_type);
  }
  // Opened already filtered, from a link on a spot or crossing page: nobody typed or chose anything on Explore.
  function searchOrigin(row) { return props(row).trigger === 'load' ? 'link' : 'chosen'; }

  function kind(row) {
    var n = row.event_name;
    if (isDiagnostic(n)) return 'diagnostic';
    if (n === EMPTY) return 'note';                       // says how a search went; the search itself is already a row
    if (n === SEARCH) return isRealSearch(row) && searchOrigin(row) === 'chosen' ? 'action' : 'view';
    return VIEW_RE.test(n) ? 'view' : 'action';
  }

  function dayKey(iso) { return new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ }); }

  // The last `days` whole calendar days in Cape Town, today included. SAST has no daylight saving.
  function windowStart(days, now) {
    var today = dayKey(now || Date.now());
    return new Date(Date.parse(today + 'T00:00:00+02:00') - (days - 1) * 86400000).toISOString();
  }

  // Small shares must not read as nothing, and nearly all must not read as all.
  function pct(n, d) {
    if (!d) return null;
    var v = n / d * 100;
    if (n === 0) return '0%';
    if (v < 0.1) return '<0.1%';
    if (n < d && v > 99.9) return '>99.9%';
    if (v < 10 || (v > 90 && n < d)) return (Math.round(v * 10) / 10) + '%';
    return Math.round(v) + '%';
  }

  // Who each row belongs to. A browser id seen signed in to exactly one account is that swimmer; two accounts on one
  // browser (a shared computer) cannot be told apart when signed out, so that browser stays its own visitor.
  function identify(rows, internalUsers) {
    var usersOf = {}, oursVid = {};
    rows.forEach(function (r) {
      var v = props(r).vid;
      if (!v) return;
      if (r.user_id) { (usersOf[v] = usersOf[v] || {})[r.user_id] = 1; if (internalUsers.has(r.user_id)) oursVid[v] = 1; }
      if (props(r).internal === true) oursVid[v] = 1;
    });
    return {
      key: function (r) {
        if (r.user_id) return 'u:' + r.user_id;
        var v = props(r).vid;
        if (!v) return null;
        var us = usersOf[v] ? Object.keys(usersOf[v]) : [];
        return us.length === 1 ? 'u:' + us[0] : 'v:' + v;
      },
      internal: function (r) {
        if (props(r).internal === true) return true;
        if (r.user_id) return internalUsers.has(r.user_id);
        return !!oursVid[props(r).vid];
      }
    };
  }

  function build(rows, opts) {
    opts = opts || {};
    rows = rows.slice().sort(function (a, b) { return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0; });
    var ours = new Set(opts.internalUserIds || []);
    var who = identify(rows, ours);
    var out = {
      totalRows: rows.length,
      buckets: { visitor: 0, diagnostic: 0, internal: 0, automated: 0 },
      automatedBy: {}, daily: {}, events: {},
      views: 0, actions: 0
    };
    var kept = [], people = {}, unknownRows = 0, unknownActions = 0;

    rows.forEach(function (r) {
      var k = kind(r), bucket = 'visitor';
      if (k === 'diagnostic') bucket = 'diagnostic';
      else if (!opts.includeInternal && who.internal(r)) bucket = 'internal';
      else if (props(r).bot) bucket = 'automated';
      out.buckets[bucket]++;
      if (bucket === 'automated') out.automatedBy[props(r).bot] = (out.automatedBy[props(r).bot] || 0) + 1;
      var ev = out.events[r.event_name] = out.events[r.event_name] || { name: r.event_name, kind: k === 'note' ? 'view' : k, total: 0, visitor: 0, people: {} };
      ev.total++;
      if (k === 'action') ev.kind = 'action';
      if (bucket !== 'visitor') return;
      ev.visitor++;
      kept.push(r);
      if (k !== 'note') {
        out[k === 'action' ? 'actions' : 'views']++;
        var d = dayKey(r.created_at);
        var day = out.daily[d] = out.daily[d] || { actions: 0, views: 0, people: {} };
        day[k === 'action' ? 'actions' : 'views']++;
      }
      var key = who.key(r);
      if (!key) { unknownRows++; if (k === 'action') unknownActions++; return; }
      ev.people[key] = 1;
      var t = Date.parse(r.created_at);
      var p = people[key] = people[key] || { days: {}, last: 0, sessions: 0, acted: false };
      if (t - p.last > SESSION_GAP_MS) p.sessions++;
      p.last = t; p.days[dayKey(r.created_at)] = 1;
      if (k === 'action') p.acted = true;
      if (out.daily[dayKey(r.created_at)]) out.daily[dayKey(r.created_at)].people[key] = 1;
    });

    var keys = Object.keys(people);
    out.visitors = {
      unique: keys.length,
      signedIn: keys.filter(function (k) { return k[0] === 'u'; }).length,
      anonymous: keys.filter(function (k) { return k[0] === 'v'; }).length,
      returning: keys.filter(function (k) { return Object.keys(people[k].days).length > 1; }).length,
      acted: keys.filter(function (k) { return people[k].acted; }).length,
      sessions: keys.reduce(function (n, k) { return n + people[k].sessions; }, 0),
      unknownRows: unknownRows, unknownActions: unknownActions
    };
    Object.keys(out.daily).forEach(function (d) { out.daily[d].people = Object.keys(out.daily[d].people).length; });
    out.events = Object.keys(out.events).map(function (n) { var e = out.events[n]; e.people = Object.keys(e.people).length; return e; })
      .sort(function (a, b) { return b.visitor - a.visitor || b.total - a.total; });

    out.search = searchFigures(kept, who);
    out.outbound = outboundFigures(kept, who);
    out.journey = journey(kept, who);
    return out;
  }

  function tally(rows, who) {
    var seen = {}, known = 0;
    rows.forEach(function (r) { var k = who.key(r); if (k) { seen[k] = 1; known++; } });
    return { count: rows.length, people: Object.keys(seen).length, unknown: rows.length - known };
  }

  function searchFigures(rows, who) {
    var searches = rows.filter(function (r) { return r.event_name === SEARCH && isRealSearch(r); });
    var split = function (o) { return searches.filter(function (r) { return searchOrigin(r) === o; }); };
    // The search row's own result count. Rows from before it was recorded cannot say, so they leave the rate alone.
    var known = searches.filter(function (r) { return typeof props(r).results === 'number'; });
    var empty = function (list) { return list.filter(function (r) { return props(r).results === 0; }); };
    var chosen = split('chosen'), link = split('link');
    return {
      all: tally(searches, who), chosen: tally(chosen, who), link: tally(link, who),
      measured: known.length, empty: empty(known).length,
      chosenMeasured: known.filter(function (r) { return searchOrigin(r) === 'chosen'; }).length,
      chosenEmpty: empty(chosen).length, linkEmpty: empty(link).length,
      unsuccessful: groupEmpty(rows.filter(function (r) { return r.event_name === EMPTY; }), who)
    };
  }

  var FILTER_WORDS = { country: 'country', region: 'region', city: 'town', minimum_distance_m: 'distance', water_type: 'water',
    date_from: 'from date', date_to: 'to date', dates: 'dates', weekend_only: 'weekends only', entries_open: 'entries open',
    confirmed_only: 'confirmed only', include_multisport: 'triathlon included', bookable: 'bookable' };

  function describeFilters(p) {
    var out = [];
    (Array.isArray(p.filters) ? p.filters : []).forEach(function (f) {
      var v = p[f];
      out.push((FILTER_WORDS[f] || String(f).replace(/_/g, ' ')) + (v != null && v !== true && v !== '' ? ': ' + (f === 'minimum_distance_m' ? (v / 1000) + ' km or more' : v) : ''));
    });
    return out;
  }

  // Why it found nothing, as far as the row itself shows. `narrow` = filters beyond the place.
  function emptyReason(p) {
    var narrow = (Array.isArray(p.filters) ? p.filters : []).filter(function (f) { return ['country', 'region', 'city'].indexOf(f) < 0; });
    if (p.typed) return 'No place or swim matches what was typed';
    if (p.broader > 0) return 'Filters: ' + p.broader + (p.broader === 1 ? ' swim' : ' swims') + ' without them';
    if (narrow.some(function (f) { return /^date|weekend/.test(f); })) return 'Dates or other filters, or nothing listed';
    if (narrow.length) return 'Filters, or nothing listed';
    if (p.country || p.region || p.city) return 'No upcoming races listed there';
    if (p.place) return 'No races listed for that place';
    return 'Not recorded (older row)';
  }

  function groupEmpty(rows, who) {
    var groups = {};
    rows.forEach(function (r) {
      var p = props(r), filters = describeFilters(p);
      var label = p.typed || p.place || p.city || p.region || p.country || null;
      var id = [String(label || '').toLowerCase().trim(), p.country || '', filters.join('|')].join('~');
      var g = groups[id] = groups[id] || { label: label, typed: !!p.typed, country: p.country || null, filters: filters, count: 0, people: {}, unknown: 0,
        fromLink: 0, first: r.created_at, last: r.created_at, reason: emptyReason(p) };
      g.count++; g.last = r.created_at;
      if (searchOrigin(r) === 'link') g.fromLink++;
      var k = who.key(r); if (k) g.people[k] = 1; else g.unknown++;
    });
    return Object.keys(groups).map(function (id) { var g = groups[id]; g.people = Object.keys(g.people).length; return g; })
      .sort(function (a, b) { return b.count - a.count || (a.last < b.last ? 1 : -1); });
  }

  function outboundFigures(rows, who) {
    var pick = function (names) { return tally(rows.filter(function (r) { return names[r.event_name]; }), who); };
    var views = {}; views[DETAIL] = 1;
    return { detailViews: pick(views), register: pick(REGISTER), organiser: pick(ORGANISER) };
  }

  // The only figure here that may be called a conversion: the same visitor, in the same visit, opened an event page that
  // offered a registration link and then used it. Everything else on the dashboard is a count of actions.
  function journey(rows, who) {
    var last = {}, offered = {}, eligible = {}, done = {};
    rows.forEach(function (r) {
      var key = who.key(r);
      if (!key) return;
      var t = Date.parse(r.created_at), p = props(r);
      if (!last[key] || t - last[key] > SESSION_GAP_MS) offered[key] = {};
      last[key] = t;
      if (r.event_name === DETAIL && p.cta === 'register' && p.event_id) { offered[key][p.event_id] = 1; eligible[key] = 1; }
      if (r.event_name === 'event_registration_click' && offered[key][p.event_id]) done[key] = 1;
    });
    return { eligible: Object.keys(eligible).length, registered: Object.keys(done).length };
  }

  root.slAnalytics = { build: build, kind: kind, isDiagnostic: isDiagnostic, isRealSearch: isRealSearch, pct: pct, dayKey: dayKey, windowStart: windowStart,
    emptyReason: emptyReason, describeFilters: describeFilters };
})(typeof window !== 'undefined' ? window : globalThis);
