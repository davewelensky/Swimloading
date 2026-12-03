import { extractJsonLd } from '../extract/jsonld.js';
import { extractHtml } from '../extract/html.js';
import { classifyEvent, type ClassificationResult } from '../extract/classify.js';
import { buildCandidateEvent } from '../normalize/event.js';
import { scoreCandidate, type ConfidenceBreakdown } from '../confidence/score.js';
import type { ConfidenceContext } from '../confidence/rules.js';
import { validateCandidateEvent, type ValidationResult } from '../domain/validation.js';
import type { SourceRecord } from '../domain/source-record.js';
import type { CandidateEvent } from '../domain/candidate-event.js';

export interface PipelineResult {
  candidate: CandidateEvent;
  classification: ClassificationResult;
  confidence: ConfidenceBreakdown;
  validation: ValidationResult;
}

// What the discovery_sources row tells us about where this page came
// from. Curated by an admin when the source was enabled, so it counts as
// corroboration rather than inference — but it is only ever a fallback,
// never allowed to override what the page itself says.
export interface SourceContext {
  sourceType?: string | null;
  countryCode?: string | null;
  // The source's language_codes. Lets "Razanac (Croácia)" resolve from the
  // page's own words, so the source's country fallback never applies to a
  // row that names a different country.
  languageCodes?: readonly string[] | null;
}

function publishedNameFrom(raw: unknown): string | null {
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
}

function pathOf(url: string): string | null {
  try {
    return decodeURIComponent(new URL(url).pathname);
  } catch {
    return null;
  }
}

// The extraction pipeline for one already-retrieved page, shared by the
// fixture runner and the live crawler: extract (JSON-LD + HTML) ->
// classify -> normalise -> score -> validate. Pure local computation —
// no network call, no database write. `ctx` carries the clock the score
// is judged against (past-date penalty, future-year bonus); callers leave
// it as "now", tests pin it so a fixture's date cannot age into the past.
export function runExtractionPipeline(
  source: SourceRecord,
  context: SourceContext = {},
  ctx: ConfidenceContext = { now: new Date() }
): PipelineResult {
  const jsonld = extractJsonLd(source.html);
  const htmlExtraction = extractHtml(source.html);

  // Real pages never carry the fixture-style data-category attribute, so
  // the classifier is also given the page's own words and the source's
  // curated type. Without these every live candidate classified as
  // 'unclassified', which scoreCandidate treats as a hard veto — good
  // events with perfect dates and JSON-LD were being force-rejected.
  //
  // The TITLE the classifier judges must be the name that will be
  // published, and buildCandidateEvent takes that from JSON-LD first. Until
  // 2026-11-11 the classifier was handed the page's <h1> instead, so on a
  // club's events LISTING ("Events" in the heading, each event only in
  // JSON-LD) the title rules were reading the wrong words: Point Water
  // Sports Club's "Sip, Savour & Dine" could never have been caught by one.
  // The heading is still read — as body text, where it can corroborate an
  // open-water event but cannot be mistaken for the event's own name.
  const jsonldName = publishedNameFrom(jsonld.events[0]?.name);
  const headingAsBody = jsonldName && htmlExtraction.titleText !== jsonldName ? htmlExtraction.titleText : null;
  const classification = classifyEvent({
    categoryHint: htmlExtraction.categoryHint,
    waterBodyHint: htmlExtraction.waterBodyHint,
    hasSeparateSwimEntry: htmlExtraction.hasSeparateSwimEntry,
    titleText: jsonldName ?? htmlExtraction.titleText,
    descriptionText: [htmlExtraction.descriptionText, headingAsBody].filter(Boolean).join(' ') || null,
    urlPath: pathOf(source.sourceUrl),
    sourceType: context.sourceType ?? null,
  });

  const candidate = buildCandidateEvent({
    source,
    jsonld,
    html: htmlExtraction,
    classification,
    // Only used to break a day/month tie a numeric date cannot break alone.
    countryCode: context.countryCode ?? null,
    languageCodes: context.languageCodes ?? null,
  });

  // Country fallback. A venue with no parseable address leaves city and
  // country null, which costs 10 points for "no city or country" even
  // when we know perfectly well which country the source publishes for.
  // Only fills the gap, never overrides an extracted value, and records
  // that it was inferred from the source rather than read off the page.
  if (!candidate.countryCode && context.countryCode) {
    candidate.countryCode = context.countryCode;
    candidate.rawSourceValues = { ...candidate.rawSourceValues, countryFromSource: context.countryCode };
    candidate.warnings.push(
      `Country ${context.countryCode} taken from the source's own country, not from the page — confirm before publishing`
    );
  }

  const confidence = scoreCandidate(candidate, classification, ctx);
  candidate.confidenceScore = confidence.totalScore;
  candidate.confidenceReasons = confidence.reasons;

  const validation = validateCandidateEvent(candidate);
  return { candidate, classification, confidence, validation };
}
