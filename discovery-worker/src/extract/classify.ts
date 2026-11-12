import { EVENT_TYPES, type Classification, type Discipline, type EventType } from '../domain/enums.js';
import { standardTriathlonSwimDistances } from '../normalize/distance.js';
import { decodeDisplayText } from '../normalize/text.js';

export interface ClassificationInput {
  categoryHint: string | null;
  waterBodyHint: string | null;
  hasSeparateSwimEntry: boolean | null;
  // Real-world text signals. Fixtures declare a categoryHint attribute;
  // no actual website does, so without these every real page classified
  // as 'unclassified' — which scoreCandidate treats as a hard veto,
  // force-rejecting perfectly good candidates. See the note below.
  titleText?: string | null;
  descriptionText?: string | null;
  urlPath?: string | null;
  // discovery_sources.source_type for the source this page came from.
  // A club or open-water governing body publishing a dated swim is
  // meaningful corroboration, and it is admin-curated rather than
  // inferred — we chose to trust that source when we enabled it.
  sourceType?: string | null;
}

export interface ClassificationResult {
  classification: Classification;
  eligible: boolean;
  // 'open_water' unless the page is a multisport race whose swim leg we
  // could actually identify. Never inferred from the event's name alone.
  discipline: Discipline;
  reasons: string[];
  warnings: string[];
}

const EVENT_TYPE_SET = new Set<string>(EVENT_TYPES);

// ── Multilingual signal vocabularies ────────────────────────────────────
// Matched against diacritic-folded, lowercased text, so "travesía" and
// "travesia" both hit. Kept as phrases rather than single words wherever
// a single word would be ambiguous ("swim" alone means very little).

const OPEN_WATER_PHRASES = [
  // English
  'open water', 'openwater', 'ows', 'sea swim', 'ocean swim', 'lake swim', 'river swim',
  'bay swim', 'harbour swim', 'harbor swim', 'island swim', 'crossing', 'marathon swim',
  'channel swim', 'wild swim', 'beach swim', 'pier to pub', 'round the island',
  // Spanish / Portuguese
  'aguas abiertas', 'agua abierta', 'travesia', 'cruce a nado', 'aguas abertas',
  'travessia', 'maratona aquatica', 'mar aberto',
  // French
  'eau libre', 'traversee', 'nage en eau libre', 'nage libre en mer',
  // German
  'freiwasser', 'freigewasser', 'seequerung', 'seeuberquerung', 'seeschwimmen',
  // Italian
  'acque libere', 'traversata', 'nuoto in acque libere', 'miglio marino',
  // Dutch
  'openwaterzwemmen', 'open water zwemmen', 'zwemloop',
  // Nordic
  'abent vand', 'apent vann', 'oppet vatten', 'oppetvatten', 'avovesi', 'avovesiuinti',
  'vidavatnssund', 'havsim',
  // Polish / Czech / Croatian / Slovenian
  'woda otwarta', 'wody otwarte', 'plywanie na wodach otwartych', 'daljinsko plivanje',
  'otvorene vode', 'dalkove plavani',
  // Turkish / Greek
  'acik su', 'acik deniz', 'bogaz', 'anoichtis thalassis', 'diaplous',
  // Japanese (romanised + native)
  'オープンウォーター', '遠泳', '横断',
];

// A pool signal is a hard veto — an indoor gala is never an open-water
// opportunity however well it scores otherwise.
const POOL_PHRASES = [
  'swimming pool', 'indoor pool', 'piscina', 'piscine', 'hallenbad', 'schwimmhalle',
  'zwembad', 'simhall', 'uimahalli', 'basen', 'bazen', 'kapali havuz',
  'short course', 'long course', '25m pool', '50m pool', 'scm', 'lcm',
];

// A multisport page states its swim leg explicitly or it does not. This
// looks for a distance sitting next to a swim word — "1.9 km swim",
// "natation : 1,9 km", "水泳 1.5km" — which is the page telling us how far
// the swim is, in its own words.
//
// The old gate for this was `hasSeparateSwimEntry`, read from a
// `.category-hint[data-separate-swim-entry]` attribute that exists only in
// the test fixtures. On every real page it is null, so the include path
// was unreachable and 94 of 787 candidates — 12% of everything crawled —
// were discarded by a rule that had never once evaluated real evidence.
//
// Requiring the distance is deliberate. A triathlon page lists bike and
// run distances too, so "any number on the page" would file a 90km bike
// leg as a swim. The swim word has to be adjacent.
const SWIM_WORDS =
  'swim|swimming|nage|natation|nuoto|nado|natacao|natacion|schwimmen|zwemmen|simning|svomming|uinti|plywanie|plivanje|yuzme|kolympi|水泳|スイム';
const DISTANCE_UNIT = '(?:km|k|m|mi|miles?|metres?|meters?|kms)';

const SWIM_LEG_PATTERNS: RegExp[] = [
  // "1.9 km swim", "3,8km natation"
  new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${DISTANCE_UNIT}\\s*(?:of\\s+)?(?:${SWIM_WORDS})\\b`, 'i'),
  // "swim: 1.9 km", "natation 1,9 km", "Schwimmen – 3.8 km"
  new RegExp(`(?:${SWIM_WORDS})\\s*[:\\-–—]?\\s*(\\d+(?:[.,]\\d+)?)\\s*${DISTANCE_UNIT}\\b`, 'i'),
];

// fold() replaces every non-alphanumeric run with a space, which is right
// for phrase matching and fatal for distances: "1.9km" becomes "1 9km" and
// "3,8 km" becomes "3 8 km", so Ironman 70.3 and every European decimal
// silently failed to register a swim leg. This keeps the separators.
function foldKeepingNumbers(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^\p{L}\p{N}.,:–—-]+/gu, ' ')
    .trim();
}

function foldedText(input: ClassificationInput): string {
  return [
    foldKeepingNumbers(input.titleText),
    foldKeepingNumbers(input.descriptionText),
    foldKeepingNumbers(input.urlPath),
  ]
    .filter(Boolean)
    .join(' ');
}

// A standard format name states the swim leg as surely as printing the
// metres does — World Triathlon defines them. Only consulted once a page
// is already known to be multisport, so "Sprint" on an open-water listing
// is never read as 750 m.
function statedSwimLeg(text: string): string | null {
  for (const re of SWIM_LEG_PATTERNS) {
    const m = re.exec(text);
    if (m) return m[0].trim();
  }
  return null;
}

// A lesson, a class, a clinic or a training camp is not a swim you enter.
// These are the phrases that say so, in the languages the crawler already
// handles. Matched against title, description AND url path — Active.com
// files a Fort Worth swimming lesson under
// /water-sports/swimming-classes/summer-event-adapted-luau-2026, and on
// 2026-08-05 that reached the public catalogue as an open water swim
// because nothing in any list matched it and the fallthrough is "eligible".
//
// Deliberately narrow. "clinic" and "camp" appear in plenty of legitimate
// race names ("Camp Nou", a race with a coaching clinic attached), so they
// are only listed in forms that are unambiguous as a page's SUBJECT:
// "swim clinic", "training camp", not the bare word.
const NON_RACE_PHRASES = [
  'swimming-classes', 'swimming classes', 'swim class', 'swim classes',
  'swim lesson', 'swim lessons', 'swimming lesson', 'swimming lessons',
  'learn to swim', 'learn-to-swim',
  'swim clinic', 'swimming clinic', 'training camp', 'swim camp',
  'coaching session', 'squad training', 'masters training',
  'aqua aerobics', 'water aerobics', 'swimming course',
  // non-English, matching the multilingual reach of the other lists
  'natation cours', 'cours de natation', 'schwimmkurs', 'schwimmunterricht',
  'clases de natacion', 'curso de natacion', 'aula de natacao',
  'zwemles', 'simskola', 'nauka plywania',
];

const TRIATHLON_PHRASES = [
  'triathlon', 'triatlon', 'triathlete', 'aquathlon', 'aquabike', 'swimrun',
  'ironman', 'duathlon',
];

// Words that suggest a page is a past-results write-up rather than an
// upcoming opportunity.
const RESULT_PHRASES = [
  'results', 'resultados', 'resultats', 'ergebnisse', 'risultati', 'uitslagen',
  'wyniki', 'sonuclar', 'race report', 'recap',
];

// Event-type refinements, checked only once we know it IS open water.
const TYPE_PHRASES: { type: EventType; phrases: string[] }[] = [
  { type: 'charity_swim', phrases: ['charity', 'fundrais', 'in aid of', 'beneficio', 'caritativ'] },
  { type: 'marathon_swim', phrases: ['marathon swim', 'maratona', 'maraton', 'ultra swim', 'channel swim'] },
  { type: 'swim_festival', phrases: ['festival', 'swim week', 'fest'] },
  { type: 'guided_swim', phrases: ['guided', 'escorted', 'gefuhrt', 'guiada'] },
  { type: 'swim_camp', phrases: ['camp', 'clinic', 'training week', 'stage de'] },
  { type: 'recurring_group_swim', phrases: ['weekly', 'every saturday', 'every sunday', 'club swim', 'social swim'] },
];

function fold(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function matchAny(haystack: string, phrases: string[]): string | null {
  for (const p of phrases) {
    const needle = fold(p);
    if (needle && haystack.includes(needle)) return p;
  }
  return null;
}

// Whole-word variant. A plain substring test is right for most of the
// vocabularies here — they are stems on purpose — but it is WRONG for the
// non-race list, where 'swim class' matches inside "Swim Classic". Rip View
// Swim Classic and Point Leo Swim Classic are real races that a substring
// test files as swimming lessons. fold() has already reduced the text to
// space-separated tokens, so a space-padded search IS a word-boundary
// search and needs no regex per phrase.
function matchAnyWord(haystack: string, phrases: string[]): string | null {
  const padded = ` ${haystack} `;
  for (const p of phrases) {
    const needle = fold(p);
    if (needle && padded.includes(` ${needle} `)) return p;
  }
  return null;
}

// Source types we accept as corroboration that a dated swim listing is an
// open-water opportunity. An 'aggregator' is excluded on purpose: it lists
// everything, so its nature tells us nothing about any single event.
const SWIM_AUTHORITY_SOURCE_TYPES = new Set(['club', 'organiser', 'governing_body']);

// ── Title-only signals ─────────────────────────────────────────────────
//
// A national federation's calendar covers every aquatic discipline, and
// the title is where it says which one. Uimaliitto (Finland) had 21 live
// events of which 20 were pool galas, coaching courses or diving — and the
// title said so every time:
//
//   "Vantaan Pärskeet 2026 (25m)"                   a 25-metre pool
//   "Uinnin kilpailunjohtajakoulutus"               a referee course
//   "Uimahyppyjen alueleiri (taso 2)"               a diving camp
//   "Taitouinnin TASO 1 -valmentajakoulutus..."     artistic swimming, a course
//
// These are checked against the TITLE ALONE, deliberately. "(25m)" in body
// text can be an incidental measurement — the distance from a jetty, a
// warm-up pool at an open-water venue. In the NAME it is the pool the gala
// is swum in. Likewise a genuine open-water page may mention diving in
// passing; its name does not.
//
// This is the same rule as "a lesson is not a swim you enter", extended to
// the languages the sources are actually written in.

// The pool a gala is swum in, once fold() has removed the brackets:
// "(25m)" -> " 25m ". Anchored so "1500m" and "2500m" cannot match.
// "mts" because CADDA (Argentina) writes "SELECTIVO MUNDIAL 25 MTS 2026".
const TITLE_POOL_LENGTH = /(?:^|\s)(?:25|33|50)\s*(?:m|mts?)(?:\s|$)/;

// The pool COURSE, where the title states it in words instead of metres.
// Whole words only. Deliberately NOT "short course" / "long course": Long
// Course Weekend is a real open-water swim in Wales, and that phrase in
// body text is already handled by POOL_PHRASES with its open-water rescue.
// These are the forms that mean a pool and nothing else:
//   "2027 Santa Rosa Masters SCY Resolution Meet"   short-course yards
//   "Pitkän radan mastersmestaruusuinnit 2027"      FI: long course (50 m)
//   "Lyhyen radan Suomen Mestaruusuinnit 2026"      FI: short course (25 m)
const TITLE_POOL_COURSE = ['scy', 'scm', 'lcm', 'pitkan radan', 'lyhyen radan'];

// Education, not competition. Stems, because Finnish inflects the ending
// and compounds freely: koulutus / koulutuksen / valmentajakoulutus all
// contain "koulutu", and "huippuvalmentajaseminaari" (a coaches' seminar)
// is one word.
const TITLE_COURSE_WORDS = [
  'koulutu', 'kurssi', 'utbildning', 'kursus', 'uddannelse', 'utdanning',
  'seminaari', 'webinaari',
];

// Finnish "leiri" (a camp) — the END of a word, not a stem. As a bare
// substring it also matched Leiria, a city in Portugal: "São Silvestre de
// Leiria" was being filed as a Finnish training camp, and a real Travessia
// de Leiria would have been too. A camp is "alueleiri", "leirit" or
// "leirin"; the word stops there.
const TITLE_CAMP_FI = /leiri(?:t|n)?(?:\s|$)/;

// The same thing in languages that do NOT compound, so these are matched
// as whole words. Each was live on /explore on 2026-11-11 as a swim:
//   "Workshop Ledenbinding"                    KNZB — a membership workshop
//   "KNZB Congres 2026"                        KNZB — the federation's congress
//   "Swim Coaches & Teachers Conference 2023"  Swimming New Zealand
// English "course" is deliberately absent: a swim has a course, and "Long
// Course Weekend" is a swim.
const TITLE_MEETING_WORDS = [
  'workshop', 'workshops', 'webinar', 'seminar', 'congres', 'congress', 'conference',
];

// A different aquatic sport entirely.
const TITLE_OTHER_DISCIPLINE = [
  'uimahyp', 'vesipallo', 'taitouin',            // FI: diving, water polo, artistic
  'simhopp', 'vattenpolo', 'konstsim',           // SV
  'udspring', 'vandpolo', 'synkronsvom',         // DA
  'water polo', 'waterpolo', 'artistic swimming', 'synchronised swimming',
  'diving', 'dive trip',
  // Club calendars (Durban Undersea Club, Point Water Sports Club) list
  // every activity the club runs. "PADI Open Water Scuba Course" even says
  // "open water", which is why this is decided on the title before any
  // open-water phrase is consulted.
  'scuba', 'freediv', 'spearfish', 'surf ski', 'surfski',
];

// Whole-word forms of the same. "Slovakia Synchro" was live as a swim; as a
// substring "synchro" would also hit an invented but plausible race name.
const TITLE_OTHER_DISCIPLINE_WORDS = ['synchro'];

// ── A title that names something else, and does not name a swim ────────
//
// The rules above each rest on a word that settles the matter by itself.
// These do not: a club that swims also eats. "Sip, Savour & Dine" is a club
// dinner and reached the homepage twice in November 2026 (once from each
// club calendar it was listed on); "New Year's Day Dip & Brunch" would be a
// swim. So a word from this list rejects ONLY when the title carries no
// swim vocabulary at all — the title has to name a non-swim AND fail to
// name a swim. Both halves are read off the title; nothing is inferred
// from the body, for the reason the federation calendars taught us.
//
// Whole words throughout. Every entry is something that was in the
// catalogue or its review queue, with the source it came from:
const TITLE_NOT_A_SWIM: { what: string; phrases: string[] }[] = [
  {
    // "Sip, Savour & Dine" (DUC, PWSC); "Point Water Sports Club Beer
    // Festival 2024" (PWSC). Bare "dinner" and "lunch" are NOT here —
    // Dinner Key is a place in Miami with a swim.
    what: 'a meal or a club social',
    phrases: [
      'dine', 'dinner dance', 'gala dinner', 'annual dinner', 'awards dinner', 'luncheon', 'brunch',
      'braai', 'quiz night', 'prize giving', 'prizegiving', 'wine tasting', 'beer festival',
      'agm', 'annual general meeting',
    ],
  },
  {
    // "Reef and Beach Cleanup" (DUC), "Nurdle Beach Clean up Competition".
    what: 'a clean-up',
    phrases: ['cleanup', 'clean up', 'beach clean'],
  },
  {
    // 36 "São Silvestre …" New Year road races from RaceFinder.pt and four
    // "Carrera …" runs from Tri Tour México were all live as swims.
    // "Maratón" is deliberately NOT here: Maratona del Golfo Capri-Napoli
    // is a swim whose title names no swim word, and no title rule can tell
    // it from Maratón Saltillo.
    what: 'a running or walking event',
    phrases: ['sao silvestre', 'carrera', 'caminata', 'trail series', 'trail run', 'trail running'],
  },
  {
    // "Zumba Gold IVC, Fall 2 (ID #26930)" — Active.com.
    what: 'a fitness class',
    phrases: ['zumba'],
  },
];

// What counts as the title naming a swim. Generous on purpose: this list
// only ever PROTECTS a title from the rule above, so a loose match costs a
// missed rejection, never a lost swim. Stems are substrings ("Vladswim",
// "OceanSwims", "Schwimmfest"); the rest are whole words, because "nado"
// is inside Coronado and "nata" is inside caminata.
const TITLE_SWIM_STEMS = [
  'swim', 'schwimm', 'zwem', 'natac', 'natat', 'nuoto', 'simning', 'svom',
  'uinti', 'uinni', 'plywa', 'plivan', 'aquat', 'acuat',
];
const TITLE_SWIM_WORDS = [
  'nado', 'nadar', 'nage', 'mile', 'milla', 'milha', 'dip', 'plunge', 'splash',
];

function titleNamesASwim(title: string): boolean {
  return (
    matchAny(title, TITLE_SWIM_STEMS) !== null ||
    matchAny(title, OPEN_WATER_PHRASES) !== null ||
    matchAnyWord(title, TITLE_SWIM_WORDS) !== null
  );
}

// Deterministic classification. Explicit page signals win; multilingual
// keyword matching is the real-world path; the source's curated type is
// corroboration of last resort, never a sole basis on its own.
//
// Every branch records WHY in `reasons`, so a reviewer can see exactly
// which signal drove the decision — no opaque judgements.
export function classifyEvent(input: ClassificationInput): ClassificationResult {
  const reasons: string[] = [];
  const warnings: string[] = [];

  // ── 0. What the title says this event IS ──
  // Ahead of everything else: a federation calendar's own naming is the
  // most reliable statement of discipline on the page, and no amount of
  // open-water vocabulary elsewhere makes a diving camp a swim.
  // Decoded before it is judged: "Sip, Savour &#038; Dine" must be read as
  // the words it says, not with "038" in the middle of them.
  const title = fold(decodeDisplayText(input.titleText ?? null));
  if (title) {
    if (TITLE_POOL_LENGTH.test(title)) {
      reasons.push('title states a pool length (25m/33m/50m) — a pool gala, not an open-water swim');
      return { classification: 'pool_only', eligible: false, discipline: 'open_water', reasons, warnings };
    }
    const poolCourse = matchAnyWord(title, TITLE_POOL_COURSE);
    if (poolCourse) {
      reasons.push(`title states a pool course ("${poolCourse}") — a pool meet, not an open-water swim`);
      return { classification: 'pool_only', eligible: false, discipline: 'open_water', reasons, warnings };
    }
    const course = matchAny(title, TITLE_COURSE_WORDS) ?? (TITLE_CAMP_FI.test(title) ? 'leiri' : null);
    if (course) {
      reasons.push(`title names a course or camp ("${course}") — training, not a swim you enter`);
      return { classification: 'no_actual_opportunity', eligible: false, discipline: 'open_water', reasons, warnings };
    }
    const meeting = matchAnyWord(title, TITLE_MEETING_WORDS);
    if (meeting) {
      reasons.push(`title names a workshop, seminar or meeting ("${meeting}") — not a swim you enter`);
      return { classification: 'no_actual_opportunity', eligible: false, discipline: 'open_water', reasons, warnings };
    }
    const otherSport = matchAny(title, TITLE_OTHER_DISCIPLINE) ?? matchAnyWord(title, TITLE_OTHER_DISCIPLINE_WORDS);
    if (otherSport) {
      reasons.push(`title names a different aquatic discipline ("${otherSport}") — not open-water swimming`);
      return { classification: 'pool_only', eligible: false, discipline: 'open_water', reasons, warnings };
    }
    if (!titleNamesASwim(title)) {
      for (const { what, phrases } of TITLE_NOT_A_SWIM) {
        const hit = matchAnyWord(title, phrases);
        if (hit) {
          reasons.push(`title names ${what} ("${hit}") and names no swim — not a swim you enter`);
          return { classification: 'no_actual_opportunity', eligible: false, discipline: 'open_water', reasons, warnings };
        }
      }
    }
  }

  // ── 1. Explicit fixture-style hints keep top priority ──
  if (input.waterBodyHint === 'pool') {
    reasons.push('waterBodyHint is "pool" — indoor/pool events are not open-water swim opportunities');
    return { classification: 'pool_only', eligible: false, discipline: 'open_water', reasons, warnings };
  }

  if (input.categoryHint === 'triathlon') {
    if (input.hasSeparateSwimEntry === true) {
      reasons.push('triathlon with a separately enterable swim leg — eligible as a standalone race entry');
      return { classification: 'official_race', eligible: true, discipline: 'open_water', reasons, warnings };
    }
    const hintText = foldedText(input);
    const legFromHint =
      statedSwimLeg(hintText) ??
      (standardTriathlonSwimDistances(hintText).length > 0 ? 'a standard triathlon distance' : null);
    if (legFromHint) {
      reasons.push(`triathlon page stating its swim leg ("${legFromHint}") — the swim is catalogued, the race is not`);
      // Same caveat whichever branch identified the leg. A reviewer must
      // never have to know which code path ran to learn that entry is
      // normally for the whole race.
      warnings.push(
        'This is the swim leg of a multisport race, not a standalone open-water swim — entry is normally for the whole race'
      );
      return { classification: 'official_race', eligible: true, discipline: 'multisport_swim_leg', reasons, warnings };
    }
    warnings.push(
      'Multisport page that never states its swim distance — nothing to catalogue as a swim, so it is excluded rather than guessed at'
    );
    reasons.push('triathlon page with no separately enterable swim leg and no stated swim distance');
    return { classification: 'triathlon_only', eligible: false, discipline: 'open_water', reasons, warnings };
  }

  if (input.categoryHint === 'historical_result') {
    reasons.push('page is a historical race-result article, not a listing for an upcoming opportunity');
    return { classification: 'historical_result', eligible: false, discipline: 'open_water', reasons, warnings };
  }
  if (input.categoryHint === 'tourism') {
    reasons.push('page is general beach/tourism content with no specific swim opportunity');
    return { classification: 'general_tourism_page', eligible: false, discipline: 'open_water', reasons, warnings };
  }
  if (input.categoryHint === 'no_opportunity') {
    reasons.push('page mentions swimming but offers no actual bookable/enterable opportunity');
    return { classification: 'no_actual_opportunity', eligible: false, discipline: 'open_water', reasons, warnings };
  }
  if (input.categoryHint !== null && EVENT_TYPE_SET.has(input.categoryHint)) {
    const eventType = input.categoryHint as EventType;
    reasons.push(`categoryHint matched a known event type: ${eventType}`);
    return { classification: eventType, eligible: true, discipline: 'open_water', reasons, warnings };
  }

  // ── 2. Real-world text signals ──
  const text = [fold(input.titleText), fold(input.descriptionText), fold(input.urlPath)]
    .filter(Boolean)
    .join(' ');

  if (text) {
    // CHECKED FIRST, and deliberately before the open-water signal. A swim
    // class held in the sea is still a class, so an open-water phrase must
    // not rescue it — that ordering is the whole point. Everything below
    // this line assumes the page is offering a swim you can enter.
    const nonRace = matchAnyWord(text, NON_RACE_PHRASES);
    if (nonRace) {
      reasons.push(`"${nonRace}" found — a lesson, class, clinic or camp, not a swim you enter`);
      return { classification: 'no_actual_opportunity', eligible: false, discipline: 'open_water', reasons, warnings };
    }

    const pool = matchAny(text, POOL_PHRASES);
    const openWater = matchAny(text, OPEN_WATER_PHRASES);

    // Pool wins only when nothing marks it as open water — plenty of
    // open-water events legitimately mention a pool (registration venue,
    // qualifying times).
    if (pool && !openWater && input.waterBodyHint !== 'sea' && input.waterBodyHint !== 'lake') {
      reasons.push(`pool indicator "${pool}" found and no open-water signal — treated as a pool event`);
      return { classification: 'pool_only', eligible: false, discipline: 'open_water', reasons, warnings };
    }

    const triathlon = matchAny(text, TRIATHLON_PHRASES);
    if (triathlon && !openWater) {
      if (input.hasSeparateSwimEntry === true) {
        reasons.push(`multisport indicator "${triathlon}" but a separately enterable swim is declared`);
        return { classification: 'official_race', eligible: true, discipline: 'open_water', reasons, warnings };
      }
      // The page states how far the swim is. That is the swim leg, in the
      // organiser's own words — enough to catalogue the SWIM, which is
      // what a triathlete is choosing between and the part that decides
      // whether they finish.
      const legText = foldedText(input);
      const standard = standardTriathlonSwimDistances(legText);
      const leg = statedSwimLeg(legText) ?? (standard.length > 0 ? standard.map((d) => d.label).join(', ') : null);
      if (leg) {
        reasons.push(`multisport event stating its swim leg ("${leg}") — catalogued as a swim, flagged as a multisport leg`);
        warnings.push(
          'This is the swim leg of a multisport race, not a standalone open-water swim — entry is normally for the whole race'
        );
        return { classification: 'official_race', eligible: true, discipline: 'multisport_swim_leg', reasons, warnings };
      }
      reasons.push(`multisport indicator "${triathlon}" and no stated swim distance to catalogue`);
      return { classification: 'triathlon_only', eligible: false, discipline: 'open_water', reasons, warnings };
    }

    const resultish = matchAny(text, RESULT_PHRASES);

    if (openWater) {
      if (resultish) {
        warnings.push(`open-water event but the page also reads as a results page ("${resultish}") — check it is an upcoming edition`);
      }
      // Refine the event type where the wording supports it; default to
      // the neutral 'official_race' rather than inventing a specific type.
      for (const { type, phrases } of TYPE_PHRASES) {
        const hit = matchAny(text, phrases);
        if (hit) {
          reasons.push(`open-water signal "${openWater}" plus "${hit}" — classified as ${type}`);
          return { classification: type, eligible: true, discipline: 'open_water', reasons, warnings };
        }
      }
      reasons.push(`open-water signal "${openWater}" found in the page text`);
      return { classification: 'official_race', eligible: true, discipline: 'open_water', reasons, warnings };
    }

    if (resultish) {
      reasons.push(`page reads as a results/report page ("${resultish}") rather than an upcoming opportunity`);
      return { classification: 'historical_result', eligible: false, discipline: 'open_water', reasons, warnings };
    }
  }

  // ── 3. Source-type corroboration ──
  // Reached only when the text carried no decisive signal. A curated club,
  // organiser or open-water governing body publishing a swim listing is
  // reasonable grounds to put it in front of a reviewer — but it is weak
  // evidence, so it is flagged as such and confidence scoring still has to
  // carry it over the publication threshold on the strength of its facts.
  if (input.sourceType && SWIM_AUTHORITY_SOURCE_TYPES.has(input.sourceType)) {
    reasons.push(
      `no explicit open-water wording, but the source is a curated ${input.sourceType} — classified provisionally for review`
    );
    warnings.push('classification rests on the source type alone, not on anything the page itself says');
    return { classification: 'official_race', eligible: true, discipline: 'open_water', reasons, warnings };
  }

  warnings.push(input.categoryHint === null ? 'no category hint found on page' : `unrecognized category hint: "${input.categoryHint}"`);
  reasons.push('insufficient signal to classify this page');
  return { classification: 'unclassified', eligible: false, discipline: 'open_water', reasons, warnings };
}
