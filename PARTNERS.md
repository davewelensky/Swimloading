# SwimLoading — Partner & Sponsor Reference

> **Rule #1:** If a fact is not confirmed by the partner or their official site, mark it `[UNCONFIRMED]` and do not publish it. Never assume product details, prices, discount codes, prize values, or contact information. Ask before publishing.

> **Rule #2:** Prices change. Never hard-code prices on a partner page unless the partner has explicitly confirmed them and you are ready to maintain them. When in doubt, omit and link to their site.

> **Rule #3:** As SwimLoading expands (SA → UK → AUS → Switzerland), note which partners are SA-only and which are international-capable. Do not promote SA-only partners to international users without first confirming availability.

---

## Partner Page Checklist

Every partner must have all of the following before going live:

- [ ] Hero page at `/partners/<slug>.html`
- [ ] Route in `vercel.json`
- [ ] Homepage card: set the card fields on the partner's `partner_pages` row (`show_on_home = true`, `home_order`, `logo_url` + `logo_alt` + `logo_style` (or `logo_text` for a text logo), `chip_state` live/soon/done, `chip_label`, `blurb`, `cta_label`). welcome.html builds its cards from these rows; do NOT hand-write a card in welcome.html. (Cards written in the HTML are only the fallback if the table cannot be read; keep them in step when convenient.)
- [ ] All facts on the page confirmed by partner or their official site
- [ ] No fabricated product names, prices, or discount codes
- [ ] Contact name on file (even if not published)
- [ ] **A row in the `partner_pages` table** (name, hero_page `/partners/<slug>`, section, sort_order). The admin Partner Report builds its tabs from this table, so a partner without a row never appears there (JAKED and FORM were missing until 4 Oct 2026 for exactly this reason). The page must also record `partner_<slug>_page_view` (copy the tracking block from `partners/jaked.html`).
- [ ] Geography confirmed (SA-only / ships to UK / AUS / international)
- [ ] **A `growth_sponsors` record in /Sponsors**, linked to the partner's `partner_pages` row (`partner_page_id`). That record is the relationship/commercial source of truth (contacts, history, ledger, deal); this file keeps the narrative and the confirmed-facts rules.

---

## Active Partners

---

### Maurten × Art of Endurance

| Field | Value |
|-------|-------|
| **Status** | Active partner — 9-month commitment confirmed |
| **Hero page** | `/partners/maurten` |
| **Welcome card** | Yes |
| **Geography** | SA only (Art of Endurance ships nationwide within SA) |
| **Contact** | Charl (Art of Endurance) — WhatsApp, number in local memory |
| **Partner URL** | https://artofendurance.co.za (no www — confirmed by Dave) |
| **Instagram** | @artofendurance (handle = website address, confirmed by Charl) |

**What SwimLoading offers them:**
- Partner card on welcome.html
- Hero page at /partners/maurten
- Monthly challenge prize feature
- Tag/mention @artofendurance on social posts

**What they offer members:**
- **Monthly prize: Maurten gels + merchandise (caps/t-shirts)** — Charl ships prize packs to Dave for distribution. First batch = 4 equal giveaway boxes. **Resolved 1 Aug 2026:** 1 winner/month, picked by the same weighted random draw as Blu Smooth/eo (log 10 swims to enter, every ticket an equal shot) — not a straight top-scorer race. Dave's reasoning: a pure leaderboard race risks discouraging swimmers who fall behind early.
- 9-month commitment from Art of Endurance
- Supplied by Art of Endurance (SA Maurten distributor)

**Confirmed product range** (from artofendurance.co.za):
- Gel 100
- Gel 160
- Gel 100 CAF 100
- Drink Mix 160
- Drink Mix 320
- Solid 160

**Outstanding actions:**
- [x] Clarify prize structure — resolved 1 Aug 2026: 1 winner/month via weighted random draw (see above); hero page (`partners/maurten.html`) now wired to `site-config.js`/`site-sync.js`, same pattern as blu-smooth.html
- [ ] Tag @artofendurance on social posts (Dave confirmed he'll do this)
- [ ] Hero page links use www.artofendurance.co.za — update to artofendurance.co.za

**Follow-up check (14 Sept 2026):** reviewed for an outstanding ask to send Charl — both
open items above are internal (social tagging, a URL fix), not something that needs a
message to him. No follow-up drafted.

**Notes:**
- Do not say "exclusively" supplied by Art of Endurance — Charl asked us to remove this
- Do not publish Maurten retail prices — link to artofendurance.co.za
- International expansion: SA-specific arrangement via Art of Endurance. Do not imply UK/AUS users can claim prizes.

---

### Science in Sport (SiS)

| Field | Value |
|-------|-------|
| **Status** | Active partner — prizes shipped, discount code pending |
| **Hero page** | `/partners/sis` |
| **Welcome card** | Yes |
| **Geography** | SA — operates locally as FUELME.co.za. Brand is global but our arrangement is SA-specific. |
| **Contact** | Hailey (WhatsApp) + Chris (her manager, phone) — details in local memory |
| **Partner URL** | https://www.scienceinsport.co.za |

**What SwimLoading offers them:**
- Partner card on welcome.html
- Hero page at /partners/sis
- Discount code promotion to members

**What they offer members:**
- **Tiered competition prizes confirmed** — 3x prize products (1st/2nd/3rd place) + box of gels for giveaways. Shipped May 2026 with best-before dates marked.
- **Discount code: SWM15 — confirmed** (email from info@scienceinsport.co.za, May 2026). 15% off at scienceinsport.co.za.

**Confirmed product range** (from their site):
- GO Isotonic Energy Gels
- HYDRO Electrolyte Tablets
- Energy Bakes (oat-based bars)
- Protein products

**Notes on setup:**
- Shop URL: scienceinsport.co.za — confirmed correct, leave as-is
- Logo: SiS provided a PDF logo — not usable as web image, current icons/sis-logo-stacked.png stays

**Notes:**
- SiS SA local operation is FUELME.co.za — verify which URL to link members to for shopping
- International expansion: SiS is a global brand but our arrangement is SA. Confirm with Chris before promoting to UK users.
- Do not publish the discount code on the hero page until it is received and tested

---

### eo SwimBETTER

| Field | Value |
|-------|-------|
| **Status** | Active partner — hero page live. Performance Challenge dates confirmed by Dave 2026-07-29: **Aug 1 – Oct 31 2026**, US$1,349 prize (handset + 1-year Gold Membership + expert session). **Challenge complete:** winner Peter Emslie (approved 2 Nov 2026); prize photo taken at the Sea Point Pavilion 1 Dec 2026; hero page updated to a winner recap the same day, session described as with Jaimie Fuller (per Dave) |
| **Hero page** | `/partners/eolab` |
| **Welcome card** | Yes — confirmed live on welcome.html (2026-07-29), badge flips from "Aug 2026" to "Live Now" automatically once the date window opens |
| **Geography** | [UNCONFIRMED] |
| **Contact** | [UNCONFIRMED] |

**What they offer members (per their hero page copy):**
- eo SwimBETTER technique analysis — "used by Kyle Chalmers, 14 national federations, and 50+ NCAA colleges"
- Prize giveaway (Aug-Oct 2026) is over; the page now shows the winner. No new giveaway is agreed.

**Outstanding actions:**
- [ ] This entry was backfilled from the live hero page only (2026-07-19) — confirm full commercial terms, contact name, and geography with Dave before treating this section as complete.

---

### BlueSeventy UK

| Field | Value |
|-------|-------|
| **Status** | Active partner — hero page live |
| **Hero page** | `/partners/blueseventy` |
| **Welcome card** | [UNCONFIRMED — verify against welcome.html] |
| **Geography** | UK and Channel Islands (per hero page copy) |
| **Contact** | [UNCONFIRMED] |

**What they offer members (per their hero page copy):**
- 15% off open water swim gear, goggles, and training wetsuits
- Discount code exclusive to UK/Channel Islands members

**Outstanding actions:**
- [ ] This entry was backfilled from the live hero page only (2026-07-19) — confirm discount code, contact name, and full commercial terms with Dave before treating this section as complete.

---

## Coming Soon Partners

---

### Blu Smooth

| Field | Value |
|-------|-------|
| **Status** | Partnership confirmed — terms being agreed (email May 8 2026) |
| **Hero page** | `/partners/blu-smooth` |
| **Welcome card** | Yes (coming soon badge — update once deal is finalised) |
| **Geography** | SA (primary) + UK/Europe expansion in progress — Kevin is UK-based, interested in UK partnership too |
| **Contact** | Kevin Richards, founder (contact stored in local memory — not in public repo) |
| **Partner URL** | `[NEEDS CLARIFICATION]` — email shows blusmooth.com, hero page links to blusmooth.co.za. Confirm correct URL with Kevin. |

**What SwimLoading offers them:**
- Partner card + hero page at /partners/blu-smooth
- Winter competition feature (SA) — prize = MK2 wetsuit (Kevin's proposal)
- Future UK partnership opportunity (Kevin noted UK subscribers, flagged interest)

**What they offer members:**
- **SA winter competition prize: MK2 wetsuit** — ran as the July 2026 "Winter Warrior" monthly challenge. Winner: **Rod Holshausen**, weighted random draw, approved 1 Aug 2026 (`challenge_draw_results` id `b68bbbd5-...`; verified against the DB 14 Sept 2026). Live on site-config.js `challenges['2026-07']` and the hero page recap.
- MK2 is a new model launching SA in July 2026 — timing aligns with a winter competition

**Product range on hero page** (sourced from their website, NOT confirmed by Kevin):
- MK3 Elite 532: R8,320 `[PRICE UNCONFIRMED — verify with SA team]`
- MK3 Elite Open Water: R3,200 `[PRICE UNCONFIRMED — verify with SA team]`
- MK1 Racer: R3,899 `[PRICE UNCONFIRMED — verify with SA team]`
- Neoprene Tops: from R1,299 `[PRICE UNCONFIRMED — verify with SA team]`
- **MK2** — new model, launching SA July 2026. `[DO NOT ADD TO PAGE — no specs or price confirmed yet]`

**Outstanding actions:**
- [ ] Confirm correct website URL — blusmooth.com or blusmooth.co.za? Update hero page link.
- [x] Agree winter competition format and dates — ran as July 2026 "Winter Warrior," winner Rod Holshausen, verified 14 Sept 2026 (see above)
- [ ] Get MK2 specs and price from Kevin/SA team for hero page (was gated on the July launch — now overdue, worth chasing)
- [ ] Verify existing product prices with SA team before keeping them live
- [ ] Discuss UK partnership scope for future
- [ ] Kevin to introduce SA team contact once agreement is reached

**Follow-up drafted (14 Sept 2026, corrected same day):** first draft asked about the
winter competition's format/dates — Dave flagged it had already run with a winner, so
that item was removed and replaced with a wrap-up note instead. Now covers the five
still-open items (URL, MK2 specs/price, price verification, UK partnership scope, SA
team introduction). Awaiting Dave to send via WhatsApp.

```
Hey Kevin, hope you're well! The winter competition wrapped up nicely — Rod Holshausen took home the MK2, thanks for making that happen. Following up on a few other open items so we can lock things in on our side:

1. Quick one — is your site blusmooth.com or blusmooth.co.za? Want to get our partner page link right.
2. Any MK2 specs/pricing yet? Would love to add it to your hero page on SwimLoading now that it's launched.
3. Also keen to chat about the UK opportunity whenever you've got time — sounds like real overlap with our UK growth.
4. And if you're able to introduce me to your SA team contact, that'd help move a few of these along faster.

No rush, just want to keep the partnership moving. Let me know what works!

Dave
```

**Notes:**
- Kevin is UK-based, actively expanding into UK and Europe — this opens a non-SA partnership angle, relevant to SwimLoading's UK expansion
- Do not add MK2 to the hero page until specs and price are confirmed by Kevin or SA team
- Do not update prices on existing models without confirmation

---

### THEMAGIC5

| Field | Value |
|-------|-------|
| **Status** | Partnership confirmed — portal and discount code being set up |
| **Hero page** | `/partners/magic5` |
| **Welcome card** | Yes (coming soon badge — update once portal/code is live) |
| **Geography** | International — ships globally from Denmark. Relevant to UK, AUS, Switzerland expansion. |
| **Contact** | Jake Morden (contact email stored in local memory — not in public repo) |
| **Partner URL** | https://themagic5.com |

**What SwimLoading offers them:**
- Partner card + hero page at /partners/magic5
- Logo on newsletter and social posts (confirmed ask from Jake)
- 3–4 newsletter/group chat mentions per year using their provided messaging (confirmed ask)
- Monthly prize feature (Jake asked for clarification on what this means — **follow up needed**)

**What they offer members:**
- Dedicated SwimLoading member portal with **30% discount** year-round
- Discount bumps to **45–50% during promotions** (e.g. Memorial Day — May 2026)
- Access to limited edition products
- Product giveaways for competitions (dependent on partner activity level)
- Discount code/portal URL: `[TBD — Jake to build a portal unique to SwimLoading members]`

**Product range on hero page** (confirmed from themagic5.com by user review):
- All models are "Vector with OFT" (Orbital Fit Technology)
- Blue Magic
- Blue Magic Mirror Gold
- Smoke Magic
- Black Magic Mirror Silver
- Clear Magic
- Pink Magic Mirror Gold
- Made in Denmark

**Prices:** Not published — direct users to themagic5.com. Prices change (sales run regularly).

**Outstanding actions:**
- [ ] Reply to Jake clarifying what the monthly leaderboard prize means
- [ ] Receive portal URL / discount code from Jake once built
- [ ] Update hero page and welcome card once code is confirmed
- [ ] Discuss logo placement on newsletter and social posts
- [ ] Agree on first newsletter mention (3–4/year obligation)

**Notes:**
- Brand colours are cyan/blue — NOT gold/yellow. Do not use gold anywhere on their page.
- Do not fabricate or assume product names, specs, or prices — always verify from themagic5.com directly.
- International partner — surface to UK, AUS, Switzerland users once portal is live.

---

### FORM

| Field | Value |
|-------|-------|
| **Status** | Active (Nov 2026): prize received, challenge page live. Member discount still to confirm with Timmy |
| **Hero page** | `/partners/form` |
| **Welcome card** | Yes (from the `partner_pages` row) |
| **Geography** | `[UNCONFIRMED]` — confirm with Timmy which countries the discount/prize applies to before geo-targeting |
| **Contact** | Timmy (surname + contact details `[TBD]` — store in local memory, not in public repo) |
| **Partner URL** | https://www.formswim.com |

**What SwimLoading offers them:**
- Partner card + hero page at /partners/form
- `[TBD — agree with Timmy]`

**What they offer members:**
- **Member discounts** on FORM goggles — percentage, code/portal, and geography `[TBD from Timmy]`
- **Prize: one pair of FORM Smart Swim 2 goggles** (received by Dave, 27 Nov 2026)

**Challenge: The 12 Swims of Christmas** (rules chosen by Dave, 27 Nov 2026):
- 1 December 2026 to 6 January 2027 (SAST); swim and log on 12 different days
- 1 entry; +1 for a Christmas Day swim, +1 for a New Year's Day swim (3 at most)
- Delivered to a South African address; past prize winners may win; organiser and household excluded
- Draw 7 January 2027: `node scripts/draw-monthly-winner.mjs 2026-12-01 2027-01-06 "12 Swims of Christmas: FORM Smart Swim 2" --rpc=get_form_challenge_standings`, then approve in /admin and set `winner` in `site-config.js`
- Standings come from `get_form_challenge_standings()` (reads `temp_logs` directly)

**Photos** (`partners/form-*.jpg`): FORM's own product photography from eu.formswim.com (Smart Swim 2 page),
downloaded with Dave's go-ahead 27 Nov 2026 and credited on the page. Confirm with Timmy that this use is fine.
Page accent `#e6ff00` is taken from the same site.

**Product facts on hero page** (verified from formswim.com, Jul 7 2026):
- Tagline: "YOUR SWIM. IN FOCUS."
- Models: Smart Swim 2 LT / Smart Swim 2 / Smart Swim 2 PRO — do NOT publish prices (USD prices on site change)
- "Augmented Reality Display" (patented Waveguide tech) — 9 real-time metrics incl. pace, stroke rate, heart rate, distance, splits
- "SwimStraight™" — patented in-goggle digital compass for open water
- Optical heart rate sensor built in (reads from the temple) — on Smart Swim 2 and PRO
- GPS distance/pace in open water requires pairing with a Garmin or Apple watch — do NOT claim standalone GPS
- HeadCoach™ and Script are Premium (subscription) features — don't present them as included
- FORM ships worldwide (USD/CAD/AUD/EUR/GBP) — but OUR discount/prize geography is still unconfirmed

**Outstanding actions:**
- [ ] Get from Timmy: discount % / code or portal, discount geography, logo assets, preferred copy
- [ ] Get FORM logo asset (page currently uses a text wordmark) — add to `/partners/`
- [x] Hero page + welcome card moved from coming-soon to live (Nov 2026)
- [ ] Add FORM to the International Expansion assessment table once geography is confirmed
- [ ] Store Timmy's contact details in local memory

---

### TRIHARD

| Field | Value |
|-------|-------|
| **Status** | Partnership confirmed (Jul 2026) — presenting sponsor of The Great UK Swim Spot Challenge. Dates confirmed by Dave 2026-07-29: **August 2026 only** (not the DB's placeholder Aug–Sep window — the campaign config still needs updating to match) |
| **Hero page** | `/partners/trihard` (live in coming-soon state) |
| **Welcome card** | Yes (coming soon badge — update once details are confirmed) |
| **Geography** | UK/EU (per existing welcome.html copy) — `[UNCONFIRMED]` exact country list; geo-gating is copy-only, matching every other partner page (no partner has real enforcement) |
| **Contact** | Allyson (email, Jul 2026) — surname/title TBD |
| **Partner URL** | `[TBD]` |

**What SwimLoading offers them:**
- Partner card + hero page at /partners/trihard
- Presenting-sponsor placement on `/uk-challenge` (The Great UK Swim Spot Challenge — MVP shipped Jul 2026, `enabled=false`/`test_mode=true` pending real dates)
- `[TBD — agree remaining terms]`

**What they offer members:**
- **Member discount (confirmed Jul 14 2026 via email):** 15% off at checkout, code `LOADING`. Redeem at `https://trihard.co/?utm_source=swimloading&utm_campaign=partner`. Geography still `[UNCONFIRMED]` — link is trihard.co generally, no country restriction stated.
- **Challenge prize (confirmed Jul 2026 via email, confirmed Jul 11 as a separate arrangement from the Lindi bundle below):** the UK Swim Spot Challenge leaderboard winner receives a bundle of 4 TRIHARD products
- **Separately:** a product bundle shipped to Lindi Mitchell (SwimLoading's UK community lead, training for an English Channel crossing) — agreed Jul 1 2026, shipping address on file. This is personal to Lindi, not the challenge prize.
- Presenting a UK-wide location-discovery challenge: 10 points per unique outdoor UK swim location logged

**Product facts on hero page:**
- Pre- and post-swim skincare for open water athletes: chlorine protection, sun defence, salt recovery
- Real product line (confirmed Jul 2026 via product photography): Chlorine Removal Shampoo, Chlorine Protection Conditioner, Chlorine Removal Body Wash
- Brand name is **"TRIHARD"** (one word, per logo — tagline: "Swim-Specialized Personal Care"). All site copy updated to match Jul 2026.
- **Athlete endorsement (Jul 2026):** IRONMAN 70.3 World Champion Lucy Charles-Barclay uses TRIHARD, per TRIHARD's own Facebook page (wetrihard). Credibility badge added to hero page.
- Discount confirmed (15% off, code `LOADING`) — safe to publish on hero page once Dave approves the copy

**Assets received (Jul 2026):** logo (white/purple/black + source .ai) and 3 product photos, in `/partners/` — optimized web copies: `trihard-logo-white.png`, `trihard-logo-purple.png`, `trihard-products.jpg`, `trihard-beach.jpg`, `trihard-shampoo-beach.jpg`. Originals were 2–19MB each (unusable on web, not committed to git) — resized/compressed to 28–350KB. Product shot + in-use shot are live on `/partners/trihard`; `trihard-beach.jpg` (couple on a palm-lined beach, US-looking location) not yet placed anywhere — note the location doesn't read as UK, worth asking TRIHARD if that's their only lifestyle asset.

**SA history — no distribution business, but leftover stock is fine to ask about:** TRIHARD was ruled out for SA-as-a-channel in the Jun 30–Jul 1 2026 email thread — shipping quotes from their UK warehouse were bad (PostNL ~$28/15+ days, DHL Express ~$101/2–5 days, plus ~$20 duties/taxes/brokerage) and import wasn't even guaranteed. Dave does not want SwimLoading to take on ongoing import/stock/inventory/distribution — no capital for it, and no interest in becoming their SA distributor. **That's distinct from asking Allyson (Jul 2026) whether there's leftover stock from their outgoing SA partner Dave could personally get some of** — small one-off quantity, same shape as prize bundles partners already ship directly (e.g. Maurten, Lindi Mitchell's bundle) — which is fine to ask for.

**SA stock reply (Jul 14 2026 via email):** Allyson confirmed their outgoing SA partner "still has some stock left" but is "currently selling through it" — she's not sure what activations (sales/promo push) they have planned. No firm offer of leftover stock yet; open thread, not resolved.

**Outstanding actions:**
- [x] Get from TRIHARD: discount % / code — 15% off, code `LOADING`, confirmed Jul 14 2026
- [ ] Get from TRIHARD: geography confirmation, Allyson's surname/title
- [x] Confirm real launch/end dates for The Great UK Swim Spot Challenge — **August 2026 only**, confirmed by Dave 2026-07-29 (in the July newsletter build)
- [ ] Update the campaign DB config (`enabled`, `test_mode`, `launch_date`/`end_date`) to August 1–31 2026 — currently still seeded with the old placeholder Aug 1–Sep 30 window and `enabled=false`
- [ ] Follow up with Allyson on SA leftover stock — she confirmed some exists but no firm offer yet (Jul 14 2026)
- [x] Get a TRIHARD logo asset — received Jul 2026, now live on hero page + welcome card
- [x] Confirm brand spelling — "TRIHARD" (one word), site-wide copy updated Jul 2026
- [ ] Update hero page + welcome card from coming-soon to live once discount/geography/dates are confirmed
- [ ] Add TRIHARD to the International Expansion assessment table once geography is confirmed
- [ ] Store contact details in local memory once we have a name

**Notes:**
- The UK Swim Spot Challenge is its own campaign system (`campaigns`/`campaign_*` tables), entirely separate from the monthly draw challenge (`june_challenge_*`) — see the migration files under `sql/applied/2026-07-10_uk-challenge-*.sql`.

---

### JAKED

| Field | Value |
|-------|-------|
| **Status** | Real, active relationship since Jul 2026 (in-person meeting between Dave, Carina and JAKED), not just a cold partnership — hero page live. Carina's sponsorship kit has arrived. As of 13 Nov 2026 (Dave): Carina was seen in the BLADE wetsuit and in the posts, and SwimLoading has 3 wetsuit orders plus interest in costumes. As of 16 Nov 2026 (Dave): interest covers three wetsuits and one swimsuit, and JAKED has agreed to provide commercial pricing and access to its preferred UPS shipping rates (details expected; nothing published until they arrive and Dave confirms). SwimLoading is NOT an authorised or exclusive distributor, and the page must not imply it. |
| **Hero page** | `/partners/jaked`. **Enquiry form added 16 Nov 2026:** an "Interested in JAKED swimwear?" section (`#interest`) with a "Register Your Interest" form (name, email, optional phone, category open-water wetsuit / racing swimsuit / training swimwear, model, fit, size or "need sizing help", colour, quantity, comments, consent tick with the exact wording stored per enquiry, link to /privacy, no marketing opt-in). The hero, wetsuit and gallery buttons now open this form (wetsuit pre-selects open-water wetsuit + BLADE); WhatsApp stays as a smaller "Prefer WhatsApp?" link and the email buttons were removed. Submits to `/api/partner-enquiry` (validation, honeypot, 3 per email per day, 5 per IP per hour), stored in `partner_enquiries` (server-only: RLS on, no policies; migration `sql/applied/2026-11-16_partner-enquiries.sql`, applied 16 Nov 2026), emails Dave (reply-to the customer) and sends the customer a confirmation with a `JKD-XXXXXX` reference via Resend (reply-to support@swimloading.com). Managed at admin-only `/partner-enquiries` (status workflow New, Contacted, Awaiting pricing, Quoted, Confirmed, Ordered from JAKED, Shipped, Completed, Cancelled; internal notes; counts by product, model, size, status; CSV export). This is enquiry coordination only: no cart, payment, stock, pricing, UPS or duty calculation, discount codes or automatic ordering. Tracked as `partner_jaked_register_click` and `partner_jaked_enquiry_submit`. **Rebuilt 13 Nov 2026** in the eo SwimBETTER page's style: full-bleed hero photo, order blocks ("Want a JAKED wetsuit / costume?": WhatsApp to Dave's number plus support@swimloading.com, tracked as `partner_jaked_interest_click` with `what` = general / wetsuit / costume), costume gallery from Dave's Dropbox set (`jaked-hd-*.jpg`, `jaked-full-*.jpg`, `jaked-detail.jpg`, `jaked-carina-sunset.jpg`), laid out as an editorial grid on Carina's feedback of 13 Nov (one large black-and-gold hero photo, mixed sizes, a small detail crop, 4px corners, wider 1160px layout) with a full-screen lightbox (arrows, swipe, Esc; tracked as `partner_jaked_photo_open`), a "Follow the story" block (JAKED @jakedofficial, FB JakedOfficial, LinkedIn jakedofficial; Carina @carinabruwer, YouTube @carinabruwer, FB carinabruwerofficial, carinabruwer.com; SwimLoading), tracked as `partner_jaked_social_click`, and a #MoreThanSport summary (jaked.com/en/pages/morethansport; Carina's place in that programme is NOT stated, unconfirmed). Wetsuit named as the BLADE on Dave's word. No price, delivery or discount is published. Earlier: two photos of Carina in her JAKED wetsuit added 12 Nov 2026 (`partners/jaked-carina-wetsuit-1.jpg`, `-2.jpg`, supplied by Dave; the first is also the link preview image). Wetsuit model, location and photographer are not confirmed, so none is named on the page. Four studio photos of Carina in JAKED costumes added the same day (`partners/jaked-carina-costume-1..4.jpg`, costume names not stated), plus a "Want a JAKED wetsuit or costume?" interest block: a WhatsApp button to Dave's number (Dave asked for it 12 Nov after real buyer interest), tracked as `partner_jaked_interest_click`. It says ordering through SwimLoading isn't set up yet and promises no price, delivery or discount. |
| **Welcome card** | Yes. Photo strip of Carina in her costumes; chip "Orders open", link "Shop JAKED" (partner_pages row updated 13 Nov 2026, migration `sql/applied/2026-11-13_jaked-card-orders-open.sql`; `section` and `status_note` left as they were). |
| **Geography** | `[UNCONFIRMED]` for a general SwimLoading commercial arrangement. Carina's own kit ships direct from Italy to her in SA under her existing customs registration (see Notes). |
| **Contact** | **Edoardo "Eddie" Galbiati**, egalbiati@miriadespa.it, Miriade SpA (Italy) — JAKED's distributor/team. Also cc's Lilia Vassilieva (lvassilieva@miriadespa.it). Confirmed via email thread, 2026-09-23. |
| **Partner URL** | https://www.jaked.com/en |

**What SwimLoading offers them:**
- Partner card + hero page at /partners/jaked, documenting Carina's journey with JAKED (articles, photography, video, product reviews, real-world open-water testing) — pitched by Dave 22 Jul 2026.
- Community engagement through SwimLoading's clubs and events; insight into local swimmer behaviour, product interest and demand as the community grows.
- Engagement reporting once available, so JAKED can see how swimmers interact with partner content/challenges, not just display branding.
- `[Formal commercial terms beyond the above — still TBD]`

**What they offer members:**
- **Carina Bruwer sponsorship (confirmed, in motion since Jul 2026)** — JAKED sponsors Carina Bruwer, SwimLoading's own athlete, with product (not cash). Her kit shipped and is due to arrive September 2026. Kit contents/story details still `[TBD]` pending arrival.
- Member benefits (discount, prize, or portal) — `[TBD, not yet agreed]`. Dave has floated (3 Aug 2026 email, not yet actioned) "a simple special-order process for swimmers wishing to purchase directly from Italy" — i.e. JAKED fulfils direct, SwimLoading does not hold stock or import anything itself. JAKED's own site also already runs a live B2B "Sports Team Kits" quote-request programme (sized for Juniors/Youth/Masters squads) at jaked.com/en/pages/kit-per-squadre-sportive — a ready-made, zero-import path for SwimLoading clubs (Aquasharks, DUC, Bluefin) to order direct, worth pointing clubs at once the partnership is further along.

**Product facts on hero page** (from jaked.com, verified 2026-09-23 by browsing their live site/sitemaps):
- Italian sportswear/swim brand — categories: Swim (Man/Woman/Junior), Open Water, Competition/Racing, Triathlon, Accessories, plus a wider lifestyle apparel range (jackets, polos, sneakers, etc.)
- Flagship open water wetsuit: **BLADE** — multi-thickness construction, GBS seams, YKK zip, raw-cut finishes; product copy attributes a testimonial to ICON Team athlete **Giulio Molinari**.
- Flagship open water racing suit: **J-KAI** — "developed by the Jaked team in collaboration with [open water marathon swimmer] **Domenico Acerenza**"; graduated compression, J-Lab Plasma® surface treatment.
- Competition racing suits (e.g. CLUB Racing Swimsuit), goggles (SPY EXTREME)
- **ICON Team** — JAKED's athlete programme; per their own About Us copy, athletes are treated as "co-creators," not just ambassadors, actively testing/developing products.
- **JAKED Tribe** — their own gamified community app (Goccia points, missions, leaderboard)
- Live B2B programme: **Sports Team Kits** — a quote-request form for sports clubs/companies, explicitly sized by Juniors/Youth/Masters roster counts
- Do not publish prices — link to jaked.com/en

**Engagement tracking (live 4 Oct 2026):** the JAKED page records page views (with source: tagged-link utm_*, or referring site, plus phone/desktop and an anonymous per-browser id) and every click out to jaked.com. Admin-only report: `/partner-stats?partner=jaked`. Short link for Instagram/WhatsApp: `swimloading.com/jaked` (add `?utm_source=instagram&utm_medium=story&utm_campaign=carina-jaked-wetsuit` to see which story drove visits). No names, emails or IP addresses are stored. This is the "engagement reporting" offered to JAKED in the 3 Aug pitch; share it as a screenshot/summary, not the live admin page.

**Outstanding actions:**
- [ ] Confirm formal commercial terms beyond the Carina sponsorship (what SwimLoading offers, what members get) — Dave's 3 Aug 2026 pitch is the working basis, not yet formally agreed
- [ ] Confirm geography for a general member/commercial arrangement (Carina's own kit shipment is already resolved, see Notes)
- [x] Get real logo — pulled from jaked.com's own CDN (2026-09-23), now live on hero page + welcome card as `icons/jaked-logo.png`
- [ ] **Waiting on Eddie**: high-res logos (light/dark), brand/lifestyle photography, product images (open water/endurance focus), company overview, brand guidelines — requested by Dave 3 Aug 2026, chased again 23 Sept 2026. Do not build a photography-heavy section until these arrive; text-only content sourced from jaked.com's own live site is fine in the meantime.
- [ ] Confirm the Carina Bruwer kit contents and story once it arrives (due Sept 2026)
- [ ] Update hero page + welcome card from coming-soon to live once commercial terms are confirmed

**Notes:**
- This connects to the Carina Bruwer swimwear-sponsor pipeline below — JAKED was not on that Tier 1 target list, this came in as a direct Dave/Carina relationship (in-person meeting, Jul 2026), not a cold pipeline contact.
- **Backstory**: Carina previously wore Arena (wetsuit S/Storm+Thunder, Powerskin carbon FR36/IT40, training costume FR36/IT40 or FR38/IT42) and Funkita. Dave's pitch to JAKED explicitly cited Carina's own history: when she first wore Arena wetsuits they were rare at SA open-water events, now they're among the most common — the case for what an athlete's authentic use can do for a brand's local visibility. Compared to Jaked's own organic-growth story in South America (no distributors/warehouses first, real people introducing the brand to their community) as the model for Africa.
- At the **Women's Day Swim** (9 Aug 2026, Africa's largest female-only open-water event), Carina raced the Ladies Mile elite category and finished 2nd in the skins category — still in a standard Funkita training costume, before her JAKED kit arrived (the skins winner, a 17-year-old, wore an Arena full performance suit).
- **Shipment logistics**: Carina's kit ships direct from Italy under her own existing customs registration, using her sole-proprietorship business "AC Bruwer t/a Visio Productions" (ID, customs registration certificate and tax clearance certificate already provided to JAKED, 28 Jul 2026) rather than her Pty Ltd, since the sole-proprietorship already held a customs registration. This is not a SwimLoading-run import/dropship arrangement — JAKED ships, Carina receives.
- Per Dave's email to Eddie, 23 Sept 2026: SwimLoading is "just under 700 swimmers" across 15 countries. Carina has a 3.2km race the following weekend that she won overall in the prior year (beating the full field, including men), and is still planning her longer Africa-based swims.

---

## Onboarding Partners (deal agreed in principle, no page yet)

Recorded 29 Sep 2026. Neither has a hero page, welcome card, route or public mention yet. Do not build any of that until the
`[UNCONFIRMED]` items in the entry are resolved (Rules #1 and #2 above apply).

---

### Zero BS (Our Cosmetics (Pty) Ltd)

| Field | Value |
|-------|-------|
| **Status** | **Confirmed 20 Oct 2026** (Yael Shapiro, via Nicola): **350 Shade samples** + **three sports packs as prizes**, products only. Dave confirmed to Nicola there are **no content fees**; Zero BS supplies product, SwimLoading coordinates the activation, Nicola may attend Langebaan Express to capture her own content. Paid athlete content (Carina/Ryan) is a separate, NOT agreed arrangement. Dave also asked for a few extra products/caps for Derrick's registration team. |
| **Hero page** | `/partners/zerobs` (built 20 Oct 2026, route in vercel.json, tracked as `partner_zerobs_*`, test/zerobs-page.test.js). Text wordmark only: no logo file yet. Updated 9 Nov 2026 after the event (7 Nov 2026): 360 Shade samples handed out in the entrants' goodie bags and three lucky draw prizes (Dave's figures, 9 Nov; the 360 is the only sample count that may be published), plus product and campaign photos from Zero BS's Drive folders. Those photos are brand shots, not event photos: never caption them as taken at Langebaan. Back-of-pack shots read "Dermatologist approved", so they stay off the page. No member discount. Never publish athlete names or contact names. |
| **Welcome card** | Via `partner_pages` (the "New sponsors" placeholder row becomes Zero BS). Migration `sql/2026-10-20_getstoked-live-zerobs-partner.sql`, applied only after Dave types "apply". |
| **Geography** | `[UNCONFIRMED]` — SA company (zerobs.co.za, prices in rand). Whether they ship outside SA is not confirmed; treat as SA-only. |
| **Contact** | **Warren Wilensky** (info@zerobs.co.za), **Nicola Amon** (content/social, main day-to-day contact), **Yael Shapiro** (decides quantities). Nicola asked Dave on 20 Oct for delivery details (full name, cell, delivery address) and the sample deadline: outstanding. |
| **Partner URL** | https://zerobs.co.za |
| **Pipeline row** | `growth_sponsors` id c672cfa2… — still status "Contacted"; should move to "Confirmed"/"In Discussion" (data change, needs the migrations workflow) |

**What SwimLoading offered them (Dave's 15 Sep 2026 email):**
- A Zero BS bundle as a monthly community challenge prize (banner, newsletter feature, winner-announcement post)
- An affiliate/discount arrangement for members through their existing programme
- Logo in the newsletter (55%+ open rate) and social posts for that month
- A dedicated partner page on the platform, linked from the site

**What they offered back (Warren, 25 Sep 2026):** product sponsorship, prizes and samples. Warren did NOT confirm the affiliate/discount item or a month.

**Confirmed facts** (from zerobs.co.za, read 29 Sep 2026 — do not publish prices):
- Tallow-based skincare; their stabilised tallow is branded **Talloren®**; tagline "What you see is what you get"
- Products listed include Healing Balm, Face Butter, Body Butter, Lip Balm, soap/shampoo/shave bar, deodorant, SHADE SPF 40+
- Site states 60-day money-back guarantee, an affiliate programme (login on site), and free shipping over R800 — these are THEIR terms, not a SwimLoading offer
- Black-and-white logo, minimalist style. Logo file: `[NOT YET OBTAINED]`

**Outstanding actions:**
- [x] ~~Decide what footage Nicola is asking for~~ resolved 20 Oct: Nicola captures her own content at Langebaan Express; no fees
- [ ] Send Nicola delivery details + agree sample deadline (asked 20 Oct)
- [ ] Sports pack contents, extra caps/merch for Derrick's team, logo, whether Nicola attends
- [x] (old) Decide what footage — the 25 Sep email says they "request certain video footage for our social media". What that means and whether SwimLoading agrees is `[UNCONFIRMED]`. Reply to Warren/Nicola.
- [ ] Which month is Zero BS's challenge? Calendar has Jun–Sep taken (THEMAGIC5, Blu Smooth, Maurten ×2); Oct onward is open. `[UNCONFIRMED]`
- [ ] Prize: exact bundle contents and value `[UNCONFIRMED]`; samples: for whom and how many `[UNCONFIRMED]`
- [ ] Shipping of prize/samples to Dave: who ships, when `[UNCONFIRMED]`
- [ ] Affiliate/discount arrangement: confirm or drop `[UNCONFIRMED]`
- [ ] Logo + product images from Warren (supplied by them, not lifted from the site)
- [ ] Confirm geography (SA-only?) before any international mention
- [ ] Do not make health claims on the page (eczema, psoriasis, "therapeutic", "dermatologist approved") unless Zero BS supplies their own approved wording. Those are their claims on their own site.

**Notes:**
- The 15 Sep pitch used "730+ members across 15 countries … 97+ active spots … 12 club squads". Refresh member/spot figures from `site-config.js` (via `data-sync`) rather than hand-typing on the page.
- The pitch named swimmers (Cameron Bellamy, Andy Donaldson, Ryan Stramrood, Sarah Ferguson, Carina Bruwer) as community members who would use the product. Do not repeat that on a public page without those swimmers' consent.

---

### Get Stoked × Therabody (recovery & wellness)

| Field | Value |
|-------|-------|
| **Status** | **Live 20 Oct 2026.** Sam confirmed `SWIMLOADING10` is set up: 10% off ALL products on **therabody.co.za**, members may use it. Published on /partners/getstoked. Not published, by design: Dave's personal one-off code, the Theragun stock answer, Carina (Sam thinks her audience may be too international for their SA focus), and Langebaan (Therabody have NOT confirmed attending; staffing is the blocker). Pipeline row moves to Confirmed in `sql/2026-10-20_getstoked-live-zerobs-partner.sql`. |
| **Hero page** | `/partners/getstoked` (live; code shown; tracked as `partner_getstoked_*`) |
| **Welcome card** | Yes, via `partner_pages` (flipped to active / "10% Member Code" in the 20 Oct migration) |
| **Geography** | `[UNCONFIRMED]` — Get Stoked is a South African retailer and, per their site, "Therabody - Official Importer". Whether the code works outside SA is not confirmed; treat as SA-only. |
| **Contact** | **Samantha (Sam)** — samantha@getstoked.co.za (from the pipeline row); surname/role `[UNCONFIRMED]`. Brett is also on the thread `[UNCONFIRMED]`. |
| **Partner URL** | https://getstoked.store (Therabody dealer page: https://getstoked.store/brand/therabody/) |
| **Pipeline row** | `growth_sponsors` id 556cd44c… — "In Discussion", follow-up date 2026-09-28 is now past |

**What Get Stoked/Therabody offered (Sam's email):**
- An **exclusive Therabody discount code for SwimLoading members** — the proposed starting point
- **Occasional competitions or giveaways**, with **educational content** around Therabody and the wider range
- **NOT offered:** a Theragun Mini every month ("wouldn't be sustainable for us from a cost perspective"); Theragun Minis are also out of stock right now, so nothing can ship immediately
- Sam asked whether Dave is happy to start with a member code and build from there, and invited other suggestions

**What Sam confirmed in her email (Oct 2026, undated in the paste):**
- **Member discount:** "we can start by setting up an exclusive 10% discount code for SwimLoading members, valid across all Therabody products on our website." She suggested **SWIMLOADING10** unless Dave prefers another code. **Not set up yet; Dave has not chosen the code.**
- **Content:** Get Stoked will share Therabody's existing recovery content (an article on therabody.com, soon on the .co.za site; a South African blog is being added). SwimLoading may adapt it for swimmers, but **any scientific or product-benefit claim must be supported by Therabody's approved information**. No claims of our own.
- **Langebaan Express (Nov 2026):** Sam is still looking into sending a Therabody team / recovery area. Dave's 8 Oct reply says he and Derrick (event side) are keen, with the 6 km and 12 km swimmers as the first real-world activation. **Therabody has not confirmed. Do not mention publicly until they do.**
- **Exclusivity:** both sides agreed the category (massage/percussion devices, compression technology and similar recovery equipment). The exclusivity arrangement itself is to be shaped after Langebaan. Not written down.
- **Carina Bruwer:** Sam is interested and asked for her handles and audience demographics. Dave's 8 Oct reply attached some information and both sides agreed to keep this separate from the SwimLoading partnership. Carina swims 15 km in Durban later in Oct 2026 (event + charity); Dave is observing from the boat.
- **Dave's own ask:** a Theragun for his personal use and testing, so he can feed his experience into the recovery content. **Sam has not answered.**
- Sam signs as Commercial & Marketing Manager, Get Stoked (importers & distributors of premium cycling & recovery brands). Contact: samantha@getstoked.co.za.

**What Dave proposed earlier (per pipeline row, not confirmed by Therabody):** exclusive discount code, swim-specific recovery content, competitions.

**Confirmed facts:** Get Stoked stocks bike components, apparel, wellness/recovery equipment, supplements and beauty products (getstoked.store, read 29 Sep 2026); Therabody is listed as stocked with "Official Importer" on their product pages. Contact on their site: info@getstoked.co.za.

**Outstanding actions:**
- [x] **Reply to Sam** — sent by Dave 8 Oct 2026 (code SWIMLOADING10, content approach, Langebaan, category, Carina, Theragun ask)
- [ ] **Waiting on Sam:** confirm the code is set up and which website it works on; Langebaan decision; Therabody's approved claims and brand guidelines; the Theragun question; the Carina athlete conversation
- [ ] **Publishing the code.** 10% and the code **SWIMLOADING10** are both chosen, but it is **not live** on their side. Validity, exclusions and expiry `[UNCONFIRMED]`. Do not publish until Get Stoked confirm it works; test it at checkout first, then set `MEMBER_CODE` on the page and update `test/getstoked-page.test.js` on purpose
- [ ] **Which website the code works on.** Sam says "our website". The pipeline note records getstoked.store as a dealer/B2B site (contact form only) and getstokedonline.co.za as the consumer storefront. The page deliberately links to NO retailer until this is confirmed `[UNCONFIRMED]`
- [ ] What competitions/giveaways and how often `[UNCONFIRMED]`; prizes only when stock exists
- [ ] Educational content: who writes it, who approves the claims `[UNCONFIRMED]`
- [ ] Logo/brand assets from them. The Get Stoked logo Dave supplied (215x136 JPEG, white background) is on the page; ask for a larger or transparent version. **No Therabody logo or imagery is used** (Therabody has its own brand rules)
- [ ] Page name: built as **"Get Stoked"** (the partner who signs), with Therabody named as what they distribute. Confirm with Sam how they want it presented

**Notes:**
- Therabody sits in the Tier 3 recovery list for Carina Bruwer (massage guns) — keep the two conversations separate unless Dave says otherwise.
- Do not describe Therabody's products with performance or medical claims beyond what Therabody/Get Stoked supply.

---

## Partner Pipeline

Partners we should consider approaching as SwimLoading grows. No pages, no cards, no mentions until confirmed.

**Strategic framing (Jul 2026, from Carina's partnership advisor):** the better opportunities are often adjacent categories — Carina + SwimLoading give brands access to a niche audience they struggle to reach any other way. Carina's prospectus (`Carina-Bruwer-Partnership-2026.pdf`) is unusually strong because it combines elite athlete + female leadership + adventure travel + ocean conservation + documentary storytelling + SwimLoading's own analytics/ROI measurement — that combination is rare in athlete sponsorship decks.

Also: swimmers buy goggles once a year, but travel/wellness/lifestyle products repeatedly — the bigger sponsorship pool may sit outside pure swim brands.

### Uncategorised (from before this update)

Resolved Sept 2026 — see "SwimLoading itself — sponsor prize pipeline" below. Both rows
are now covered in `sponsor-pipeline.html`'s "Bags, kit & safety" category (Swim Secure,
Red Equipment, BTTLNS, Restube).

### Carina Bruwer — swimwear sponsor targets (Tier 1, highest priority)

Carina needs a primary swimwear sponsor first. **Top 5 right now: JOLYN, Funkita, Arena, Aquasphere, Therabody.**

| Brand | Notes |
|-------|-------|
| Arena | Existing relationship history |
| Funkita | Australian, female-focused, strong open-water positioning. **Contacted Jul 13 2026 — replied Jul 14 2026 (Jen, Customer Service): no budget for a sponsorship package, but offered Carina a product voucher if she wants to wear Funkita for training/racing. No SwimLoading community angle offered.** |
| JOLYN | Massive female swimming audience, aggressive ambassador programme |
| FINIS | Performance-first brand |
| Aquasphere | Good fit for open-water |
| Oceanus Swimwear | Luxury female swimwear — female-empowerment angle |
| Roka | Not just wetsuits anymore |

### Carina Bruwer — Crossing Africa: travel & adventure (Tier 2)

Crossing Africa is closer to expedition sponsorship than swimming sponsorship — think airlines/hotels/tourism boards, not just swim brands. Travel support is often easier to secure than cash sponsorship.

| Category | Brands |
|----------|--------|
| Airlines | Qatar Airways, Emirates, Ethiopian Airlines, Airlink, FlySafair |
| Hotels | Protea Hotels, Southern Sun, Marriott Bonvoy, Radisson Blu |

### Carina Bruwer — recovery & wellness (Tier 3)

Massive overlap with endurance athletes generally.

| Category | Brands |
|----------|--------|
| Massage guns | Therabody, Hyperice, Compex |
| Recovery products | Normatec, Recoverite, TriggerPoint |

### Carina Bruwer — skin, sun & hair (Tier 4)

Almost ignored in swimming sponsorship, yet every swimmer has these problems. Swimming destroys hair — that's a credible story.

| Category | Brands |
|----------|--------|
| Sun protection | Heliocare, Island Tribe, P20, La Roche-Posay |
| Hair | Paul Mitchell, Moroccanoil, Olaplex |

### Carina Bruwer — outdoor & lifestyle (Tier 5)

Often easier to close than swim brands — dry bags, duffels, travel gear and adventure storytelling fit naturally.

| Brands |
|--------|
| YETI, Stanley 1913, Patagonia, The North Face, Sealand Gear, Thule |

### Carina Bruwer — women's leadership brands (Tier 6)

Not swim sponsorship — leadership sponsorship. Most swimmers can't offer executive keynote speaking + founder story + female leadership + endurance sport. Carina can.

| Brands |
|--------|
| Investec, Discovery, Santam, Old Mutual, Nedbank |

### SwimLoading itself — sponsor prize pipeline

**Canonical tracker: `sponsor-pipeline.html`, backed by the `growth_sponsors` Supabase table.**
Live at swimloading.com/Sponsors (routed 16 Sept 2026 — previously local-file-only; the real
auth below made it safe to route). Sign in with a `growth_founders` email via magic link. RLS policy `founders_all` restricts every
read/write to founder emails, so this is real auth, not just obscurity. Live status pipeline
(Idea → Researching → Contacted → In Discussion → Confirmed → Passed), notes, priority flag,
conversation log, contact name/email, owner, next action, and follow-up date all save
instantly — no more editing a static file by hand.

**Combined 16 Sept 2026** — Dave found a second tool, `sponsors-admin_1.html`, already built
against `growth_sponsors` and already in real use: 19 live rows with genuine outreach history
(Lindi's UK contacts since Jun 2026 — Trihard and Blue70 UK both already **Confirmed** — plus
a researched SA push on 15 Sept 2026: DJI, Garmin, Hyperice, Therabody, FINIS, Sealand Gear,
Stream2Sea, Island Tribe, and two new finds not on the original tracker, Zero BS and Botthms).
That live tool is now `sponsor-pipeline.html` — the old static 89-entry array is retired.
- Migrated the 74 static-tracker entries not already live into `growth_sponsors` as new
  `Idea`-status rows (`sql/applied/2026-09-16_import-sponsors-tracker-into-growth-sponsors.sql`)
  — nothing from the original research was lost. 10 entries were skipped as already-live
  duplicates (Red Equipment, Swimtrek, Garmin, Hyperice, Therabody, FINIS, Sealand Gear,
  Stream2Sea, Island Tribe, DJI); 5 "Women's leadership (Carina only)" entries (Investec,
  Discovery, Santam, Old Mutual, Nedbank) were excluded as out of scope — see Tier 6 above,
  their own notes said "for Carina personally, not SwimLoading."
- Added display + add-sponsor fields for `contact_name`, `owner`, `next_action`, and
  `follow_up_date` — all four already held real data (e.g. Stryker's contact "Christian",
  Trihard's "Allyson and Rei", Lindi as owner on most UK rows) but the admin tool's UI never
  showed them.
- Open water safety/tow floats and swim caps (the old `[TBD]` rows above), Garmin, dryrobe,
  cold-water recovery, and swim travel (the Sept 2026 fresh-review categories) are all now
  tracked live in `growth_sponsors` rather than in prose here.
- Swim/adventure travel insurance remains a genuinely open category — add it via the "Add
  sponsor" button if pursued.

---

## International Expansion Notes

SwimLoading is expanding to UK, AUS, and Switzerland. Before surfacing any partner to international users:

1. **Confirm they ship to that country** — don't assume because they're a global brand
2. **Confirm the discount code / deal works in that country** — SA codes often don't apply on international sites
3. **Check if they have a local distributor** — Maurten via Art of Endurance is SA-specific; Maurten UK would need a separate arrangement
4. **Geography-gate partner promotions in the app** — SA partners should not appear in UK/AUS users' dashboards

Current assessment:

| Partner | SA | UK | AUS | Switzerland |
|---------|----|----|-----|-------------|
| Maurten × Art of Endurance | Yes | No (SA-specific arrangement) | No | No |
| Science in Sport | Yes | `[verify]` | `[verify]` | `[verify]` |
| Blu Smooth | Yes | No | No | No |
| THEMAGIC5 | Yes | Yes (ships globally) | Yes | Yes |

---

## Process: Adding a New Partner

1. **Confirm the deal** — get a named contact, agree what each side offers
2. **Gather facts** — product names, correct URLs, discount code (test it), logo file
3. **Build hero page** — `/partners/<slug>.html` using the SwimLoading brand template
4. **Add route** to `vercel.json`
5. **Fill the homepage card fields** on the partner's `partner_pages` row (see the checklist above); welcome.html reads them
6. **Review before pushing** — no unconfirmed facts, no fabricated details
7. **Record here** — fill in this document before the page goes live

---

*Last updated: May 2026*
