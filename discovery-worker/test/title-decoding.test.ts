import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  decodeDisplayText,
  decodeHtmlEntities,
  decodePercentEscapes,
  deriveCanonicalName,
  legacyUndecodedCanonicalName,
} from '../src/normalize/text.js';
import { blankCandidateEvent } from '../src/domain/candidate-event.js';
import { buildCandidateKey } from '../src/domain/candidate-key.js';
import { makeLiveSourceRecord } from '../src/domain/source-record.js';
import type { ConfidenceBreakdown } from '../src/confidence/score.js';
import { persistCandidate } from '../src/db/persist.js';
import { runExtractionPipeline } from '../src/jobs/extract-pipeline.js';
import { buildFromRow } from '../src/jobs/process-table-page.js';

// Regression cover for 2026-11-11. Titles were stored exactly as a JSON-LD
// block printed them, escapes and all, and each became a public title, a
// series name and a permanent slug:
//
//   "Sip, Savour &#038; Dine"                          -> sip-savour-038-dine-2026
//   "Sip, Savour %26 Dine"                             -> sip-savour-26-dine-2026
//   "YOG DAKAR 2026 &#8211; SENEGAL &#8211; NATACION"  -> yog-dakar-2026-8211-senegal-…
//
// cheerio decodes element text, so an <h1> was always clean; a JSON-LD
// script body is raw, and all 28 affected candidates came in through it.

// ── Entities ────────────────────────────────────────────────────────────

test('numeric, hex and named entities become the characters they stand for', () => {
  assert.equal(decodeHtmlEntities('Sip, Savour &#038; Dine'), 'Sip, Savour & Dine');
  assert.equal(decodeHtmlEntities('YOG DAKAR 2026 &#8211; SENEGAL &#8211; NATACION'), 'YOG DAKAR 2026 – SENEGAL – NATACION');
  assert.equal(decodeHtmlEntities('Turks &amp; Caicos Race for the Conch'), 'Turks & Caicos Race for the Conch');
  assert.equal(decodeHtmlEntities('Swimmer&#x2019;s Mile'), 'Swimmer’s Mile');
  assert.equal(decodeHtmlEntities('Travess&iacute;a de Navia'), 'Travessía de Navia');
  assert.equal(decodeHtmlEntities('&quot;Playa Bonita&quot; Open Water'), '"Playa Bonita" Open Water');
});

test('a double-escaped entity is still one character', () => {
  // "&amp;#8211;" is an en dash that was escaped twice on its way out.
  assert.equal(decodeHtmlEntities('MOCOCA &amp;#8211; NATACION'), 'MOCOCA – NATACION');
  assert.equal(decodeHtmlEntities('Fish &amp;amp; Chips Swim'), 'Fish & Chips Swim');
});

test('what is not an entity is left exactly as found', () => {
  for (const s of [
    'Swim & Run',                 // a bare ampersand
    'R&B; Beach Swim',            // "&B;" is not an entity anyone defined
    'Lake &madeup; Crossing',     // unknown name: never guessed at
    'Swim &#0; Classic',          // a control character is not text
    'Swim &#55357; Classic',      // a lone surrogate is not text
    'Tom & Jerry; the swim',
  ]) {
    assert.equal(decodeHtmlEntities(s), s, s);
  }
});

// ── Percent-escapes ─────────────────────────────────────────────────────

test('a percent-escape in a name is decoded', () => {
  assert.equal(decodePercentEscapes('Sip, Savour %26 Dine'), 'Sip, Savour & Dine');
  assert.equal(decodePercentEscapes('Reef %26 Beach Clean'), 'Reef & Beach Clean');
  // A multi-byte character is one run and decodes as a whole.
  assert.equal(decodePercentEscapes('Bay %E2%80%93 Harbour Swim'), 'Bay – Harbour Swim');
  assert.equal(decodePercentEscapes('Travess%C3%ADa de Navia'), 'Travessía de Navia');
});

test('an honest percent sign survives', () => {
  for (const s of [
    'Give 100% Swim',             // no hex pair after it
    '50%50 Relay',                // "%50" would be "P" — no encoder escapes a letter
    'Swim 5%ABV Challenge',       // "%AB" is not valid UTF-8 alone
    'Half %E2 Mile',              // a truncated multi-byte sequence
    'Swim %00 Classic',           // a control character
    '100% Open Water',
  ]) {
    assert.equal(decodePercentEscapes(s), s, s);
  }
});

// ── The name that gets stored ───────────────────────────────────────────

test('a stored name carries no entity and no escape', () => {
  for (const [raw, clean] of [
    ['Sip, Savour &#038; Dine', 'Sip, Savour & Dine'],
    ['Sip, Savour %26 Dine', 'Sip, Savour & Dine'],
    ['YOG DAKAR 2026 &#8211; SENEGAL &#8211; NATACION', 'YOG DAKAR 2026 – SENEGAL – NATACION'],
    ['PAN PACIFIC JUNIOR &#8211; NATACION', 'PAN PACIFIC JUNIOR – NATACION'],
    ['  Turks &amp; Caicos   Race for the Conch  ', 'Turks & Caicos Race for the Conch'],
    ['Snorkel Reef %26 Beach Clean Up', 'Snorkel Reef & Beach Clean Up'],
  ] as const) {
    assert.equal(deriveCanonicalName(raw), clean, raw);
    assert.equal(decodeDisplayText(raw), clean, raw);
  }
});

test('the two spellings of one event now produce one name', () => {
  // Durban Undersea Club and Point Water Sports Club listed the same dinner
  // with different escaping, and it was published twice under two slugs.
  assert.equal(deriveCanonicalName('Sip, Savour &#038; Dine'), deriveCanonicalName('Sip, Savour %26 Dine'));
});

test('a decoded dash is a dash to the suffix rules', () => {
  // Before decoding, "&#8211;" was digits and punctuation and the SEO
  // descriptor rule never saw the dash it is anchored on.
  assert.equal(deriveCanonicalName('Lorne Pier to Pub &#8211; Ocean Swim in Lorne VIC'), 'Lorne Pier to Pub');
});

test('a clean name is returned unchanged', () => {
  for (const s of ['Robben Island Crossing', 'Midmar Mile', 'Swim & Run Series', '徳之島OWS', 'Vansbro Öppen Älv']) {
    assert.equal(deriveCanonicalName(s), s, s);
  }
  assert.equal(deriveCanonicalName(null), null);
  assert.equal(deriveCanonicalName('   '), null);
});

// ── End to end: the JSON-LD path ────────────────────────────────────────

const NOW = { now: new Date('2026-11-11T08:00:00Z') };

function jsonLdPage(name: string, extra = ''): string {
  return `<!doctype html><html lang="en"><head><title>Events – Point Watersports Club</title>
<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Event',
    name,
    startDate: '2026-11-12T18:00:00+02:00',
    url: 'https://club.example/events/the-event/?a=1&b=2',
    location: { '@type': 'Place', name: 'Rosen Aquatic &amp; Fitness Center' },
    organizer: { '@type': 'Organization', name: 'Swim &#038; Sport Events' },
  })}</script></head><body><h1>Events</h1>${extra}</body></html>`;
}

test('a JSON-LD name is decoded on ingest, and the raw form is kept as evidence', () => {
  const url = 'https://club.example/events/';
  const { candidate } = runExtractionPipeline(
    makeLiveSourceRecord('src-1', url, jsonLdPage('Bay Mile &#038; Open Water Festival')),
    { sourceType: 'club', countryCode: 'ZA' },
    NOW
  );
  assert.equal(candidate.canonicalName, 'Bay Mile & Open Water Festival');
  // originalName is the source's own text — provenance, not presentation.
  assert.equal(candidate.originalName, 'Bay Mile &#038; Open Water Festival');
  assert.equal(candidate.venueName, 'Rosen Aquatic & Fitness Center');
  assert.equal(candidate.organiserName, 'Swim & Sport Events');
  // A URL is never percent-decoded: there "%26" and "&" mean different pages.
  assert.equal(candidate.officialUrl, 'https://club.example/events/the-event/?a=1&b=2');
});

test('the table and AI path decodes names the same way', () => {
  const page = buildFromRow(
    'src-1',
    'https://federation.example/calendar',
    {
      dateText: '12 November 2026',
      name: 'Bay Mile %26 Open Water Festival',
      locationText: 'Durban',
      distanceText: '1.6 km',
      timeText: null,
      url: null,
      latitude: null,
      longitude: null,
      rawCells: {},
    },
    2026,
    'en',
    { sourceType: 'club', countryCode: 'ZA' }
  );
  assert.ok(page);
  assert.equal(page.candidate.canonicalName, 'Bay Mile & Open Water Festival');
});

// ── The key moves with the name; the row must not be duplicated ─────────
//
// candidate_key hashes the name, so "038" was part of a row's identity.
// Without the reclaim in db/persist.ts, the first crawl after this change
// would insert a clean twin beside every affected row — `pending`, and
// free to publish a second copy of an event that is already live.

const SOURCE_ID = '22222222-2222-4222-8222-222222222222';
const SOURCE_URL = 'https://club.example/events/sip-savour-dine/';
const RAW_NAME = 'Sip, Savour &#038; Dine';

interface Row {
  id: string;
  source_id: string;
  candidate_key: string;
  candidate_status: string;
  canonical_name?: string | null;
  [k: string]: unknown;
}

function fakeDb(seed: Row[]) {
  const rows: Row[] = seed.map((r) => ({ ...r }));
  let nextId = rows.length + 1;
  const table = (name: string) => {
    if (name !== 'discovery_candidate_events') {
      return { delete: () => ({ eq: async () => ({ error: null }) }), insert: async () => ({ error: null }) };
    }
    return {
      select: (_cols: string) => {
        const filters: Array<[string, unknown]> = [];
        const api = {
          eq(col: string, val: unknown) {
            filters.push([col, val]);
            return api;
          },
          async maybeSingle() {
            return { data: rows.find((r) => filters.every(([c, v]) => r[c] === v)) ?? null, error: null };
          },
        };
        return api;
      },
      update: (patch: Record<string, unknown>) => ({
        async eq(col: string, val: unknown) {
          for (const r of rows) if (r[col] === val) Object.assign(r, patch);
          return { error: null };
        },
      }),
      upsert: (row: Record<string, unknown>, _opts: unknown) => ({
        select: (_c: string) => ({
          async single() {
            const existing = rows.find((r) => r.source_id === row.source_id && r.candidate_key === row.candidate_key);
            if (existing) {
              // The real upsert never writes candidate_status.
              const { candidate_status: _ignored, ...rest } = row;
              Object.assign(existing, rest);
              return { data: { id: existing.id }, error: null };
            }
            const created = { ...(row as unknown as Row), id: `new-${nextId++}`, candidate_status: 'pending' } as Row;
            rows.push(created);
            return { data: { id: created.id }, error: null };
          },
        }),
      }),
      delete: () => ({ eq: async () => ({ error: null }) }),
      insert: async () => ({ error: null }),
    };
  };
  return { db: { from: table } as unknown as SupabaseClient, rows };
}

const confidence: ConfidenceBreakdown = { totalScore: 55, reasons: [], recommendation: 'manual_review' };

// The key the row was stored under while its name was still undecoded.
const legacyKey = buildCandidateKey({
  sourceUrl: SOURCE_URL,
  name: legacyUndecodedCanonicalName(RAW_NAME),
  startDate: '2026-11-12',
  dateConfirmed: true,
});

function decodedCandidate() {
  const c = blankCandidateEvent(SOURCE_ID, SOURCE_URL);
  c.originalName = RAW_NAME;
  c.canonicalName = deriveCanonicalName(RAW_NAME);
  c.startDate = '2026-11-12';
  c.dateConfirmed = true;
  c.datePrecision = 'exact';
  c.candidateKey = buildCandidateKey({
    sourceUrl: SOURCE_URL,
    name: c.canonicalName,
    startDate: c.startDate,
    dateConfirmed: true,
  });
  return c;
}

test('decoding a name moves its key — which is why the reclaim exists', () => {
  assert.notEqual(legacyKey, decodedCandidate().candidateKey);
});

test('the row stored under the undecoded name is re-keyed in place, keeping its verdict', async () => {
  const { db, rows } = fakeDb([
    { id: 'old-1', source_id: SOURCE_ID, candidate_key: legacyKey, candidate_status: 'approved', canonical_name: RAW_NAME },
  ]);
  const c = decodedCandidate();
  const result = await persistCandidate(db, c, confidence, SOURCE_ID, null);

  assert.equal(result.undecodedNameRow, 'reclaimed');
  assert.equal(rows.length, 1, 'no clean twin was inserted beside it');
  assert.equal(rows[0]!.id, 'old-1');
  assert.equal(rows[0]!.candidate_key, c.candidateKey);
  assert.equal(rows[0]!.canonical_name, 'Sip, Savour & Dine', 'the decoded name landed on the original row');
  assert.equal(rows[0]!.candidate_status, 'approved', 'the review decision was not touched');
});

test('an undecided undecoded row is retired when the decoded one already exists', async () => {
  const c = decodedCandidate();
  const { db, rows } = fakeDb([
    { id: 'old-1', source_id: SOURCE_ID, candidate_key: legacyKey, candidate_status: 'pending' },
    { id: 'new-1', source_id: SOURCE_ID, candidate_key: c.candidateKey, candidate_status: 'pending' },
  ]);
  const result = await persistCandidate(db, c, confidence, SOURCE_ID, null);
  assert.equal(result.undecodedNameRow, 'retired');
  assert.equal(rows.find((r) => r.id === 'old-1')!.candidate_status, 'duplicate');
  assert.equal(rows.length, 2);
});

test('a decided undecoded row is never overwritten', async () => {
  const c = decodedCandidate();
  const { db, rows } = fakeDb([
    { id: 'old-1', source_id: SOURCE_ID, candidate_key: legacyKey, candidate_status: 'rejected' },
    { id: 'new-1', source_id: SOURCE_ID, candidate_key: c.candidateKey, candidate_status: 'pending' },
  ]);
  const result = await persistCandidate(db, c, confidence, SOURCE_ID, null);
  assert.equal(result.undecodedNameRow, 'none');
  assert.equal(rows.find((r) => r.id === 'old-1')!.candidate_status, 'rejected');
});

test('a name with nothing to decode never triggers a lookup-and-rekey', async () => {
  const c = blankCandidateEvent(SOURCE_ID, SOURCE_URL);
  c.originalName = 'Great Bay Swim';
  c.canonicalName = deriveCanonicalName(c.originalName);
  c.startDate = '2026-11-12';
  c.dateConfirmed = true;
  c.candidateKey = buildCandidateKey({ sourceUrl: SOURCE_URL, name: c.canonicalName, startDate: c.startDate, dateConfirmed: true });
  const { db, rows } = fakeDb([]);
  const result = await persistCandidate(db, c, confidence, SOURCE_ID, null);
  assert.equal(result.undecodedNameRow, 'none');
  assert.equal(rows.length, 1);
});
