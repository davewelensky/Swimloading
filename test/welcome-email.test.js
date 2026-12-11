// Welcome email: the "missing swim spot" wording, and that replies reach a person.
// Runs the real handler with a fake fetch, so nothing is read, written or sent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWelcomeEmailHtml, buildWelcomeEmailText } from '../api/_lib/welcome-email-template.js';

process.env.RESEND_API_KEY = 're_test_not_real';
process.env.SUPABASE_SERVICE_KEY = 'test-service-key';
const { default: handler } = await import('../api/send-welcome-email.js');

const DOMAINS = {
  USA: { code: 'USA', display_name: 'United States', country_code: 'US' },
  SPAIN: { code: 'SPAIN', display_name: 'Spain', country_code: 'ES' },
  ATLANTIC: { code: 'ATLANTIC', display_name: 'Atlantic', country_code: 'ZA' },
};

/** Calls the handler for a member with this home region and returns what would be sent. */
async function send(homeDomain, { domainLookupFails = false } = {}) {
  const sent = [];
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    if (u.pathname === '/auth/v1/user') return json({ id: 'user-1' });
    if (u.hostname === 'api.resend.com') { sent.push(JSON.parse(init.body)); return json({ id: 'email-1' }); }
    if (u.pathname === '/rest/v1/profiles' && init.method !== 'PATCH') {
      return json([{ id: 'user-1', email: 'swimmer@example.test', full_name: 'Sam Swimmer', terms_accepted_at: 'x', onboarding_completed_at: 'x', welcome_email_sent_at: null, home_domain: homeDomain }]);
    }
    if (u.pathname === '/rest/v1/domains') {
      if (domainLookupFails) return json({ message: 'nope' }, 500);
      const row = DOMAINS[u.searchParams.get('code').replace('eq.', '')];
      return json(row ? [row] : []);
    }
    if (u.pathname === '/rest/v1/countries') return json([{ is_domestic: u.searchParams.get('iso_code') === 'eq.ZA' }]);
    return json({});
  };
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  try {
    await handler({ method: 'POST', headers: { authorization: 'Bearer t' } }, res);
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(res.code, 200);
  assert.equal(res.body.sent, true);
  assert.equal(sent.length, 1);
  return sent[0];
}

test('a member abroad gets their own spot section naming their country', async () => {
  const mail = await send('USA');
  for (const body of [mail.html, mail.text]) {
    assert.match(body, /adding swim spots in the United States\./);
    assert.doesNotMatch(body, /find your favourite swim spot/);
  }
});

test('country names that do not take "the" read naturally', async () => {
  assert.match((await send('SPAIN')).text, /adding swim spots in Spain\./);
});

test('a South African member gets the short line instead', async () => {
  const mail = await send('ATLANTIC');
  for (const body of [mail.html, mail.text]) {
    assert.match(body, /find your favourite swim spot\?/);
    assert.doesNotMatch(body, /YOUR SWIM SPOTS/);
  }
});

test('a failed region lookup still sends, with the short line', async () => {
  assert.match((await send('USA', { domainLookupFails: true })).text, /find your favourite swim spot\?/);
});

test('replies go to a person, not the no-reply address', async () => {
  const mail = await send('USA');
  assert.equal(mail.reply_to, 'dave@apploading.co');
});

test('region names are escaped in the HTML', () => {
  assert.match(buildWelcomeEmailHtml('A', { region: '<x>' }), /in &lt;x&gt;\./);
  assert.match(buildWelcomeEmailText('A'), /Reply to this email/);
});

// ---- Catch-up sender (api/backfill-emails.js, segment=recent) ----
process.env.BACKFILL_TOKEN = 'test-token';
const { default: backfill } = await import('../api/backfill-emails.js');

/** Runs the catch-up sender against two fake members. Nothing is read, written or sent. */
async function catchUp(query) {
  const sent = [], stamped = [];
  const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    if (u.hostname === 'api.resend.com') { sent.push(JSON.parse(init.body)); return json({ id: 'email-1' }); }
    if (u.pathname === '/rest/v1/live_quiz_participants') return json([]);
    if (u.pathname === '/rest/v1/profiles' && init.method === 'PATCH') { stamped.push(u.searchParams.get('id')); return json({}); }
    if (u.pathname === '/rest/v1/profiles') return json([
      { id: 'a', email: 'a@example.test', full_name: 'JANE DOE', home_domain: 'ATLANTIC' },
      { id: 'b', email: 'b@example.test', full_name: 'Bo McKay', home_domain: 'USA' },
    ]);
    if (u.pathname === '/rest/v1/domains') return json([DOMAINS[u.searchParams.get('code').replace('eq.', '')]]);
    if (u.pathname === '/rest/v1/countries') return json([{ is_domestic: u.searchParams.get('iso_code') === 'eq.ZA' }]);
    return json({});
  };
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  try {
    await backfill({ method: 'GET', headers: { authorization: 'Bearer test-token' }, query: { segment: 'recent', ...query } }, res);
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(res.code, 200);
  return { body: res.body, sent, stamped };
}

test('catch-up is a dry run unless asked, and skips the ids given', async () => {
  const { body, sent, stamped } = await catchUp({ skip: 'b' });
  assert.equal(body.dryRun, true);
  assert.deepEqual(body.recipients.map((r) => [r.id, r.firstName, r.region]), [['a', 'Jane', null]]);
  assert.equal(sent.length + stamped.length, 0);
});

test('catch-up sends each person the wording for where they swim', async () => {
  const { sent, stamped } = await catchUp({ send: '1' });
  assert.match(sent[0].text, /^Hi Jane,/);
  assert.match(sent[0].text, /Is your favourite swim spot missing\?/);
  assert.match(sent[1].text, /^Hi Bo,/);
  for (const body of [sent[1].html, sent[1].text]) assert.match(body, /adding swim spots in the United States\./);
  assert.equal(sent[1].reply_to, 'dave@apploading.co');
  assert.deepEqual(stamped, ['eq.a', 'eq.b']);
});
