// Small, dependency-free text helpers shared by the normalisation layer.
// Nothing here invents content — only whitespace/entity cleanup and
// truncation of text that was already extracted verbatim.

export function cleanText(text: string | null): string | null {
  if (!text) return null;
  const cleaned = text.replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : null;
}

// ── Undecoded characters ────────────────────────────────────────────────
//
// cheerio decodes entities in element text, so an <h1> arrives clean. A
// JSON-LD block does not go through that: its script body is raw text, and
// WordPress event plugins write the HTML-escaped title straight into the
// "name" field. Every undecoded name in the catalogue on 2026-11-11 came in
// that way (28 of 28 candidates had extraction_method = 'jsonld'):
//
//   "Sip, Savour &#038; Dine"                           Point Water Sports Club
//   "Sip, Savour %26 Dine"                              Durban Undersea Club
//   "YOG DAKAR 2026 &#8211; SENEGAL &#8211; NATACION"   CADDA
//   "Turks &amp; Caicos Race for the Conch"             Active.com
//
// and each became a title, a series name and a permanent slug
// (sip-savour-038-dine-2026). Nothing here invents content: an entity is
// replaced by the character it stands for, and anything not recognised is
// left exactly as it was found.

// Named entities worth knowing by name. Numeric forms (&#038; &#x2013;)
// need no table. Deliberately not the full HTML5 list of ~2,200: these are
// the ones that occur in event names and place names, and an unknown name
// falls through untouched rather than being guessed at.
const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', middot: '·', bull: '•',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»',
  deg: '°', copy: '©', reg: '®', trade: '™', euro: '€', pound: '£',
  frac12: '½', frac14: '¼', frac34: '¾', times: '×', ordm: 'º', ordf: 'ª',
  iexcl: '¡', iquest: '¿', szlig: 'ß',
  agrave: 'à', aacute: 'á', acirc: 'â', atilde: 'ã', auml: 'ä', aring: 'å', aelig: 'æ',
  ccedil: 'ç', egrave: 'è', eacute: 'é', ecirc: 'ê', euml: 'ë',
  igrave: 'ì', iacute: 'í', icirc: 'î', iuml: 'ï', ntilde: 'ñ',
  ograve: 'ò', oacute: 'ó', ocirc: 'ô', otilde: 'õ', ouml: 'ö', oslash: 'ø',
  ugrave: 'ù', uacute: 'ú', ucirc: 'û', uuml: 'ü', yacute: 'ý', yuml: 'ÿ',
  Agrave: 'À', Aacute: 'Á', Acirc: 'Â', Atilde: 'Ã', Auml: 'Ä', Aring: 'Å', AElig: 'Æ',
  Ccedil: 'Ç', Egrave: 'È', Eacute: 'É', Ecirc: 'Ê', Euml: 'Ë',
  Igrave: 'Ì', Iacute: 'Í', Icirc: 'Î', Iuml: 'Ï', Ntilde: 'Ñ',
  Ograve: 'Ò', Oacute: 'Ó', Ocirc: 'Ô', Otilde: 'Õ', Ouml: 'Ö', Oslash: 'Ø',
  Ugrave: 'Ù', Uacute: 'Ú', Ucirc: 'Û', Uuml: 'Ü', Yacute: 'Ý',
};

function codePointOrNull(code: number): string | null {
  // Control characters, surrogates and out-of-range values are not text a
  // title can contain; leaving the entity visible is better than emitting
  // a character nobody can see.
  if (!Number.isInteger(code) || code < 0x20 || code > 0x10ffff) return null;
  if (code >= 0x7f && code <= 0x9f) return null;
  if (code >= 0xd800 && code <= 0xdfff) return null;
  return String.fromCodePoint(code);
}

function decodeEntitiesOnce(text: string): string {
  return text.replace(/&(#[xX][0-9a-fA-F]{1,6}|#[0-9]{1,7}|[A-Za-z][A-Za-z0-9]{1,9});/g, (whole, body: string) => {
    if (body[0] === '#') {
      const hex = body[1] === 'x' || body[1] === 'X';
      const decoded = codePointOrNull(parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10));
      return decoded ?? whole;
    }
    return NAMED_ENTITIES[body] ?? whole;
  });
}

// HTML entities -> the characters they stand for. Safe on any extracted
// text, URLs included (an href copied out of markup carries &amp; too).
// Repeated because double-escaping is common in the wild — "&amp;#8211;"
// is one en dash that was escaped twice — and bounded so it always ends.
export function decodeHtmlEntities(text: string): string {
  let out = text;
  for (let pass = 0; pass < 3 && out.includes('&'); pass++) {
    const next = decodeEntitiesOnce(out);
    if (next === out) break;
    out = next;
  }
  return out;
}

// Percent-escapes in a NAME -> the characters they stand for: "%26" is an
// ampersand that was URL-encoded on its way into a JSON-LD field.
//
// For names and prose ONLY. Never call this on a URL: there "%26" is
// doing a job, and decoding it changes which page the URL points at.
//
// Three guards, because a percent sign also appears in honest text:
//   * a run is decoded only if it is valid UTF-8 as a whole — "%E2%80%93"
//     is an en dash, a lone "%E2" is not anything;
//   * the result may not contain a control character;
//   * the result may not be an ASCII letter or digit. No encoder escapes
//     those, so "%50" in "50%50 relay" is not an escaped "P" — it is text.
export function decodePercentEscapes(text: string): string {
  if (!text.includes('%')) return text;
  return text.replace(/(?:%[0-9A-Fa-f]{2})+/g, (run) => {
    let decoded: string;
    try {
      decoded = decodeURIComponent(run);
    } catch {
      return run;
    }
    if (/[\u0000-\u001f\u007f-\u009f]/.test(decoded)) return run;
    if (/[A-Za-z0-9]/.test(decoded)) return run;
    return decoded;
  });
}

// What an event NAME goes through before it is stored: both decodings,
// then the ordinary whitespace cleanup. The single place a name is made
// presentable, so the JSON-LD path, the table path and the AI path cannot
// disagree about what "&#038;" means.
export function decodeDisplayText(text: string | null): string | null {
  if (!text) return null;
  return cleanText(decodeHtmlEntities(decodePercentEscapes(text)));
}

export function truncateSummary(text: string | null, maxLength = 280): string | null {
  const cleaned = cleanText(text ? decodeHtmlEntities(text) : text);
  if (!cleaned) return null;
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

// The canonical name starts as the cleaned original name. Later phases
// (aggregator-source normalisation, brand-suffix stripping) belong to the
// dedupe-aware name normaliser in dedupe/normalize-name.ts, not here —
// this stays a plain, literal cleanup of what was actually found.
// Listing sites put their own furniture in the page <title>, and when that
// title becomes the event name it also becomes the SLUG — a permanent URL.
// Two real examples from 2026-08-05, both of which shipped:
//   "Lorne Pier to Pub – Ocean Swim in Lorne VIC | oceanswims.com"
//   "Swimjunkie Challenge: CARAMOAN 2026 Year10 - Pili, Camarines Sur October 04, 2026"
// giving slugs like ...-pili-camarines-sur-october-04-2026-2026.
//
// Every rule below is ANCHORED TO THE END and specific in shape. Precision
// over recall, the same standard rejectAsEventName() is held to: over-
// trimming silently renames a real swim, and a wrong name is harder to
// notice than a verbose one.
const TITLE_SUFFIX_RULES: { re: RegExp; why: string }[] = [
  // " | oceanswims.com" — a site suffix, identified by the dot. Requiring a
  // dot is what stops this eating "Swim | The Big One".
  { re: /\s*[|·]\s*[\w-]+\.[a-z]{2,}\s*$/i, why: 'site domain suffix' },
  // " – Ocean Swim in Lorne VIC" / " - Open Water Swim in X" — an SEO
  // descriptor, always "<something> Swim in <place>" at the very end.
  { re: /\s*[–—-]\s*(?:ocean|open water|sea|lake|river)\s+swim\s+in\s+.+$/i, why: 'SEO descriptor' },
  // A full date at the end: "October 04, 2026", "October 09 - 11, 2026",
  // "4 October 2026". Requires MONTH NAME + DAY + YEAR together, so a bare
  // trailing year survives — "Woda Bydgoska 2026" keeps its year, which is
  // part of the name.
  { re: /\s*[–—-]?\s*(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:\s*[–—-]\s*\d{1,2})?,?\s+\d{4}\s*$/i, why: 'trailing date' },
  { re: /\s*[–—-]?\s*\d{1,2}\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}\s*$/i, why: 'trailing date' },
  // " - Pili, Camarines Sur" / " - Miami, FL" — a trailing "City, Region".
  // Requires the comma AND a leading dash, so "Bosphorus Cross-Continental
  // Swim" is untouched (no comma) and "Baltimore Wet Weekend" is untouched
  // (no dash-comma tail).
  { re: /\s+[–—-]\s+[\p{L}'.\s]{2,40},\s*[\p{L}\s]{2,40}\s*$/u, why: 'trailing city, region' },
];

function stripTitleSuffixes(cleaned: string | null): string | null {
  let name = cleaned;
  if (!name) return name;

  // Applied repeatedly: active.com stacks a location AND a date, and each
  // rule only strips its own shape.
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const { re } of TITLE_SUFFIX_RULES) {
      const stripped = name.replace(re, '').trim();
      // NEVER strip down to nothing or near-nothing. If a rule would eat
      // most of the name, the name was probably not what the rule assumed,
      // and a verbose title beats a mangled one.
      if (stripped && stripped !== name && stripped.length >= 4) {
        name = stripped;
        changed = true;
      }
    }
    if (!changed) break;
  }

  return cleanText(name);
}

export function deriveCanonicalName(originalName: string | null): string | null {
  // Decoded FIRST, so the suffix rules see the dash that "&#8211;" stands
  // for rather than its digits, and so the stored name — which becomes the
  // public title and the slug — never carries an escape.
  return stripTitleSuffixes(decodeDisplayText(originalName));
}

// The name this candidate WOULD have been given before names were decoded
// (i.e. before 2026-11-11). Exists for one caller: db/persist.ts uses it to
// find the row a candidate was stored under while its name still read
// "Sip, Savour &#038; Dine", so the decoded name updates that row instead
// of inserting a twin beside it. Not for display, ever.
export function legacyUndecodedCanonicalName(originalName: string | null): string | null {
  return stripTitleSuffixes(cleanText(originalName));
}

// A name that is not a name.
//
// The Midmar Mile publishes its start-wave schedule on one page, and the
// AI extractor faithfully transcribed each wave as an event: "Disabled,
// Pope-Ellis and 71yr/over", "Boys 13 Years and Under & Men 31 Years and
// Older", "Event 1", "EVENT 3 – RACE/ENTRY INFORMATION". Five of them
// reached the live catalogue before anyone noticed, and one of those is a
// disability category presented to the public as a swim you can enter.
//
// The prompt now says a wave is not an event. This is the part that does
// not depend on a model agreeing: three high-precision classes, each of
// which a genuine open-water race is essentially never called.
const NOT_A_NAME: { test: RegExp; why: string }[] = [
  {
    // "Event 1", "Race 3", "Wave 2", "Heat 4" — a position in a schedule,
    // not what anyone calls the swim.
    test: /^(?:event|race|wave|heat|group|start|leg)\s*[-–—:.]?\s*\d*$/i,
    why: 'a numbered placeholder rather than the name of a swim',
  },
  {
    // Page furniture that happened to sit in a heading.
    test: /\b(?:race\s*\/\s*entry|entry|event)\s+information\b/i,
    why: 'a page section heading rather than the name of a swim',
  },
  {
    // Age brackets and start categories. No open-water race is called
    // "71yr/over" — that is who starts in that wave, not what it is.
    test: new RegExp(
      [
        // "71 yr and over", "13 Years and Under"
        '\\b\\d+\\s*(?:yr|years?)\\b.*\\b(?:and\\s+)?(?:over|older|under)\\b',
        // "71yr/over"
        '\\byrs?\\s*\\/\\s*over\\b',
        '\\byears?\\s+and\\s+(?:older|under)\\b',
        // "14 Years to 30 Years" — a bracket expressed as a range rather
        // than an over/under, which the first pattern misses entirely.
        '\\b\\d+\\s*(?:yr|years?)\\s+to\\s+\\d+\\s*(?:yr|years?)\\b',
        // "9-10 years", "11–12 yrs" — the same bracket written with a
        // hyphen, which is how a junior entry table usually prints it.
        // Anchored, because "Swim 5-10 Years On" would be a real name.
        '^\\d{1,2}\\s*[-–—]\\s*\\d{1,2}\\s*(?:yr|yrs|years?)$',
      ].join('|'),
      'i'
    ),
    why: 'an age category, which describes who starts in a wave rather than a swim',
  },
  {
    // A bare distance: "10K", "2.5K", "1 Mile", "1500m". The whole name is
    // the length of the swim, so it is one of the ways to enter something
    // — rule 4's distanceText — not a thing with a name. Anchored to the
    // entire string, because every real race that states a distance also
    // says what it is: "Swim Serpentine 10K", "Midmar Mile".
    test: /^\d+(?:[.,]\d+)?\s*(?:k|km|m|mi|mile|miles|metres|meters|yd|yards?)$/i,
    why: 'a distance rather than the name of a swim',
  },
  {
    // Standard race formats and entry tiers, whole-string only. A multisport
    // festival sells "Sprint", "Olympic", "Middle" and "Half Marathon" as
    // the ways in; none of them is what anyone calls the race. Anchoring is
    // doing all the work here — "Bosphorus Cross-Continental Marathon" and
    // "Capri-Napoli Marathon" are real swims and must survive, and they do,
    // because the format word is never the entire name of a real event.
    test: /^(?:(?:super|ultra)\s+)?(?:sprint|olympic|standard|middle|long|short|full)(?:\s+(?:plus|distance))?$|^(?:half\s+)?marathon$|^(?:starter|novice|beginner|intermediate|advanced|elite)$/i,
    why: 'a race format or entry tier rather than the name of a swim',
  },
  {
    // Entry classifications: "Company Teams", "Non-Company Teams",
    // "Corporate Teams". Who you enter AS, not what you enter. Anchored to
    // the whole string on purpose — a real race called "Team Relay Swim"
    // or "Cape Town Corporate Challenge" must survive.
    // "Family Teams" added 2026-11-11: the Midmar Mile's own entry page
    // lists it beside the company ones, and it was live as a swim.
    test: /^(?:non[-\s]?)?(?:company|corporate|club|school|social|family)\s+teams?$/i,
    why: 'an entry classification rather than a swim',
  },
  {
    // Page furniture a model transcribed as an event because it sat in the
    // slot where an event name goes. "Coming Soon!" and "CLASSIFIED" were
    // both live on 2026-11-11, read off the Across the Lake Swim series
    // page. Whole-string only: "Coming Soon Swim Series" would be a name.
    test: /^(?:coming\s+soon|to\s+be\s+(?:announced|confirmed)|tba|tbc|classified)[\s!.…]*$/i,
    why: 'a placeholder rather than the name of a swim',
  },
  {
    // The whole name is one activity word: "Swim", "Run". Both were live on
    // 2026-11-11. A leg of something, or a column heading — never what a
    // swim is called. Whole-string only, so "Swim the Loop" is untouched.
    test: /^(?:swim|run|bike|ride|walk)$/i,
    why: 'a bare activity word rather than the name of a swim',
  },
];

export function rejectAsEventName(name: string | null): string | null {
  if (!name) return null;
  const trimmed = name.trim();
  if (!trimmed) return null;
  for (const rule of NOT_A_NAME) {
    if (rule.test.test(trimmed)) return rule.why;
  }
  return null;
}
