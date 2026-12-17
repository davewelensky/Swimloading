// What an event's outbound link honestly is.
//
// The crawler stores a "registration_url" for most events, but on 17 Dec 2026 it was the very same address as the official
// page for 488 of the 490 that had one, and most of those are home pages with nothing to enter on them. Calling them all
// "Enter this swim" promised a form that was not there. So the link is judged by its address: only a recognised entry
// system, or an address that says it is for entering, is offered as registration. Anything we are not sure of is offered as
// what it certainly is, a website. Used by the event page (api/events-handler.js) and the Explore cards (api/explore/events.js).

// Entry systems: the event's page there IS where you sign up.
const ENTRY_HOSTS = ['runsignup.com', 'paddlesignup.com', 'adventuresignup.com', 'active.com', 'activecommunities.com', 'raceroster.com',
  'raceentry.com', 'itsyourrace.com', 'clubassistant.com', 'raceid.com', 'my.raceresult.com', 'suomisport.fi', 'sportreach.com',
  'elitefeats.com', 'hyvesport.com', 'eventbrite.com', 'eventbrite.co.uk', 'eventbrite.com.au', 'entryninja.com', 'webscorer.com',
  'ultrasignup.com', 'bookitbee.com', 'sientries.co.uk', 'register-now.com.au', 'letsdothis.com', 'trisignup.com', 'ticketsignup.io'];

// Calendars and federation listings. Useful pages, but not the organiser's own, and they must not be called that.
const LISTING_HOSTS = ['raysnotebook.info', 'oceanswims.com', 'tritour.org', 'cronometrajeinstantaneo.com', 'svoem.org', 'ffneaulibre.fr',
  'uimaliitto.fi', 'usms.org', 'outdoorswimmer.com', 'openwaterpedia.com'];

// Whole words only, in the path or the first part of the host name ("center" and "carpentry" are not "enter" and "entry").
const ENTRY_WORD = /(^|[/_.-])(register|registration|registrations|enter|entry|entries|sign-?up|inscription|inscriptions|inscripcion|inscripciones|registro|anmeldung|anmalan|ilmoittautuminen|iscrizione|iscrizioni|inscricao|inscricoes)(?=$|[/_.-])/i;
const ENTRY_SUBDOMAIN = /^(enter|entry|entries|register|registration|signup|inscripciones)\./i;

const onHost = (host, list) => list.some((h) => host === h || host.endsWith(`.${h}`));

function parse(u) {
  if (!u) return null;
  try {
    const url = new URL(u);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    url.searchParams.delete('fbclid');   // somebody else's click id, copied along with a link
    return url;
  } catch { return null; }
}

/** 'register' | 'listing' | 'website' | null, from the address alone. */
export function linkKind(u) {
  const url = parse(u);
  if (!url) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (url.pathname.toLowerCase().endsWith('/meets.cfm')) return 'website';              // a club's list of meets, not this one
  const path = decodeURIComponent(url.pathname.replace(/%(?![0-9a-f]{2})/gi, '%25')).replace(/\.(html?|php|aspx?|cfm|pdf)$/i, '');
  if (onHost(host, ENTRY_HOSTS) || ENTRY_SUBDOMAIN.test(host) || ENTRY_WORD.test(path) || /^entry$/i.test(url.searchParams.get('pg') || '')) return 'register';
  return onHost(host, LISTING_HOSTS) ? 'listing' : 'website';
}

/** The address names an earlier year than the swim and not the swim's own: last season's page. */
export function isOldYearLink(u, startDate) {
  const year = Number(String(startDate || '').slice(0, 4));
  const url = parse(u);
  if (!year || !url) return false;
  const years = [...url.pathname.matchAll(/(?<!\d)(20[12]\d)(?!\d)/g)].map((m) => Number(m[1]));
  return years.length > 0 && Math.max(...years) < year;
}

const same = (a, b) => {
  const k = (u) => { const x = parse(u); return x ? (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + x.search).toLowerCase() : null; };
  return k(a) !== null && k(a) === k(b);
};

const LABELS = { register: 'Register with organiser', website: 'Visit organiser website', listing: 'View event listing' };

function describe(kind, url, note) {
  const u = parse(url);
  return { kind, url: u.toString(), host: u.hostname.replace(/^www\./, ''), label: LABELS[kind], note };
}

const asInfo = (u) => (linkKind(u) === 'listing' ? 'listing' : 'website');

/**
 * The one link to act on. Null when we have none: no address is ever made up.
 * ev: { status, registration_status, start_date, end_date, registration_url, official_url }
 */
export function linkAction(ev, today = new Date().toISOString().slice(0, 10)) {
  const reg = parse(ev.registration_url)?.toString() || null;
  const off = parse(ev.official_url)?.toString() || null;
  const info = off || reg;
  if (!info) return null;

  const last = ev.end_date || ev.start_date;
  const rs = ev.registration_status;
  const blocked = ev.status === 'cancelled' ? 'This swim is cancelled. Check with the organiser.'
    : ev.status === 'postponed' ? 'This swim is postponed. Check the new date with the organiser.'
    : (last && last < today) || ev.status === 'completed' ? 'This swim has already taken place.'
    : rs === 'sold_out' || ev.status === 'sold_out' ? 'This swim is sold out.'
    : rs === 'closed' ? 'Entries are closed.'
    : rs === 'not_open' ? 'Entries have not opened yet.'
    : rs === 'waitlist' ? 'This swim is full. The organiser may run a waiting list.'
    : null;
  if (blocked) return describe(asInfo(info), info, blocked);

  const entry = [reg, off].find((u) => u && linkKind(u) === 'register') || null;
  if (entry && isOldYearLink(entry, ev.start_date)) {
    const other = [off, reg].find((u) => u && !same(u, entry));
    return describe(asInfo(other || entry), other || entry, 'The entry link we hold is for an earlier year. Check with the organiser for this one.');
  }
  if (entry) {
    const open = rs === 'open' || rs === 'closing_soon';
    return describe('register', entry, open ? (rs === 'closing_soon' ? 'Entries are open and closing soon.' : 'Entries are open.')
      : 'Opens the entry page. We have not confirmed that entries are open.');
  }
  return asInfo(info) === 'listing'
    ? describe('listing', info, 'A swim calendar, not the organiser’s own site. Look there for how to enter.')
    : describe('website', info, 'We do not have a direct entry link. Look for entries on the organiser’s site.');
}

/** A second, different address worth offering beside the first. */
export function secondaryLink(ev, action) {
  if (!action || action.kind !== 'register') return null;
  const u = [ev.official_url, ev.registration_url].find((x) => parse(x) && !same(x, action.url));
  if (!u) return null;
  return { ...describe(asInfo(u), u, null) };
}
