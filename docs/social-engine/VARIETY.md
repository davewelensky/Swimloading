# Feed variety (30 Nov 2026)

Why: nine posts in a row looked alike (one layout, dark maps, the same few dim underwater photographs).

| Rule | Where |
|---|---|
| Five photo layouts (full bleed, headline on top, cream / cyan / orange panel) and two map styles; never the same layout twice running | `api/_lib/social/looks.js`, `templates.js` |
| A photograph is not reused within 24 photographs, the same kind of scene not within 2 posts, dim frames last | `looks.js`, `media.js` |
| General posts (partners, questions, event covers) may use ANY approved photograph, labelled with where it was taken. A post about somewhere else only borrows photographs that identify no place | `looks.js` `mayIllustrate` |
| Atlantic Seaboard and False Bay region posts use our own photographs of them; other regions use a map, with at least 3 non-map posts between maps | `looks.js`, `autopilot.js` |
| Community questions (`YOUR TURN`): a question over a matching photograph, no link in the caption, to get replies. Wording in `community.js` needs Dave's approval | `community.js` |
| Mix: community 24%, explore 18, locations 18, partners 14, JAKED 10, crossings 8, ocean 8 | `config.js` |

Scene tags were assigned by eye from the library (`SCENES` in `looks.js`). New uploads work without a tag but are not steered by scene until tagged.
The layout used is recorded in `social_post_media.reason` as `[look:...]` (no schema change).

**Posts already queued keep their old images.** Applying the new look to them means rejecting and regenerating those rows.
