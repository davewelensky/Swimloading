// Feed variety (30 Nov 2026): layouts, photographs and maps are rotated, and community questions ask for replies. No network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pickLook, looksFor, tagReason, lookFromReason, mayIllustrate, isMapPost, isStoredMapPost, LOOKS, MAP_LOOKS, SCENES } from '../api/_lib/social/looks.js';
import { communityPosts, QUESTIONS } from '../api/_lib/social/community.js';
import { selectImage, TIERS, imageVerdict } from '../api/_lib/social/media.js';
import { buildCaptions } from '../api/_lib/social/captions.js';
import { visualCopy, visualSlide } from '../api/_lib/social/templates.js';
import { validatePost } from '../api/_lib/social/validate.js';
import { runAutopilot } from '../api/_lib/social/autopilot.js';
import { feedHistory } from '../api/_lib/social/autopilot-run.js';
import { SOCIAL_DEFAULTS, CATEGORIES } from '../api/_lib/social/config.js';

const NOW = new Date('2026-12-01T06:00:00Z');
const A = (id, o = {}) => ({ id, kind: 'photo', subject: 'location', region: 'Cape Town', exists: true, approvedForSocial: true, provenanceConfirmed: true, permission: 'owned', width: 2000, height: 2500, sessionId: id, dhash: null, ...o });

test('look rotation: never the look just used, and the longest-unused comes next', () => {
  const history = [];
  const seen = [];
  for (let i = 0; i < 10; i++) { const l = pickLook(LOOKS, history); assert.notEqual(l, history[0]?.look); seen.push(l); history.unshift({ look: l }); }
  assert.equal(new Set(seen.slice(0, LOOKS.length)).size, LOOKS.length, 'every look appears before any repeats');
  assert.equal(pickLook(MAP_LOOKS, [{ look: 'map-light' }]), 'map');
});
test('looks: maps use map looks, product photographs are never cropped into a card; the look survives in the media reason', () => {
  assert.deepEqual(looksFor({ template: 'map-led' }), MAP_LOOKS);
  assert.ok(!looksFor({ template: 'product-led', tier: TIERS.PRODUCT }).some((l) => l.startsWith('card')));
  assert.equal(lookFromReason(tagReason('card-cyan', 'why')), 'card-cyan'); assert.equal(lookFromReason('why'), null);
  const rows = [{ scheduled_for: '2026-12-01T08:00:00Z', social_post_media: [{ asset_id: 'a', slide: 1, reason: '[look:photo] x' }] },
    { scheduled_for: '2026-12-03T08:00:00Z', social_post_media: [{ asset_id: 'c', slide: 2, reason: 'y' }, { asset_id: 'b', slide: 1, reason: '[look:card-light] z' }] }];
  assert.deepEqual(feedHistory(rows).map((h) => [h.assetId, h.look]), [['b', 'card-light'], ['c', null], ['a', 'photo']]);
});
test('general posts may use any approved photograph, labelled with where it was taken', () => {
  const sel = selectImage({ partner: { slug: 'x' } }, [A('clifton-c4-261018dea6', { spotId: 's', location: 'Clifton 4th Beach, Cape Town' })], { now: NOW });
  assert.equal(sel.tier, TIERS.THEMATIC); assert.ok(sel.illustrative);
  assert.ok(imageVerdict(sel, { partner: { slug: 'x' } }).checks.every((c) => c.pass));
  const html = visualSlide({ template: sel.template, post: { category: CATEGORIES.BEHIND_THE_BRAND, partner: { name: 'X' } }, asset: sel.asset, photoUri: 'data:,', illustrative: true, logo: 'data:,', copy: { headline: 'X' }, url: 'u' });
  assert.match(html, /Illustrative photo, not a product image|Photo: Clifton/);
});
test('a post about somewhere else never borrows a photograph that identifies a place', () => {
  const crossing = { crossing: { slug: 'manhattan-island' } };
  assert.ok(!mayIllustrate(A('clifton-c4-261018dea6'), crossing), 'Lion\'s Head must not stand for Manhattan');
  assert.ok(!mayIllustrate(A('false-bay-d21d361bb9'), crossing), 'nor a Cape Town lighthouse');
  assert.ok(mayIllustrate(A('false-bay-1e739ed673'), crossing), 'a jellyfish shows no place');
  assert.ok(!mayIllustrate(A('clifton-c4-261018dea6'), { region: 'United Kingdom', geo: {} }));
});
test('regions we have photographed use those photographs instead of a map', () => {
  const post = { region: 'False Bay', geo: { points: [] } };
  assert.ok(!isMapPost(post)); assert.ok(isMapPost({ region: 'France', geo: { points: [] } }));
  const sel = selectImage(post, [A('atlantic-683adbdff1'), A('false-bay-d21d361bb9')], { now: NOW });
  assert.equal(sel.asset.id, 'false-bay-d21d361bb9'); assert.equal(sel.illustrative, false);
  assert.ok(isStoredMapPost({ category: 'SWIMLOADING DISCOVERS', source_key: 'region:FR:france:p1' }));
  assert.ok(!isStoredMapPost({ category: 'SWIMLOADING DISCOVERS', source_key: 'region:ZA:false-bay:p1' }));
});
test('scenes: the same kind of picture is not shown twice running, dim frames come last', () => {
  const cat = [A('false-bay-1e739ed673'), A('false-bay-3fd1298890'), A('atlantic-683adbdff1'), A('atlantic-006882b6f5')];
  const sel = selectImage({}, cat, { now: NOW, history: [{ assetId: 'false-bay-1e739ed673', usedAt: '2026-11-30T00:00:00Z' }] });
  assert.equal(sel.asset.id, 'atlantic-683adbdff1');
  for (const id of Object.keys(SCENES)) assert.match(id, /^[a-z0-9-]+$/);
});
test('community questions: sourced, auto eligible, no link, no digits, emoji or em dash, and the image shows the question', () => {
  const posts = communityPosts();
  assert.ok(posts.length >= 12); assert.equal(new Set(posts.map((p) => p.sourceKey)).size, posts.length);
  for (const p of posts) {
    assert.equal(validatePost(p, { now: NOW }).risk, 'AUTO_ELIGIBLE', p.sourceKey);
    const c = buildCaptions(p);
    assert.ok(!/https?:|swimloading\.com\//.test(c.facebook), 'no link in the Facebook caption');
    assert.ok(!/\d|—|[\u{1F300}-\u{1FAFF}]/u.test(c.facebook), p.sourceKey);
    assert.equal(visualCopy(p).headline, p.facts[0].text);
  }
  assert.ok(readFileSync('api/_lib/social/community.js', 'utf8').includes(QUESTIONS[0].headline));
});
test('every look renders, and dark-on-light looks are checked for contrast as dark text', () => {
  for (const look of LOOKS) {
    const html = visualSlide({ template: 'photography-led', look, post: communityPosts()[0], asset: A('x'), photoUri: 'data:,', logo: 'data:,', copy: { headline: 'Q', sub: 's' }, url: 'u' });
    assert.match(html, new RegExp(`data-look="${look}"`));
    assert.equal(/data-hl="dark"/.test(html), look.startsWith('card'), look);
  }
});
test('planner: maps are spaced out, so two map posts are never close together in the feed', async () => {
  const mapPost = (k) => ({ category: CATEGORIES.DISCOVERS, angle: 'x', sourceKey: k, sourceUrl: 'https://x', region: 'France', geo: { points: [] }, facts: [{ key: 'n', text: k, source: { table: 'spots' }, kind: 'evergreen' }], image: { url: null, licenceVerified: true } });
  const plain = (k) => ({ ...mapPost(k), geo: null, category: CATEGORIES.COMMUNITY });
  const c = (g, post) => ({ group: g, key: post.sourceKey, evergreen: false, generator: false, lateBinding: false, build: async () => post });
  const pool = { explore: [], crossings: [], ocean: [], partners: [], jaked: [], locations: [1, 2, 3, 4].map((i) => c('locations', mapPost(`m${i}`))), clubsAndPlatform: [1, 2, 3, 4, 5, 6].map((i) => c('clubsAndPlatform', plain(`q${i}`))) };
  const r = await runAutopilot({ pool, posts: [], now: NOW, cfg: { ...SOCIAL_DEFAULTS, mix: { locations: 0.6, clubsAndPlatform: 0.4 }, reserveMin: 0 } });
  const seq = r.plan.filter((p) => p.action === 'schedule').map((p) => (p.key.startsWith('m') ? 'M' : 'q')).join('');
  assert.ok(seq.includes('M') && !/M.{0,2}M/.test(seq), seq);
});
