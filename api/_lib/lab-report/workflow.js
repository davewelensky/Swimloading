// The Aquasharks Lab report workflow, independent of HTTP and of the database:
//   parseUpload -> (coach review in the browser) -> cleanForStorage -> readiness -> buildSnapshot -> publish
import crypto from 'node:crypto';
import { parseEoReport } from '../../../aquasharks-lab/analysis/parser/index.js';
import { readImageLabels } from '../../../aquasharks-lab/analysis/parser/vision.js';
import { analyse } from '../../../aquasharks-lab/analysis/engine.js';
import { hasRealConflict } from '../../../aquasharks-lab/analysis/calc.js';
import { parseEoExport } from '../../../aquasharks-lab/analysis/parser/eo-export.js';
import { applyEoExport } from '../../../aquasharks-lab/analysis/export-apply.js';
import { emptyAnalysis } from '../../../aquasharks-lab/analysis/model.js';

/** Today's date in South Africa as YYYY-MM-DD, without toISOString (which shifts the day). */
export const todaySAST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const SWIMMER_PROFILES = ['JUNIOR', 'PERFORMANCE', 'MASTERS_OPEN_WATER'];
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_ANALYSIS_BYTES = 2 * 1024 * 1024;

const fail = (code, status = 400, detail) => Object.assign(new Error(detail || code), { code, status });

/**
 * @param {{ fileBase64: string, filename?: string, pageImages?: {base64: string, mediaType: string}[], swimmerName?: string }} input
 * @param {{ callModel?: Function | null, now?: () => string }} deps
 */
export async function parseUpload(input, deps = {}) {
  // Two optional inputs, at least one required: the EO data export (a zip: the numbers) and the EO report (PDF or Word: EO's targets and wording).
  const b64 = typeof input.fileBase64 === 'string' ? input.fileBase64 : '', xb64 = typeof input.exportBase64 === 'string' ? input.exportBase64 : '';
  // A data export is often several MB (over Vercel's 4.5 MB request limit), so the builder reads the zip in the browser with the same parser and
  // sends only the extracted numbers (about 20 KB). The zip itself can still be sent when it is small (tests, scripts).
  const xdata = input.exportData && typeof input.exportData === 'object' ? input.exportData : null;
  if (!b64 && !xb64 && !xdata) throw fail('file_missing');
  if (b64.length > MAX_UPLOAD_BYTES * 1.4 || xb64.length > MAX_UPLOAD_BYTES * 1.4) throw fail('file_too_large', 413);
  const now = (deps.now || (() => new Date().toISOString()))();

  let analysis, diagnostics, layout = null, format = null, sha256 = null, vision = null, r = null, bytes = null;
  if (b64) {
    bytes = new Uint8Array(Buffer.from(b64, 'base64'));
    sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
    try { r = await parseEoReport(bytes, { filename: input.filename || null, sha256, now }); }
    catch (e) { throw fail(e.code || 'parse_failed', 400, e.message); }
    ({ analysis, diagnostics, layout, format } = r);
  } else {
    analysis = emptyAnalysis('Unnamed swimmer');
    diagnostics = { extracted: [], notes: ['No EO report was uploaded, so EO\'s target ranges and wording are not available. Add the EO report PDF to include them.'], coachRequired: ['swimmer.name', 'swimmer.age'] };
  }

  let exportInfo = null;
  if (xdata) {
    const bad = exportDataProblem(xdata); if (bad) throw fail('export_invalid', 400, bad);
    let done;
    try { done = applyEoExport(analysis, JSON.parse(JSON.stringify(xdata))); } catch (e) { throw fail('export_invalid', 400, 'The EO export numbers could not be used: ' + (e && e.message ? e.message : e)); }
    exportInfo = { swimId: xdata.swimId || null, laps: xdata.laps.length, strokesLeft: xdata.summary.strokesLeft, strokesRight: xdata.summary.strokesRight, applied: done.applied.length, issues: done.issues };
    sha256 = sha256 || crypto.createHash('sha256').update(JSON.stringify(xdata)).digest('hex');
  }
  if (xb64) {
    const xbytes = new Uint8Array(Buffer.from(xb64, 'base64'));
    let ex;
    try { ex = await parseEoExport(xbytes, { filename: input.exportFilename || null }); }
    catch (e) { throw fail(e.code || 'export_unrecognised', 400, e.message); }
    const done = applyEoExport(analysis, ex);
    exportInfo = { swimId: ex.swimId, laps: ex.laps.length, strokesLeft: ex.summary.strokesLeft, strokesRight: ex.summary.strokesRight, applied: done.applied.length, issues: done.issues };
    sha256 = sha256 || crypto.createHash('sha256').update(xbytes).digest('hex');
  }

  // Image labels (the model reads printed text in the report's images) are only needed when there is no export: the export holds the exact numbers.
  if (r && r.layout && deps.callModel && !xb64 && !xdata) {
    let src = null;
    if (r.format === 'DOCX') src = r.imageData && r.imageData.length ? { images: r.imageData.map((x) => ({ base64: Buffer.from(x.bytes).toString('base64'), mediaType: x.mediaType })) } : null;
    else if (input.pageImages && input.pageImages.length) src = { images: input.pageImages.slice(0, 12).map((p) => ({ base64: p.base64, mediaType: p.mediaType || 'image/jpeg' })) };
    else src = { pdfBase64: b64 };
    if (src) vision = await readImageLabels(analysis, src, deps.callModel);
  }
  if (input.swimmerName && input.swimmerName.trim()) analysis.swimmer.name = input.swimmerName.trim().slice(0, 120);
  return { analysis, diagnostics, layout, format, sha256, vision, exportInfo };
}

const INJURY_STATUS = ['SORE', 'RECOVERING', 'CLEARED', 'PAST'];
/** What the coach knows about the swimmer beyond the numbers. Bounded strings and known values only; empty when nothing was entered. */
export function cleanBackground(b) {
  if (!b || typeof b !== 'object') return undefined;
  const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const out = {
    recentSwims: str(b.recentSwims, 500), lastSwim: str(b.lastSwim, 200), goal: str(b.goal, 300), injuryNote: str(b.injuryNote, 500), swimmerText: str(b.swimmerText, 800),
    returning: b.returning === true, injuryStatus: INJURY_STATUS.includes(b.injuryStatus) ? b.injuryStatus : '', breathing: ['LEFT', 'RIGHT', 'BOTH'].includes(b.breathing) ? b.breathing : '',
    injurySides: Array.isArray(b.injurySides) ? ['LEFT', 'RIGHT'].filter((s) => b.injurySides.includes(s)) : [],
  };
  const any = out.recentSwims || out.lastSwim || out.goal || out.injuryNote || out.swimmerText || out.returning || out.injuryStatus || out.breathing || out.injurySides.length;
  return any ? out : undefined;
}

/** Is this plausibly the output of parseEoExport? Returns the problem, or null. The browser is an admin's, but a malformed object must fail cleanly, not crash the merge. */
export function exportDataProblem(x) {
  const num = (v) => v == null || typeof v === 'number';
  if (JSON.stringify(x).length > 400000) return 'The EO export numbers are larger than expected.';
  if (!x.summary || typeof x.summary !== 'object' || !Array.isArray(x.laps) || !x.laps.length || x.laps.length > 200) return 'The EO export numbers have no laps.';
  if (!x.laps.every((l) => l && typeof l.lap === 'number' && l.left && l.right && num(l.left.ppsW) && num(l.right.ppsW))) return 'The EO export lap table is malformed.';
  for (const k of ['left', 'right']) {
    if (!x.forceField || !x.forceField[k] || !Array.isArray(x.forceField[k].byLap)) return 'The EO export force field is malformed.';
    if (!x.handPath || !x.handPath[k] || !Array.isArray(x.handPath[k].byLap)) return 'The EO export hand path is malformed.';
    if (!x.phases || !Array.isArray(x.phases[k])) return 'The EO export stroke phases are malformed.';
  }
  return null;
}

/** Validate what the browser sends back and strip derived layers (they are recomputed from source + coach review). */
export function cleanForStorage(analysis) {
  if (!analysis || typeof analysis !== 'object' || analysis.schemaVersion !== 3) throw fail('analysis_invalid', 400, 'expected a SwimAnalysis v3 object');
  const a = JSON.parse(JSON.stringify(analysis));
  const name = a.swimmer && typeof a.swimmer.name === 'string' ? a.swimmer.name.trim() : '';
  if (!name) throw fail('swimmer_name_required');
  a.swimmer.name = name.slice(0, 120);
  if (a.reportDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(a.reportDate))) delete a.reportDate;
  a.aquaSharksFindings = []; a.priorities = [];
  const rv = a.coachReview && typeof a.coachReview === 'object' ? a.coachReview : {};
  /** Which of EO's sentences the coach let through, and her edits. Only known statuses and bounded strings are kept. */
  const eoClaims = {};
  for (const [id, c] of Object.entries(rv.eoClaims && typeof rv.eoClaims === 'object' ? rv.eoClaims : {})) {
    if (!c || !['APPROVED', 'EDITED', 'HIDDEN'].includes(c.status) || !/^eo-obs-\d{1,4}$/.test(id)) continue;
    eoClaims[id] = c.status === 'EDITED' ? { status: 'EDITED', editedText: String(c.editedText || '').slice(0, 600) } : { status: c.status };
  }
  a.coachReview = { findings: rv.findings || {}, priorityOrder: rv.priorityOrder, drillChoice: rv.drillChoice, eoClaims, coachNote: typeof rv.coachNote === 'string' ? rv.coachNote.slice(0, 1200) : '', retestWeeks: rv.retestWeeks === undefined ? undefined : [4, 6, 8].includes(Number(rv.retestWeeks)) ? Number(rv.retestWeeks) : 6, background: cleanBackground(rv.background), dpsGoalM: typeof rv.dpsGoalM === 'number' && rv.dpsGoalM > 0.5 && rv.dpsGoalM < 5 ? Math.round(rv.dpsGoalM * 100) / 100 : undefined };
  if (JSON.stringify(a).length > MAX_ANALYSIS_BYTES) throw fail('analysis_too_large', 413);
  return a;
}

/**
 * What stands between this analysis and publication.
 * blockers: must be fixed. warnings: publishing needs the coach's explicit acknowledgement.
 */
export function readiness(analysis, profile) {
  const blockers = [], warnings = [];
  if (!analysis.swimmer || !String(analysis.swimmer.name || '').trim()) blockers.push('Enter the swimmer’s name.');
  if (!SWIMMER_PROFILES.includes(profile)) blockers.push('Choose a swimmer-facing profile (Junior, Performance or Masters / Open water).');
  const r = analyse(analysis, SWIMMER_PROFILES.includes(profile) ? profile : 'PERFORMANCE');
  const content = r.report.sections.filter((s) => ['POWER', 'COMPARISON', 'ARMS', 'FOCUS'].includes(s.id) && s.status !== 'MISSING');
  if (!content.length) blockers.push('There is not enough evidence to build a swimmer report yet.');
  const unresolved = r.quality.conflicts.filter((c) => c.realConflict && !c.selectionBasis);
  if (unresolved.length) warnings.push(`${unresolved.length} quantity(ies) have conflicting printed values with no recorded selection basis: ${unresolved.map((c) => c.path).join(', ')}.`);
  const pending = r.findings.filter((f) => f.review.status === 'PENDING' && f.kind === 'OPPORTUNITY' && f.classification !== 'COACH_CONFIRMATION_REQUIRED').length;
  if (pending) warnings.push(`${pending} finding(s) have not been approved.`);
  return { blockers, warnings, sections: r.report.sections.map((s) => [s.id, s.status]), priorities: r.priorities.filter((p) => p.included).length };
}

/** The swimmer-facing report, frozen at publish time. Never contains the coach view, conflicts or coach-only items. The only EO wording that can appear is a sentence the coach approved or rewrote. */
export function buildSnapshot(analysis, profile) {
  const p = SWIMMER_PROFILES.includes(profile) ? profile : 'PERFORMANCE';
  const report = analyse({ ...analysis, reportDate: todaySAST() }, p).report;   // the report is dated the day it is published
  return { model: report, profile: p };
}

export const newToken = () => crypto.randomBytes(24).toString('base64url');
export const isToken = (t) => typeof t === 'string' && /^[A-Za-z0-9_-]{32,64}$/.test(t);
export { hasRealConflict };
