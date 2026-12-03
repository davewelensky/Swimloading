import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { classifyEvent, type ClassificationInput } from '../src/extract/classify.js';

// The fields every call needs. Kept in one place so a change to
// ClassificationInput breaks this once, not in five separate literals.
const base = {
  categoryHint: null,
  waterBodyHint: null,
  hasSeparateSwimEntry: null,
} satisfies Partial<ClassificationInput>;

// Regression tests for 2026-08-05, when a Fort Worth swimming LESSON reached
// the public catalogue as an open water swim. Its URL said so plainly —
// /water-sports/swimming-classes/summer-event-adapted-luau-2026 — but no
// phrase list matched, and the classifier's fallthrough is "eligible".

test('a swimming class reached only by its URL path is rejected', () => {
  const r = classifyEvent({
    ...base,
    titleText: 'Summer Event - Adapted Luau',
    descriptionText: null,
    urlPath: '/fort-worth-tx/water-sports/swimming-classes/summer-event-adapted-luau-2026',
  });
  assert.equal(r.eligible, false);
  assert.equal(r.classification, 'no_actual_opportunity');
});

test('a class held in open water is still a class', () => {
  // The ordering that matters: an open-water phrase must NOT rescue a
  // lesson. Checked before the open-water signal for exactly this case.
  const r = classifyEvent({
    ...base,
    titleText: 'Open water swim lessons — sea swimming for beginners',
    descriptionText: 'Weekly open water swim lessons in the bay',
    urlPath: '/swim-lessons/open-water-beginners',
  });
  assert.equal(r.eligible, false, 'an open-water lesson is not an event you enter');
});

test('learn-to-swim and multilingual forms are caught', () => {
  for (const [title, path] of [
    ['Learn to Swim programme', '/learn-to-swim'],
    ['Cours de natation adultes', '/cours-de-natation'],
    ['Schwimmkurs für Anfänger', '/schwimmkurs'],
    ['Clases de natacion', '/clases-de-natacion'],
  ] as const) {
    const r = classifyEvent({ ...base, titleText: title, descriptionText: null, urlPath: path });
    assert.equal(r.eligible, false, `${title} should be rejected`);
  }
});

// PRECISION MATTERS MORE THAN RECALL HERE. A false positive silently deletes
// a real swim, which is the failure mode rejectAsEventName() was tuned
// against. These must all survive.
test('real races are not caught by the non-race vocabulary', () => {
  const survivors: Array<[string, string]> = [
    ['Bosphorus Cross-Continental Swim', '/events/bosphorus-cross-continental'],
    ['Swimjunkie Challenge: Caramoan', '/pili-camarinessur/water-sports/swimming-races/caramoan'],
    ['Lorne Pier to Pub', '/event/lorne-pier-to-pub'],
    ['Robben Island Crossing', '/swims/robben-island'],
    ['Midmar Mile', '/events/midmar-mile'],
    // Contains "camp" but is a place name, not a training camp.
    ['Camps Bay Open Water Mile', '/events/camps-bay-mile'],
    // A race that merely MENTIONS a clinic in its description.
    ['Big Bay Open Water Classic', '/events/big-bay-classic'],
  ];
  for (const [title, path] of survivors) {
    const r = classifyEvent({ ...base, titleText: title, descriptionText: null, urlPath: path });
    assert.notEqual(
      r.classification, 'no_actual_opportunity',
      `"${title}" is a real swim and must not be rejected as a class`
    );
  }
});

// ── Title-only discipline signals (2026-08-13) ─────────────────────────
//
// Uimaliitto, the Finnish federation, publishes every aquatic discipline on
// one calendar: 20 of its 21 live events were pool galas, coaching courses
// or diving. The title said so every time, and only the title — the page
// body is full of open-water vocabulary because the federation runs open
// water too.
test('a pool length in the title marks a pool gala', () => {
  for (const t of ['Vantaan Pärskeet 2026 (25m)', 'Speedo Cup 2026 (25m)', 'Krokotiili-uinnit (25m)']) {
    const r = classifyEvent({ categoryHint: null, waterBodyHint: null, hasSeparateSwimEntry: null, titleText: t });
    assert.equal(r.classification, 'pool_only', t);
  }
});

test('a pool length rule cannot fire on an ordinary swim distance', () => {
  // "1500m" and "2500m" contain "50 m" and "25 m" as substrings.
  for (const t of ['Vansbrosimningen 1500m', 'Bank 2 Bank 2500m', 'Rottnest 19.7km']) {
    const r = classifyEvent({ categoryHint: null, waterBodyHint: null, hasSeparateSwimEntry: null, titleText: t });
    assert.notEqual(r.classification, 'pool_only', t);
  }
});

test('a course or camp in the title is not a swim you enter', () => {
  for (const t of [
    'Uinnin kilpailunjohtajakoulutus',          // referee course
    'Vesitaiturit -ohjaajakoulutus',            // instructor course
    'Funktionärsutbildning (2.kl)',             // officials training, Swedish
    'Uimahyppyjen alueleiri (taso 2)',          // diving camp
  ]) {
    const r = classifyEvent({ categoryHint: null, waterBodyHint: null, hasSeparateSwimEntry: null, titleText: t });
    assert.equal(r.eligible, false, t);
  }
});

test('another aquatic discipline in the title is not open water', () => {
  for (const t of ['Uimahyppyjen lokakuun kansallinen kilpailu', 'Vesipallon TASO 2', 'Ponto Dive Trip']) {
    const r = classifyEvent({ categoryHint: null, waterBodyHint: null, hasSeparateSwimEntry: null, titleText: t });
    assert.equal(r.eligible, false, t);
  }
});

test('genuine open-water swims survive every title rule', () => {
  for (const t of [
    'Avovesiuinnin SM-kilpailut 2026',      // the ONE real Uimaliitto open-water event
    'Havkraft - Årøsund til Assens',
    'TrygFonden Christiansborg Rundt 2026',
    'Magnetic Island to Townsville Swim',
    'Newport Pool To Peak',                 // "Pool" in the name, in open water
    'Maratona del Golfo Capri-Napoli',
  ]) {
    const r = classifyEvent({ categoryHint: null, waterBodyHint: null, hasSeparateSwimEntry: null, titleText: t });
    assert.notEqual(r.classification, 'pool_only', t);
    assert.notEqual(r.classification, 'no_actual_opportunity', t);
  }
});

// A substring test files "Swim Classic" as "swim class" — a swimming
// lesson. Two real races were exposed to this.
test('"Swim Classic" is a race, not a swimming class', () => {
  for (const t of ['Rip View Swim Classic', 'Point Leo Swim Classic']) {
    const r = classifyEvent({
      categoryHint: null, waterBodyHint: null, hasSeparateSwimEntry: null,
      titleText: t, descriptionText: 'An ocean swim in Victoria.',
    });
    assert.notEqual(r.classification, 'no_actual_opportunity', t);
  }
});

// ── Title rules, second pass (2026-11-11) ──────────────────────────────
//
// Three things were on the homepage as swims: "Uinnin toimitsijakoulutus
// (2.lk) In English" (an officials' course, held on Teams), "Workshop
// Ledenbinding" (a Dutch federation workshop) and "Sip, Savour & Dine" (a
// club dinner, twice). A sweep of every live title found 91 of 703 that the
// title alone identifies as not a swim. Each list below is those titles,
// verbatim, with the source they came from.

const titleOnly = (t: string, sourceType: string | null = 'governing_body') =>
  classifyEvent({ ...base, titleText: t, descriptionText: null, urlPath: null, sourceType });

test('the three rows that prompted this are all rejected on the title', () => {
  for (const t of [
    'Uinnin toimitsijakoulutus (2.lk) In English',
    'Uinnin TASO 1 -valmentajakoulutus',
    'Workshop Ledenbinding',
    'Sip, Savour & Dine',
  ]) {
    const r = titleOnly(t);
    assert.equal(r.eligible, false, t);
    assert.match(r.reasons[0] ?? '', /^title /, `${t} must be decided by a title rule`);
  }
});

test('a workshop, seminar, webinar or congress is not a swim you enter', () => {
  for (const t of [
    'Workshop Ledenbinding',                              // KNZB
    'KNZB Congres 2026',                                  // KNZB
    'Uinnin huippuvalmentajaseminaari',                   // Uimaliitto — one compound word
    'Webinaari: Uimahyppääjän pelkojen valmentaminen, ennaltaehkäiseminen ja hoitaminen',
    'Swim Coaches & Teachers Conference 2023',            // Swimming New Zealand
    'Domarutbildning i simning (1. kl)',                  // Uimaliitto, in Swedish
  ]) {
    const r = titleOnly(t);
    assert.equal(r.classification, 'no_actual_opportunity', t);
  }
});

test('a pool course stated in words marks a pool meet', () => {
  for (const t of [
    '2026 SLOS Pumpkin Pie Invite Dual Sanction SCY Meet',   // U.S. Masters Swimming
    '2027 Santa Rosa Masters SCY Resolution Meet',
    'Pitkän radan mastersmestaruusuinnit 2027',              // FI: long course
    'Lyhyen radan Suomen Mestaruusuinnit 2026',              // FI: short course
    'SELECTIVO MUNDIAL 25 MTS 2026 – NATACION',              // CADDA writes metres as "MTS"
  ]) {
    assert.equal(titleOnly(t).classification, 'pool_only', t);
  }
});

test('"Long Course" in a title is not a pool: Long Course Weekend is a swim', () => {
  for (const t of ['Long Course Weekend Wales Swim', 'USMS Nationals — Long', 'Short Course Sea Swim']) {
    const r = titleOnly(t);
    assert.doesNotMatch(r.reasons[0] ?? '', /^title /, t);
  }
});

test('other disciplines a club or federation calendar lists', () => {
  for (const t of [
    'Slovakia Synchro',                          // Uimaliitto
    'PADI Open Water Scuba Course',              // PWSC — says "open water", is scuba
    'Open Water Scuba Course',
    'Molchanovs Wave 1 – Beginner Freediver Course',
    'Sodwana Bay Freediving Club Trip',          // DUC
    'DUC Spearfishing Combo Comp 2026',
    'SA Surf Ski Champs',
  ]) {
    const r = titleOnly(t, 'club');
    assert.equal(r.eligible, false, t);
    assert.equal(r.classification, 'pool_only', t);
  }
});

test('a club social is not a swim — when the title names no swim', () => {
  for (const t of [
    'Sip, Savour & Dine',
    'Sip, Savour &#038; Dine',                   // as Point Water Sports Club printed it
    'Sip, Savour %26 Dine',                      // as Durban Undersea Club printed it
    'Point Water Sports Club Beer Festival 2024',
    'Reef and Beach Cleanup',
    'Reef %26 Beach Clean',
    'Nurdle Beach Clean up Competition',
    'Year End Prize Giving',
    'Club AGM',
  ]) {
    const r = titleOnly(t, 'club');
    assert.equal(r.classification, 'no_actual_opportunity', t);
    assert.match(r.reasons[0] ?? '', /names no swim/, t);
  }
});

test('a running or walking event is not a swim — when the title names no swim', () => {
  for (const t of [
    'São Silvestre de Lisboa',                   // RaceFinder.pt: 36 of these were live
    'São Silvestre El Corte Inglés',
    'São Silvestre de Leiria',
    'Carrera Chespirito 5k',                     // Tri Tour México
    'Daimler Truck 5K — Carrera por la Cura 2026',
    'Carrera y Caminata CANACO Ciudad Obregón 2026',
    'San Ildefonso Green Walker Trail Series',
    'Zumba Gold IVC, Fall 2 (ID #26930)',        // Active.com
  ]) {
    const r = titleOnly(t, 'organiser');
    assert.equal(r.classification, 'no_actual_opportunity', t);
  }
});

// THE GUARD. Every word in that last family also turns up beside a real
// swim, so the rule only fires when the title has no swim vocabulary at
// all. These are the titles it must leave alone.
test('a swim that also names a meal, a run or a clean-up survives', () => {
  for (const t of [
    "New Year's Day Dip & Brunch",
    'Sunrise Swim and Braai',
    'Swim, Dine & Dance',
    'Beach Clean Up & Sea Swim',
    'Carrera de Aguas Abiertas Bacalar',
    'Carrera Acuática Cozumel',
    'Travessia de São Silvestre',
    'São Silvestre a Nado',
    'Prize Giving Mile',
    'Great North SwimRun',
  ]) {
    const r = titleOnly(t, 'club');
    assert.doesNotMatch(r.reasons[0] ?? '', /^title /, `"${t}" names a swim and must not be vetoed`);
  }
});

test('words left OUT of the rules on purpose do not reject', () => {
  for (const t of [
    'Dinner Key Classic',                  // a place in Miami
    'Lunch Lake Challenge',
    'Maratón Saltillo 2026',               // undecidable: see next line
    'Maratona del Golfo Capri-Napoli',     // a swim whose title names no swim
    'Synchronicity Lake Challenge',        // "synchro" is a whole word, not a stem
    'Coronado Rough Water',                // "nado" is inside Coronado
    'Travessia de Leiria',                 // Leiria is a city, not a Finnish camp
    'Pier to Pub',
  ]) {
    const r = titleOnly(t, 'organiser');
    assert.doesNotMatch(r.reasons[0] ?? '', /^title /, t);
  }
});

test('the Finnish camp stem still catches camps, and no longer catches Leiria', () => {
  for (const t of ['Uimahyppyjen alueleiri (taso 2)', 'Nuorten leirit 2027', 'Kesäleiri']) {
    assert.equal(titleOnly(t).eligible, false, t);
  }
  // Rejected — but as a road race, not as a Finnish training camp.
  assert.match(titleOnly('São Silvestre de Leiria').reasons[0] ?? '', /running or walking/);
});

// A sample of what was live and genuine on 2026-11-11, across every source
// language. None of these may be touched by any title rule.
test('genuine live swims survive every title rule', () => {
  for (const t of [
    'Powercor Lorne Pier to Pub', 'South32 Rottnest Channel Swim', 'aQuellé Midmar Mile',
    'Chapman\'s Peak Meander', 'Langebaan Around the Island Swim', 'Shipwrecked',
    'Oceanman Lago d\'Orta', 'Cruce a Nado Lago Alumine 2027', 'EL CADILLAL 2026',
    'AGUAS ABIERTAS GRAN RETTO VARADERO 2027', 'Acuatlón Las Estacas — Noviembre 2026',
    'Achensee Langstreckenschwimmen', 'Vollmondschwimmen im Chiemsee', 'Trumer Seecrossing',
    'Himmelbjerg svøm 2027', 'TrygFonden Christiansborg Rundt 2027', 'Vansbro Öppen Älv',
    'Fuga das Ilhas', 'Rota 55 – Alcatrazes 7 km', 'Volta de Alagados',
    'Grand Prix de la ville de Schoelcher - Coupe Wendy BADIAN', '徳之島OWS',
    'Turkey 2K', 'Swim to the Moon', 'Wharf to Wharf', 'Lighthouse Loop', 'Big Shoulders',
    'Sri Chinmoy National Capital Swim', 'Kids Shore Splash!', 'Coming Soon Swim Series',
    'IISA - Amstedam Ice Swim 2026', 'World Championships Ice Swimming - Oradea 2027',
    'Hapuna Beach Rough Water', 'Swim Miami', 'Cortés Open — Los Cabos', 'Camps Bay Open Water Mile',
  ]) {
    const r = titleOnly(t, 'organiser');
    assert.doesNotMatch(r.reasons[0] ?? '', /^title /, `"${t}" is a real swim`);
  }
});
