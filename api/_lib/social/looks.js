// Feed variety (Dave, 30 Nov 2026: "they are all almost the same post"). Three things are rotated so neighbouring posts differ:
//   LOOK   the layout and colour of the image
//   SCENE  what the photograph shows (swimmers, coast, jellyfish ...)
//   MAPS   at most one map post in any MAP_GAP + 1 posts
// Scenes were tagged by eye from the library contact sheet; an untagged photo is simply never preferred or excluded by scene.

export const LOOKS = ['photo', 'photo-top', 'card-light', 'card-cyan', 'card-orange'];
export const MAP_LOOKS = ['map-light', 'map'];
export const MAP_GAP = 3;                       // a map post needs this many non-map posts before it
export const PHOTO_GAP = 24;                    // a photograph is not reused within this many recorded photographs
export const SCENE_GAP = 2;                     // ... and a scene not within this many posts

const tag = (scene, ids) => Object.fromEntries(ids.split(' ').map((id) => [id, scene]));
export const SCENES = {
  ...tag('coast', 'atlantic-683adbdff1 atlantic-b3e935394e atlantic-d844597052 atlantic-eebdbdc6f7 atlantic-f70919feb5 atlantic-f5f8005e55 clifton-c4-261018dea6 clifton-c4-364e3dd16d clifton-c4-6a7608487f clifton-c4-857d9df36d clifton-c4-a238abd7e1 cosy-bay-a789a9c375 cosy-bay-d44930d7fd commons-clifton-4th-beach-helenonline'),
  ...tag('wildlife', 'atlantic-1fcb7c9a70 atlantic-e3f31929fa'),
  ...tag('jellyfish', 'false-bay-1e739ed673 false-bay-3fd1298890 false-bay-de925de987'),
  ...tag('landmark', 'false-bay-d21d361bb9 false-bay-f7c6ede082 sl-hero-tablemountain'),
  ...tag('group', 'clifton-c4-793bf10773 clifton-c4-7c42f11bc7 clifton-c4-8846eebc6e clifton-c4-8945acebc0 false-bay-41c38e44c0'),
  ...tag('swimmer', 'atlantic-6df0cdaba1 atlantic-94254273c0 clifton-c4-a7ad206048 cosy-bay-101f825364 cosy-bay-2a132eb965 cosy-bay-48301eff0b sl-hero-whale'),
  ...tag('swimmer-under', 'atlantic-2d780f74b8 atlantic-c4f38a11f1 cosy-bay-97db0a167b false-bay-5c7e3909fa false-bay-817e547c96 sl-hero-underwater'),
  ...tag('water', 'atlantic-4bc5466388 atlantic-50cabd96e2 atlantic-66621bd075 atlantic-83c34004f6 atlantic-ee0c604c49 cosy-bay-cc07c5cd75'),
  // Dim, empty frames: only ever used when nothing else is left.
  ...tag('dull', 'atlantic-006882b6f5 atlantic-013997ba08 atlantic-2c3cddcd3c atlantic-75c07961ba atlantic-82c99a9b25 atlantic-a14228e216 atlantic-a74b67348c clifton-c4-4065dc274a cosy-bay-5fa6543947'),
};
export const sceneOf = (a) => (a ? SCENES[a.id] || null : null);

/** Photographs that show no identifiable place, so they may illustrate a post about somewhere else (always labelled illustrative). */
const PLACELESS = new Set(['swimmer-under', 'water', 'jellyfish', 'dull']);
/** A post that is about no particular place (partners, community questions, event covers) may use any approved photograph. */
export const isPlaceFree = (post) => !post.spot && !post.crossing && !post.region && !post.geo;

/** Regional posts whose own photographs we hold (real photos of that region, not illustrations). */
const REGION_ALBUMS = { 'Atlantic Seaboard': /^(atlantic|clifton-c4|cosy-bay)-/, 'False Bay': /^false-bay-/ };
export const regionHasPhotos = (region) => !!REGION_ALBUMS[region];
export const photoShowsRegion = (a, region) => !!REGION_ALBUMS[region]?.test(a.id);

/** May `a` illustrate `post` without suggesting it shows somewhere it does not? */
export function mayIllustrate(a, post) {
  if (a.kind !== 'photo') return false;
  if (post.region && photoShowsRegion(a, post.region)) return true;
  if (isPlaceFree(post) || post.preferPhoto) return true;
  return PLACELESS.has(sceneOf(a)) || (a.subject === 'generic' && !sceneOf(a));
}
/** What the image says about where an illustrative photograph was taken. */
export const placeLabel = (a) => a.location || a.region || null;

/** Will this candidate come out as a map? (Used by the planner to space maps out.) */
export const isMapPost = (post) => !!post.geo && !post.graphicOnly && !post.events && !(post.region && regionHasPhotos(post.region));
export const isStoredMapPost = (p) => p.category === 'SWIMLOADING DISCOVERS' && !/:(atlantic-seaboard|false-bay):/.test(p.source_key || '');

/** The look that has gone unused longest, never the same as the post before. `history` is newest first: [{look}]. */
export function pickLook(allowed, history = []) {
  const looks = history.map((h) => h.look).filter(Boolean);
  const age = (l) => { const i = looks.indexOf(l); return i < 0 ? Infinity : i; };
  const options = allowed.filter((l) => l !== looks[0]);
  const list = options.length ? options : allowed;
  return [...list].sort((a, b) => (age(b) === age(a) ? allowed.indexOf(a) - allowed.indexOf(b) : age(b) - age(a)))[0];
}
/** Looks a selection supports. Product photographs are portraits composed for full bleed, so they are never cropped into a card. */
export const looksFor = (sel) => (sel.template === 'map-led' ? MAP_LOOKS : sel.tier === 'partner-product-image' ? ['photo', 'photo-top'] : LOOKS);
/** The look is recorded inside the media row's `reason` text, so no schema change is needed. */
export const tagReason = (look, reason) => `[look:${look}] ${reason}`;
export const lookFromReason = (reason) => /^\[look:([a-z-]+)\]/.exec(reason || '')?.[1] || null;
