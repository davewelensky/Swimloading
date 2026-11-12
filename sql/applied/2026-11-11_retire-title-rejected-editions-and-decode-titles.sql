-- ================================================================
-- SwimLoading — Migration Template
-- Copy this header into EVERY new migration file.
-- The safety block hard-fails if you are in the wrong project.
-- ================================================================

-- ⚠️  SAFETY CHECK — runs first, aborts everything if wrong project
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM _project_identity
    WHERE key = 'project_name' AND value = 'swimloading'
  ) THEN
    RAISE EXCEPTION
      E'\n\n'
      '╔══════════════════════════════════════════════════════════╗\n'
      '║  WRONG PROJECT — MIGRATION ABORTED                       ║\n'
      '║                                                          ║\n'
      '║  This migration is for: SwimLoading                     ║\n'
      '║  Expected project ref:  szgkzuswelntnevobnoh            ║\n'
      '║                                                          ║\n'
      '║  You are connected to a DIFFERENT Supabase project.     ║\n'
      '║  No changes have been made. Check your browser URL.     ║\n'
      '╚══════════════════════════════════════════════════════════╝'
    USING HINT = 'Check the project ref in your Supabase dashboard URL';
  END IF;
  RAISE NOTICE '✅ Project identity confirmed: swimloading (szgkzuswelntnevobnoh)';
END $$;

-- ================================================================
-- Migration: 2026-11-11_retire-title-rejected-editions-and-decode-titles.sql
-- Process:   see MIGRATIONS.md
-- ================================================================

-- Purpose:
--   Three things, one cause each, one transaction.
--
--   1. RETIRE 91 live "open water swims" that are not swims, where the
--      TITLE ALONE says so. They are 91 of the 708 searchable upcoming
--      editions, and 79 of the 91 are is_indexable — in the sitemap now.
--
--      24  pool length in the title — (25m) / (50m)
--       3  pool course in the title — SCY, pitkän radan
--      11  course, seminar or webinar in the title — koulutus, utbildning, seminaari
--       2  workshop or congress in the title
--       4  another aquatic discipline — water polo, artistic, synchro
--      41  a run or a walk, no swim named — São Silvestre, Carrera
--       1  a fitness class
--       5  not a name — placeholder, bare word, entry class
--
--      Why they are live: the title rules written on 13 Aug 2026
--      (discovery-worker/src/extract/classify.ts, commit 6a9503a) are in git
--      and on main, but the crawler Railway is running does not have them.
--      On 10 Nov it re-extracted 28 Finnish "(25m)" titles and 16 came back
--      with no pool veto and publication_recommendation = 'manual_review';
--      the current code returns 'rejected' for every one. With nothing
--      marked 'rejected', approve_discovery_candidate() GUARD 1 never
--      fired, and they were approved — 51 Uimaliitto rows by hand at
--      /discovery-review, 36 RaceFinder.pt road races by the auto-publish
--      sweep. The other half of the fix is new rules for what the August
--      ones never covered (workshop/seminar/congress, SCY, São Silvestre,
--      Carrera, club socials, placeholders). REDEPLOYING THE WORKER is what
--      stops new ones; this migration removes the ones already published.
--
--   2. DECODE titles stored with an HTML entity or a URL escape left in.
--      All of them came in through a JSON-LD "name" field, which the worker
--      stored raw (fixed in normalize/text.ts, same ship). Exactly four
--      forms exist in the catalogue, and each is replaced by the character
--      it stands for — nothing is invented:
--          &#8211; -> –      &#038; -> &      %26 -> &      &amp; -> &
--      event_editions.title 5 rows, event_series.display_name 5,
--      event_series.canonical_name 4 of 7 (see NOT CHANGED), event_venues 1.
--      One slug is renamed, with the old one kept in previous_slugs so it
--      301s (the 2026-08-18_rename-mangled-event-slugs.sql mechanism).
--
--   3. STOP A RETIRED PAGE COMING BACK. is_indexable is derived by the
--      trigger zz_edition_indexable -> set_edition_indexable(), and its rule
--      never looks at is_searchable. So "retire" (is_searchable = false,
--      is_indexable = false) only holds until the row is next written:
--      any later UPDATE that does not itself change is_indexable recomputes
--      it, and a retired row that is otherwise well-formed comes back TRUE.
--      That is what happened to Ponto Dive Trip. It was retired on 13 Aug;
--      on 20 Aug, 2026-08-20_approved-ai-candidates-are-indexable.sql ran
--          UPDATE event_editions SET updated_at = COALESCE(updated_at, now())
--           WHERE COALESCE(end_date, start_date) >= current_date;
--      to recompute every upcoming row (122 rows share its timestamp,
--      2026-08-20 14:20:45.80298+00). 11 of them were retired rows; 2 met
--      the rule and were re-indexed: Ponto Dive Trip and the retired
--      duplicate lorne-pier-to-pub-2027. Both are in sitemap.xml today and
--      /events/ponto-dive-trip-2026 serves 200 with "index,follow".
--      The fix is the one growth-hub.html already prescribes — change the
--      trigger, never the column: a non-searchable edition is not indexable.
--      Without it, step 2 of THIS migration would re-index the two "Sip,
--      Savour & Dine" rows retired yesterday, just by fixing their titles.

-- Requested by:
--   Dave, 11 Nov 2026 — non-swims and undecoded titles on the homepage's
--   "eight soonest swims" (Uinnin toimitsijakoulutus, Workshop Ledenbinding,
--   Sip, Savour &#038; Dine).

-- NOT CHANGED, deliberately:
--   * Non-swims whose title does not say so. "FinnCup 4 Helsinki", "Maratón
--     Saltillo 2026", "Campeonato Paulista Juvenil de Verão", "DECEMBER
--     SESSION 2 Level 3 - 4:45 PM" — 51 live rows in all — read as pool meets,
--     road races and lesson blocks, but nothing in the title settles it and
--     a rule that guessed would also take real swims (Maratona del Golfo
--     Capri-Napoli names no swim either). They are listed for Dave
--     separately; they need a source-level decision or a human, not a rule.
--   * discovery_candidate_events. Candidates stay 'approved' (so they do not
--     re-enter the queue and re-publish). The redeployed worker re-scores
--     them 'rejected' on its next crawl and re-keys the 28 with undecoded
--     names in place (db/persist.ts reclaimUndecodedNameRow).
--   * event_series.canonical_name on 3 of the 7 rows. Decoding them would
--     give two series the same canonical name, and approve_discovery_candidate()
--     picks a series by that name with LIMIT 1:
--         'mococa &#8211; natacion'      a 'mococa – natacion' series already exists
--         'sip, savour &#038; dine'  ┐   both would become 'sip, savour & dine'
--         'sip, savour %26 dine'     ┘
--     All three belong to retired or completed editions. Their display_name
--     IS repaired; merging the twin series is a separate decision.
--   * Slugs of the two retired "Sip, Savour" rows (both would become
--     sip-savour-dine-2026) and of the two completed CADDA rows. Only a live,
--     upcoming row is renamed — the precedent's own scope.

-- ----------------------------------------------------------------
-- PRE-CHECKS — run on the READ-ONLY connection BEFORE applying.
-- Dry-run 2026-11-11 against production; results beside each query.
-- ----------------------------------------------------------------
--   -- (a) The 91 ids all exist, are searchable and upcoming; 79 indexable.
--   --     expect: found 91, searchable_upcoming 91, indexable 79
--   SELECT count(*) AS found,
--          count(*) FILTER (WHERE is_searchable AND COALESCE(end_date,start_date) >= current_date
--                            AND status NOT IN ('cancelled','completed')) AS searchable_upcoming,
--          count(*) FILTER (WHERE is_indexable) AS indexable
--     FROM event_editions WHERE id IN (
--     -- pool length in the title — (25m) / (50m)  (24)
--     '6239adeb-5305-4fa2-b4ad-225c87824ac4',  -- FI 2026-11-21  Christmas Challenge 2026 (25m)
--     '7f0f209a-3a10-4be8-9d43-8d707e0e566e',  -- FI 2026-11-21  Hössö-uinnit 2026 (25m)
--     'da01135e-9219-4cd7-8b87-188f05115df2',  -- FI 2026-12-11  IKM-Finaalit 2026 (25m)
--     '998bd7d1-169c-4025-83d3-439e93074299',  -- FI 2026-11-13  IKM-alueet 2026 (25m)
--     'e1137a6e-4880-4517-b439-67c2b26638ed',  -- FI 2027-02-20  Intersport Uinnit 2027 (25m)
--     '00b9c1d4-8ed8-4645-9a99-755c087f723d',  -- FI 2026-12-05  Joulu-Uinnit 2026 (25m)
--     '5c3326aa-6df7-4bbc-a0ba-7f838c7024ad',  -- FI 2027-02-13  Jääkarhu-uinnit 2027 (50m)
--     'eac0c16b-6644-487b-85d3-cd8496c14626',  -- FI 2027-02-13  Kaukaveden Talviuinnit 2027 (50m)
--     '3f6f8baf-8540-493d-b629-29661c6bd268',  -- FI 2026-12-12  Keidas-Uinnit 2026 (25m)
--     '314ac4d8-83d7-42f6-beea-8564b7a2ed59',  -- FI 2027-02-06  KemTU uinnit 2027 (25m)
--     '3cc77c9d-cea4-4d04-aba6-ef666c7df07d',  -- FI 2027-01-23  Kempele-uinnit 2027 (25m)
--     '98059983-52ae-4027-aa68-516372bed9e7',  -- FI 2026-11-28  Kokko-Jeppis Games 2026 (25m)
--     '0320b9f8-5345-409e-aafb-2c28b202c9a5',  -- FI 2026-12-17  Lyhyen radan Suomen Mestaruusuinnit 2026 (25m)
--     '9271fa45-bc1a-4ac6-855a-d4577052e5fa',  -- FI 2026-11-29  Marskin uinnit - MiUS 100 vuotta (25m)
--     'eb62c4cc-378b-41d1-8b71-3e58de840bf4',  -- FI 2026-11-20  Mastersmestaruus- & PM-uinnit 2026 (25m)
--     '263e0cee-d7f3-4484-b0b0-04f25d8b30e3',  -- FI 2026-11-28  NU Talviuinnit 2026 (25m)
--     '4557642c-6acf-4214-9600-7cfbe23d529c',  -- FI 2027-02-13  Oskarin Uinnit 2027 (50m)
--     'db07ef86-f8ec-421f-9d10-7a5a6a250598',  -- FI 2026-11-28  Pikkujoulu-uinnit 2026 (25m)
--     '39a693e4-3734-4a25-95f3-69074957d777',  -- FI 2026-12-12  PrimaTimber Uinnit 2026 (25m)
--     '246db6c1-60c4-4354-9060-9f9524f8dc3b',  -- FI 2027-03-06  Salon kevätkisat (25m)
--     '3daf1d66-e5d7-450f-83c0-a9af567c7fd6',  -- FI 2027-01-23  ULPUKKA-uinnit 2027 (25m)
--     'e3996cfa-944f-4375-9ad0-bfdfee2acb8e',  -- FI 2027-02-20  Uikko-uinnit 2027 (25m)
--     'f2c4e071-eb13-44c6-bfab-b9229f96a82e',  -- FI 2027-03-06  Vantaan Kevätuinnit 2027 (25m)
--     'f870e835-19e7-4d3d-bb65-344976a6a195',  -- FI 2027-02-13  Viking Line -uinnit 2027 (50m)
--     -- pool course in the title — SCY, pitkän radan  (3)
--     '884af754-a917-426b-a3df-e966ea78b224',  -- US 2026-11-20  2026 SLOS Pumpkin Pie Invite Dual Sanction SCY Meet
--     '7707d0da-eef2-4f2f-bf11-dc1c07d94f0e',  -- US 2027-01-23  2027 Santa Rosa Masters SCY Resolution Meet
--     '5669e771-0382-4e51-9d02-001e5b3caa7e',  -- FI 2027-03-19  Pitkän radan mastersmestaruusuinnit 2027
--     -- course, seminar or webinar in the title — koulutus, utbildning, seminaari  (11)
--     'd4cc5b87-c970-47bf-b175-2da8b4c0bf21',  -- FI 2027-01-09  Aikuisten uintitekniikka -ohjaajakoulutus
--     '19eeffde-adca-4a89-b1ca-e2d1d9e1f34a',  -- FI 2026-11-14  Deep Dive & Vibes – säännöt haltuun -koulutus
--     '1e738020-271a-477e-9f1e-646ecd79f926',  -- FI 2026-12-09  Domarutbildning i simning (1. kl)
--     '0247aa0e-69a8-4bc9-8681-839c8d880fec',  -- FI 2026-11-21  Taitouinnin DTC-koulutus
--     '70d8beca-84b9-459f-9ba1-df65051ce23e',  -- FI 2026-11-14  Taitouinnin sääntömuutoskoulutus
--     '19a40c04-df3b-4f92-b284-77537a537da7',  -- FI 2026-11-07  Uinnin TASO 1 -valmentajakoulutus
--     '5b9dd293-d40d-4d02-9908-6fd8e68c7963',  -- FI 2027-01-23  Uinnin huippuvalmentajaseminaari
--     'c748effd-daed-4753-8a2f-021aa9501e01',  -- FI 2027-01-13  Uinnin toimitsijakoulutus
--     '44f9e6ea-6481-445e-b5e7-cfff694f7833',  -- FI 2026-11-11  Uinnin toimitsijakoulutus (2.lk) In English
--     '38cf74fc-a83e-4ad8-8b52-9ec3a791be9b',  -- FI 2027-02-06  Vesi- ja tekniikkaralli -ohjaajakoulutus
--     '50068ca0-01e7-4b79-823f-b2a66ef8fd30',  -- FI 2027-01-13  Webinaari: Uimahyppääjän pelkojen valmentaminen, ennaltaehkäiseminen ja hoitaminen
--     -- workshop or congress in the title  (2)
--     '2f0751b5-603a-434f-a440-ed0edc961525',  -- NL 2027-02-13  KNZB Congres 2026
--     '82bd1b68-7698-407d-9020-a44a37feddee',  -- -- 2026-11-11  Workshop Ledenbinding
--     -- another aquatic discipline — water polo, artistic, synchro  (4)
--     '31742e0e-6133-4061-897a-eedc3dc94f39',  -- FI 2026-11-20  Slovakia Synchro
--     '8b1df615-f83b-498b-ba01-cf99a9e4af1f',  -- FI 2026-12-11  Taitouinnin teknisten taitojen mestaruuskisat
--     'e34812c2-653f-46a4-a632-2fb54073a8e4',  -- FI 2026-11-27  Vesipallon U16- ja U18 -ikäisten PM -turnaus 2026
--     'c81cd4cc-4aad-4787-8fa5-d068aa73f8df',  -- FI 2026-12-03  Vesipallon miesten EU -Nations -turnaus 2026
--     -- a run or a walk, no swim named — São Silvestre, Carrera  (41)
--     '7b81194d-c74d-40bc-8591-80b3af134033',  -- MX 2026-11-22  CARRERA FUJISAN SURVEY 2026
--     'f85e24a4-bb98-416c-b57b-02c640a12205',  -- MX 2027-10-11  Carrera Chespirito 5k
--     '6f6630af-5127-43fb-b475-f22954f1cbdb',  -- MX 2027-11-22  Carrera y Caminata CANACO Ciudad Obregón 2026
--     '5b4b6bac-0af1-46b0-a2bd-74acc85757d4',  -- MX 2027-10-25  Daimler Truck 5K — Carrera por la Cura 2026
--     '8a25902b-fc80-45fe-885b-78b3e6699d9c',  -- MX 2027-12-11  San Ildefonso Green Walker Trail Series
--     '38e73fb6-74a3-4f75-8da6-8ec71412cded',  -- PT 2026-12-19  São Silvestre Baía do Seixal
--     '5fa4567c-348f-43a0-a6af-b70c0bdd39fb',  -- PT 2026-12-12  São Silvestre Casa Benfica Almodôvar
--     '5fcc90d6-8e3d-4799-afc2-01e832913992',  -- PT 2026-12-01  São Silvestre Cidade de Ermesinde
--     'af6f29e2-ecb6-4439-9dfb-501ccdd73486',  -- PT 2026-12-20  São Silvestre Cidade do Porto
--     '78a27bd2-63d8-4ba9-89bd-c62866a173c8',  -- PT 2026-12-05  São Silvestre Cortegaça/Esmoriz
--     'f8721ed8-0a24-4f2b-9da8-40743c3b4350',  -- PT 2026-12-13  São Silvestre El Corte Inglés
--     '9683aebe-aba1-44c6-aa4b-58ee77420377',  -- PT 2026-12-19  São Silvestre Manuel dos Santos Almeida
--     '5ddc8c74-69c9-4440-9d7a-6657474b5fe3',  -- PT 2026-12-19  São Silvestre UFESTREMOZ
--     'd17a21f6-d374-457e-91d5-1f1041a5aa3a',  -- PT 2026-12-23  São Silvestre Vila Madeiro
--     '0b0e5b5d-aa06-4d5b-acfd-718421df7dcd',  -- PT 2026-12-12  São Silvestre Vítor Baptista
--     '11ecf540-152c-44dd-bbb6-fd3bf6ff8523',  -- PT 2026-12-31  São Silvestre da Amadora
--     '53cd8b38-8cb4-4d98-ac42-69183f4a5439',  -- PT 2026-12-12  São Silvestre da Batalha
--     'd83653fe-c08c-4bf5-a5fd-e8a5e83d99b8',  -- PT 2026-12-19  São Silvestre da Camarneira
--     '93417e78-1a0a-4161-9a6d-3987dd0f415d',  -- PT 2026-12-18  São Silvestre da Golegã
--     '6090c359-8472-4d86-8fb0-cd6c843c03f5',  -- PT 2026-12-12  São Silvestre de Alcochete
--     '1e334053-42a5-4258-8055-fce478d2406e',  -- PT 2026-12-12  São Silvestre de Almada
--     '62bf3caf-4b9b-4b9d-8876-0e7a806efc61',  -- PT 2026-12-12  São Silvestre de Castelo de Paiva
--     '09fb3f80-a81b-4fa8-8a56-c3e0eb1b45d5',  -- PT 2026-12-27  São Silvestre de Caxarias
--     'e9f2b512-231f-43f9-b53a-720973b94860',  -- PT 2027-01-03  São Silvestre de Espinho
--     '3ca9ea59-0345-42ec-bc8b-58914b612e29',  -- PT 2026-12-23  São Silvestre de Famalicão
--     'f9394d47-ac76-4242-b2ea-896b84037d4a',  -- PT 2026-12-05  São Silvestre de Fornos de Algodres
--     '7e7b4a78-7aba-44d9-98b0-2d934a2d3d76',  -- PT 2026-12-05  São Silvestre de Fátima
--     '68718d92-6684-43b3-9a61-c578608f5e57',  -- PT 2026-12-05  São Silvestre de Idanha-a-Nova
--     'ddc441f6-0120-4e84-9f59-a47cc8fe05a9',  -- PT 2026-12-05  São Silvestre de JAM (Mozelos)
--     '3a0a5511-1d60-4ed4-bc7e-9f467e967c20',  -- PT 2026-12-27  São Silvestre de Lagoa
--     '120a492e-efc0-4372-ac36-f53f3a501e50',  -- PT 2026-12-20  São Silvestre de Leiria
--     '588fb826-c1f5-4fe1-835f-2de5a478fe2d',  -- PT 2026-12-26  São Silvestre de Lisboa
--     'f8aa136c-0367-4317-98a5-c9600c20c28f',  -- PT 2026-12-26  São Silvestre de Mirandela
--     'f67fb948-0f45-4b0a-a95b-73b9707b11e7',  -- PT 2026-12-12  São Silvestre de Oliveira de Frades
--     'b158d18b-3e34-422c-b15d-fa6a5b63027a',  -- PT 2026-12-12  São Silvestre de Ponta Delgada
--     '2109a496-9092-4f18-8a3c-c3743a5eb152',  -- PT 2027-01-02  São Silvestre de Tondela
--     'a36585af-7b7e-4573-9b11-87cecacc664f',  -- PT 2026-12-12  São Silvestre de Vila Nova de Santo André
--     'afc4130a-17ff-46b6-8b7b-99edbade6a51',  -- PT 2026-12-05  São Silvestre de Vila Real de Santo António – Monte Gordo
--     '0f306ab3-c657-43e4-acbd-893053277a3e',  -- PT 2026-12-19  São Silvestre do Algarve
--     '52286cce-d113-4b85-ad46-7bb953f3e3d3',  -- PT 2026-12-08  São Silvestre do Oeste
--     '5546d5a7-f324-48fd-9b1c-6df8e5cb50e2',  -- PT 2026-12-30  São Silvestre dos Olivais
--     -- a fitness class  (1)
--     'cfe531cd-1ff3-4221-8673-8e18895f1c66',  -- US 2026-12-02  Zumba Gold IVC, Fall 2 (ID #26930)
--     -- not a name — placeholder, bare word, entry class  (5)
--     '17eb868e-5a71-4c32-b8de-a282fa9584f4',  -- CA 2027-07-11  CLASSIFIED
--     '2c1070f8-ae42-4e8c-81e9-d51e0184db25',  -- CA 2027-07-11  Coming Soon!
--     'b1fec74e-3cd2-4c35-bf66-ebf9e6d83d90',  -- ZA 2027-02-13  Family Teams
--     'f7d4edf1-dbf5-45af-abeb-9a27c7b2ad6c',  -- -- 2027-05-29  Run
--     'f410a98d-7c6f-4752-8c08-0a0777262912'  -- -- 2027-05-29  Swim
--   );
--
--   -- (b) Titles carrying an entity or an escape. expect: 5 rows, and no
--   --     form other than the four this migration replaces (expect 0).
--   SELECT id, slug, title, status, is_searchable FROM event_editions
--    WHERE title ~ '&#x?[0-9a-fA-F]+;|&[a-zA-Z][a-zA-Z0-9]{1,8};|%[0-9A-Fa-f]{2}';
--   SELECT count(*) FROM event_editions
--    WHERE title ~ '&#x?[0-9a-fA-F]+;|&[a-zA-Z][a-zA-Z0-9]{1,8};|%[0-9A-Fa-f]{2}'
--      AND title !~ '&#8211;|&#038;|%26|&amp;';
--
--   -- (c) Series and venue names. expect: 7 series (5 with the entity in
--   --     display_name, 7 in canonical_name), 1 venue.
--   SELECT id, display_name, canonical_name FROM event_series
--    WHERE display_name ~ '&#8211;|&#038;|%26|&amp;' OR canonical_name ~ '&#8211;|&#038;|%26|&amp;';
--   SELECT id, display_name, canonical_name FROM event_venues
--    WHERE display_name ~ '&#8211;|&#038;|%26|&amp;' OR canonical_name ~ '&#8211;|&#038;|%26|&amp;';
--
--   -- (d) The slug to be renamed is free. expect: 0
--   SELECT count(*) FROM event_editions WHERE slug = 'yog-dakar-2026-senegal-natacion-2026';
--
--   -- (e) Retired rows that are indexable today. expect: 2
--   --     (ponto-dive-trip-2026, lorne-pier-to-pub-2027)
--   SELECT slug FROM event_editions WHERE NOT is_searchable AND is_indexable;
--
--   -- (f) Public catalogue size before. expect: 708
--   SELECT count(*) FROM event_editions
--    WHERE is_searchable AND COALESCE(end_date,start_date) >= current_date
--      AND status NOT IN ('cancelled','completed');

-- ----------------------------------------------------------------
-- BACKUP — required: this migration UPDATEs existing rows.
-- Taken inside the transaction below, RLS enabled on each.
--   _bak_20261111_event_editions   every edition row this touches (98)
--   _bak_20261111_event_series     7 rows
--   _bak_20261111_event_venues     1 row
-- ----------------------------------------------------------------

-- ----------------------------------------------------------------
-- MIGRATION — applied only after Dave types "apply".
-- ----------------------------------------------------------------
BEGIN;

-- ── 0. Backups ──────────────────────────────────────────────────
CREATE TABLE _bak_20261111_event_editions AS
WITH retire AS (
  SELECT unnest(ARRAY[
    -- pool length in the title — (25m) / (50m)  (24)
    '6239adeb-5305-4fa2-b4ad-225c87824ac4',  -- FI 2026-11-21  Christmas Challenge 2026 (25m)
    '7f0f209a-3a10-4be8-9d43-8d707e0e566e',  -- FI 2026-11-21  Hössö-uinnit 2026 (25m)
    'da01135e-9219-4cd7-8b87-188f05115df2',  -- FI 2026-12-11  IKM-Finaalit 2026 (25m)
    '998bd7d1-169c-4025-83d3-439e93074299',  -- FI 2026-11-13  IKM-alueet 2026 (25m)
    'e1137a6e-4880-4517-b439-67c2b26638ed',  -- FI 2027-02-20  Intersport Uinnit 2027 (25m)
    '00b9c1d4-8ed8-4645-9a99-755c087f723d',  -- FI 2026-12-05  Joulu-Uinnit 2026 (25m)
    '5c3326aa-6df7-4bbc-a0ba-7f838c7024ad',  -- FI 2027-02-13  Jääkarhu-uinnit 2027 (50m)
    'eac0c16b-6644-487b-85d3-cd8496c14626',  -- FI 2027-02-13  Kaukaveden Talviuinnit 2027 (50m)
    '3f6f8baf-8540-493d-b629-29661c6bd268',  -- FI 2026-12-12  Keidas-Uinnit 2026 (25m)
    '314ac4d8-83d7-42f6-beea-8564b7a2ed59',  -- FI 2027-02-06  KemTU uinnit 2027 (25m)
    '3cc77c9d-cea4-4d04-aba6-ef666c7df07d',  -- FI 2027-01-23  Kempele-uinnit 2027 (25m)
    '98059983-52ae-4027-aa68-516372bed9e7',  -- FI 2026-11-28  Kokko-Jeppis Games 2026 (25m)
    '0320b9f8-5345-409e-aafb-2c28b202c9a5',  -- FI 2026-12-17  Lyhyen radan Suomen Mestaruusuinnit 2026 (25m)
    '9271fa45-bc1a-4ac6-855a-d4577052e5fa',  -- FI 2026-11-29  Marskin uinnit - MiUS 100 vuotta (25m)
    'eb62c4cc-378b-41d1-8b71-3e58de840bf4',  -- FI 2026-11-20  Mastersmestaruus- & PM-uinnit 2026 (25m)
    '263e0cee-d7f3-4484-b0b0-04f25d8b30e3',  -- FI 2026-11-28  NU Talviuinnit 2026 (25m)
    '4557642c-6acf-4214-9600-7cfbe23d529c',  -- FI 2027-02-13  Oskarin Uinnit 2027 (50m)
    'db07ef86-f8ec-421f-9d10-7a5a6a250598',  -- FI 2026-11-28  Pikkujoulu-uinnit 2026 (25m)
    '39a693e4-3734-4a25-95f3-69074957d777',  -- FI 2026-12-12  PrimaTimber Uinnit 2026 (25m)
    '246db6c1-60c4-4354-9060-9f9524f8dc3b',  -- FI 2027-03-06  Salon kevätkisat (25m)
    '3daf1d66-e5d7-450f-83c0-a9af567c7fd6',  -- FI 2027-01-23  ULPUKKA-uinnit 2027 (25m)
    'e3996cfa-944f-4375-9ad0-bfdfee2acb8e',  -- FI 2027-02-20  Uikko-uinnit 2027 (25m)
    'f2c4e071-eb13-44c6-bfab-b9229f96a82e',  -- FI 2027-03-06  Vantaan Kevätuinnit 2027 (25m)
    'f870e835-19e7-4d3d-bb65-344976a6a195',  -- FI 2027-02-13  Viking Line -uinnit 2027 (50m)
    -- pool course in the title — SCY, pitkän radan  (3)
    '884af754-a917-426b-a3df-e966ea78b224',  -- US 2026-11-20  2026 SLOS Pumpkin Pie Invite Dual Sanction SCY Meet
    '7707d0da-eef2-4f2f-bf11-dc1c07d94f0e',  -- US 2027-01-23  2027 Santa Rosa Masters SCY Resolution Meet
    '5669e771-0382-4e51-9d02-001e5b3caa7e',  -- FI 2027-03-19  Pitkän radan mastersmestaruusuinnit 2027
    -- course, seminar or webinar in the title — koulutus, utbildning, seminaari  (11)
    'd4cc5b87-c970-47bf-b175-2da8b4c0bf21',  -- FI 2027-01-09  Aikuisten uintitekniikka -ohjaajakoulutus
    '19eeffde-adca-4a89-b1ca-e2d1d9e1f34a',  -- FI 2026-11-14  Deep Dive & Vibes – säännöt haltuun -koulutus
    '1e738020-271a-477e-9f1e-646ecd79f926',  -- FI 2026-12-09  Domarutbildning i simning (1. kl)
    '0247aa0e-69a8-4bc9-8681-839c8d880fec',  -- FI 2026-11-21  Taitouinnin DTC-koulutus
    '70d8beca-84b9-459f-9ba1-df65051ce23e',  -- FI 2026-11-14  Taitouinnin sääntömuutoskoulutus
    '19a40c04-df3b-4f92-b284-77537a537da7',  -- FI 2026-11-07  Uinnin TASO 1 -valmentajakoulutus
    '5b9dd293-d40d-4d02-9908-6fd8e68c7963',  -- FI 2027-01-23  Uinnin huippuvalmentajaseminaari
    'c748effd-daed-4753-8a2f-021aa9501e01',  -- FI 2027-01-13  Uinnin toimitsijakoulutus
    '44f9e6ea-6481-445e-b5e7-cfff694f7833',  -- FI 2026-11-11  Uinnin toimitsijakoulutus (2.lk) In English
    '38cf74fc-a83e-4ad8-8b52-9ec3a791be9b',  -- FI 2027-02-06  Vesi- ja tekniikkaralli -ohjaajakoulutus
    '50068ca0-01e7-4b79-823f-b2a66ef8fd30',  -- FI 2027-01-13  Webinaari: Uimahyppääjän pelkojen valmentaminen, ennaltaehkäiseminen ja hoitaminen
    -- workshop or congress in the title  (2)
    '2f0751b5-603a-434f-a440-ed0edc961525',  -- NL 2027-02-13  KNZB Congres 2026
    '82bd1b68-7698-407d-9020-a44a37feddee',  -- -- 2026-11-11  Workshop Ledenbinding
    -- another aquatic discipline — water polo, artistic, synchro  (4)
    '31742e0e-6133-4061-897a-eedc3dc94f39',  -- FI 2026-11-20  Slovakia Synchro
    '8b1df615-f83b-498b-ba01-cf99a9e4af1f',  -- FI 2026-12-11  Taitouinnin teknisten taitojen mestaruuskisat
    'e34812c2-653f-46a4-a632-2fb54073a8e4',  -- FI 2026-11-27  Vesipallon U16- ja U18 -ikäisten PM -turnaus 2026
    'c81cd4cc-4aad-4787-8fa5-d068aa73f8df',  -- FI 2026-12-03  Vesipallon miesten EU -Nations -turnaus 2026
    -- a run or a walk, no swim named — São Silvestre, Carrera  (41)
    '7b81194d-c74d-40bc-8591-80b3af134033',  -- MX 2026-11-22  CARRERA FUJISAN SURVEY 2026
    'f85e24a4-bb98-416c-b57b-02c640a12205',  -- MX 2027-10-11  Carrera Chespirito 5k
    '6f6630af-5127-43fb-b475-f22954f1cbdb',  -- MX 2027-11-22  Carrera y Caminata CANACO Ciudad Obregón 2026
    '5b4b6bac-0af1-46b0-a2bd-74acc85757d4',  -- MX 2027-10-25  Daimler Truck 5K — Carrera por la Cura 2026
    '8a25902b-fc80-45fe-885b-78b3e6699d9c',  -- MX 2027-12-11  San Ildefonso Green Walker Trail Series
    '38e73fb6-74a3-4f75-8da6-8ec71412cded',  -- PT 2026-12-19  São Silvestre Baía do Seixal
    '5fa4567c-348f-43a0-a6af-b70c0bdd39fb',  -- PT 2026-12-12  São Silvestre Casa Benfica Almodôvar
    '5fcc90d6-8e3d-4799-afc2-01e832913992',  -- PT 2026-12-01  São Silvestre Cidade de Ermesinde
    'af6f29e2-ecb6-4439-9dfb-501ccdd73486',  -- PT 2026-12-20  São Silvestre Cidade do Porto
    '78a27bd2-63d8-4ba9-89bd-c62866a173c8',  -- PT 2026-12-05  São Silvestre Cortegaça/Esmoriz
    'f8721ed8-0a24-4f2b-9da8-40743c3b4350',  -- PT 2026-12-13  São Silvestre El Corte Inglés
    '9683aebe-aba1-44c6-aa4b-58ee77420377',  -- PT 2026-12-19  São Silvestre Manuel dos Santos Almeida
    '5ddc8c74-69c9-4440-9d7a-6657474b5fe3',  -- PT 2026-12-19  São Silvestre UFESTREMOZ
    'd17a21f6-d374-457e-91d5-1f1041a5aa3a',  -- PT 2026-12-23  São Silvestre Vila Madeiro
    '0b0e5b5d-aa06-4d5b-acfd-718421df7dcd',  -- PT 2026-12-12  São Silvestre Vítor Baptista
    '11ecf540-152c-44dd-bbb6-fd3bf6ff8523',  -- PT 2026-12-31  São Silvestre da Amadora
    '53cd8b38-8cb4-4d98-ac42-69183f4a5439',  -- PT 2026-12-12  São Silvestre da Batalha
    'd83653fe-c08c-4bf5-a5fd-e8a5e83d99b8',  -- PT 2026-12-19  São Silvestre da Camarneira
    '93417e78-1a0a-4161-9a6d-3987dd0f415d',  -- PT 2026-12-18  São Silvestre da Golegã
    '6090c359-8472-4d86-8fb0-cd6c843c03f5',  -- PT 2026-12-12  São Silvestre de Alcochete
    '1e334053-42a5-4258-8055-fce478d2406e',  -- PT 2026-12-12  São Silvestre de Almada
    '62bf3caf-4b9b-4b9d-8876-0e7a806efc61',  -- PT 2026-12-12  São Silvestre de Castelo de Paiva
    '09fb3f80-a81b-4fa8-8a56-c3e0eb1b45d5',  -- PT 2026-12-27  São Silvestre de Caxarias
    'e9f2b512-231f-43f9-b53a-720973b94860',  -- PT 2027-01-03  São Silvestre de Espinho
    '3ca9ea59-0345-42ec-bc8b-58914b612e29',  -- PT 2026-12-23  São Silvestre de Famalicão
    'f9394d47-ac76-4242-b2ea-896b84037d4a',  -- PT 2026-12-05  São Silvestre de Fornos de Algodres
    '7e7b4a78-7aba-44d9-98b0-2d934a2d3d76',  -- PT 2026-12-05  São Silvestre de Fátima
    '68718d92-6684-43b3-9a61-c578608f5e57',  -- PT 2026-12-05  São Silvestre de Idanha-a-Nova
    'ddc441f6-0120-4e84-9f59-a47cc8fe05a9',  -- PT 2026-12-05  São Silvestre de JAM (Mozelos)
    '3a0a5511-1d60-4ed4-bc7e-9f467e967c20',  -- PT 2026-12-27  São Silvestre de Lagoa
    '120a492e-efc0-4372-ac36-f53f3a501e50',  -- PT 2026-12-20  São Silvestre de Leiria
    '588fb826-c1f5-4fe1-835f-2de5a478fe2d',  -- PT 2026-12-26  São Silvestre de Lisboa
    'f8aa136c-0367-4317-98a5-c9600c20c28f',  -- PT 2026-12-26  São Silvestre de Mirandela
    'f67fb948-0f45-4b0a-a95b-73b9707b11e7',  -- PT 2026-12-12  São Silvestre de Oliveira de Frades
    'b158d18b-3e34-422c-b15d-fa6a5b63027a',  -- PT 2026-12-12  São Silvestre de Ponta Delgada
    '2109a496-9092-4f18-8a3c-c3743a5eb152',  -- PT 2027-01-02  São Silvestre de Tondela
    'a36585af-7b7e-4573-9b11-87cecacc664f',  -- PT 2026-12-12  São Silvestre de Vila Nova de Santo André
    'afc4130a-17ff-46b6-8b7b-99edbade6a51',  -- PT 2026-12-05  São Silvestre de Vila Real de Santo António – Monte Gordo
    '0f306ab3-c657-43e4-acbd-893053277a3e',  -- PT 2026-12-19  São Silvestre do Algarve
    '52286cce-d113-4b85-ad46-7bb953f3e3d3',  -- PT 2026-12-08  São Silvestre do Oeste
    '5546d5a7-f324-48fd-9b1c-6df8e5cb50e2',  -- PT 2026-12-30  São Silvestre dos Olivais
    -- a fitness class  (1)
    'cfe531cd-1ff3-4221-8673-8e18895f1c66',  -- US 2026-12-02  Zumba Gold IVC, Fall 2 (ID #26930)
    -- not a name — placeholder, bare word, entry class  (5)
    '17eb868e-5a71-4c32-b8de-a282fa9584f4',  -- CA 2027-07-11  CLASSIFIED
    '2c1070f8-ae42-4e8c-81e9-d51e0184db25',  -- CA 2027-07-11  Coming Soon!
    'b1fec74e-3cd2-4c35-bf66-ebf9e6d83d90',  -- ZA 2027-02-13  Family Teams
    'f7d4edf1-dbf5-45af-abeb-9a27c7b2ad6c',  -- -- 2027-05-29  Run
    'f410a98d-7c6f-4752-8c08-0a0777262912'  -- -- 2027-05-29  Swim
  ]::uuid[]) AS id
)
SELECT e.*, now() AS backed_up_at,
       CASE WHEN r.id IS NOT NULL THEN 'retire' ELSE 'title_or_reindex' END AS _change
  FROM event_editions e
  LEFT JOIN retire r ON r.id = e.id
 WHERE r.id IS NOT NULL
    OR e.title ~ '&#8211;|&#038;|%26|&amp;'
    OR (NOT e.is_searchable AND e.is_indexable);
ALTER TABLE _bak_20261111_event_editions ENABLE ROW LEVEL SECURITY;

CREATE TABLE _bak_20261111_event_series AS
SELECT s.*, now() AS backed_up_at FROM event_series s
 WHERE s.display_name ~ '&#8211;|&#038;|%26|&amp;' OR s.canonical_name ~ '&#8211;|&#038;|%26|&amp;';
ALTER TABLE _bak_20261111_event_series ENABLE ROW LEVEL SECURITY;

CREATE TABLE _bak_20261111_event_venues AS
SELECT v.*, now() AS backed_up_at FROM event_venues v
 WHERE v.display_name ~ '&#8211;|&#038;|%26|&amp;' OR v.canonical_name ~ '&#8211;|&#038;|%26|&amp;';
ALTER TABLE _bak_20261111_event_venues ENABLE ROW LEVEL SECURITY;

-- Refuse to continue if the row set is not the one that was dry-run.
DO $$
DECLARE n_retire integer; n_odd integer;
BEGIN
  SELECT count(*) INTO n_retire FROM _bak_20261111_event_editions WHERE _change = 'retire';
  IF n_retire <> 91 THEN
    RAISE EXCEPTION 'Expected 91 editions to retire, found % — the data has moved since the dry-run. Nothing applied.', n_retire;
  END IF;
  SELECT count(*) INTO n_odd FROM event_editions
   WHERE title ~ '&#x?[0-9a-fA-F]+;|&[a-zA-Z][a-zA-Z0-9]{1,8};|%[0-9A-Fa-f]{2}'
     AND title !~ '&#8211;|&#038;|%26|&amp;';
  IF n_odd <> 0 THEN
    RAISE EXCEPTION '% title(s) carry an entity this migration does not handle — re-run the dry-run. Nothing applied.', n_odd;
  END IF;
END $$;

-- ── 1. The trigger: a retired edition is never indexable ────────
-- FIRST, so every UPDATE below is evaluated under the corrected rule.
-- Identical to the live definition except for the one added line.
CREATE OR REPLACE FUNCTION public.set_edition_indexable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- An explicit hand-edit of the column wins, exactly as before.
  IF TG_OP = 'UPDATE' AND NEW.is_indexable IS DISTINCT FROM OLD.is_indexable THEN
    RETURN NEW;
  END IF;

  NEW.is_indexable := (
        -- ADDED 2026-11-11. A retired edition (is_searchable = false) must
        -- not be recomputed back into the sitemap by an unrelated write.
        -- Ponto Dive Trip was, on 20 Aug 2026, seven days after it was
        -- retired.
        NEW.is_searchable
    AND NEW.date_confirmed
    AND NEW.start_date IS NOT NULL
    AND NEW.start_date >= current_date
    AND NEW.status NOT IN ('cancelled','postponed','completed')
    AND NEW.verification_tier IN ('confirmed','listed')
    -- An AI-read candidate blocks indexing only while it is UNAPPROVED.
    -- 'rejected', 'pending' and 'needs_review' still block: nothing a human
    -- has not stood behind reaches Google.
    AND NOT EXISTS (
      SELECT 1 FROM discovery_candidate_events c
       WHERE c.id = NEW.source_candidate_id
         AND c.extraction_method = 'ai_fallback'
         AND c.candidate_status IS DISTINCT FROM 'approved')
  );
  RETURN NEW;
END;
$function$;

-- ── 2. Retire the 91 ────────────────────────────────────────────
UPDATE event_editions e
   SET is_searchable = false,
       is_indexable  = false
  FROM _bak_20261111_event_editions b
 WHERE b.id = e.id AND b._change = 'retire';

-- ── 3. Decode titles and names ──────────────────────────────────
UPDATE event_editions
   SET title = replace(replace(replace(replace(title, '&#8211;', '–'), '&#038;', '&'), '%26', '&'), '&amp;', '&')
 WHERE title ~ '&#8211;|&#038;|%26|&amp;';

UPDATE event_series
   SET display_name = replace(replace(replace(replace(display_name, '&#8211;', '–'), '&#038;', '&'), '%26', '&'), '&amp;', '&')
 WHERE display_name ~ '&#8211;|&#038;|%26|&amp;';

-- canonical_name only where the decoded form is not already another
-- series' name (see NOT CHANGED). Evaluated against the pre-update table,
-- so the two "sip, savour" rows exclude each other.
UPDATE event_series s
   SET canonical_name = replace(replace(replace(replace(s.canonical_name, '&#8211;', '–'), '&#038;', '&'), '%26', '&'), '&amp;', '&')
 WHERE s.canonical_name ~ '&#8211;|&#038;|%26|&amp;'
   AND NOT EXISTS (
     SELECT 1 FROM event_series x
      WHERE x.id <> s.id
        AND replace(replace(replace(replace(x.canonical_name, '&#8211;', '–'), '&#038;', '&'), '%26', '&'), '&amp;', '&')
          = replace(replace(replace(replace(s.canonical_name, '&#8211;', '–'), '&#038;', '&'), '%26', '&'), '&amp;', '&'));

UPDATE event_venues
   SET display_name   = replace(display_name,   '&amp;', '&'),
       canonical_name = replace(canonical_name, '&amp;', '&')
 WHERE display_name ~ '&amp;' OR canonical_name ~ '&amp;';

-- ── 4. One slug, with a 301 from the old one ────────────────────
UPDATE event_editions e
   SET slug           = 'yog-dakar-2026-senegal-natacion-2026',
       previous_slugs = (SELECT array_agg(DISTINCT v) FROM unnest(e.previous_slugs || ARRAY[e.slug]) AS v)
 WHERE e.id = 'ee02292c-79f2-4ec1-bec3-610ac4b6fa5f'
   AND e.slug = 'yog-dakar-2026-8211-senegal-8211-natacion-2026'
   AND NOT EXISTS (SELECT 1 FROM event_editions x WHERE x.slug = 'yog-dakar-2026-senegal-natacion-2026');

-- ── 5. Recompute the retired rows that were re-indexed ──────────
-- A no-op write: the corrected trigger does the rest, so this cannot
-- produce a different answer from the live path.
UPDATE event_editions
   SET updated_at = COALESCE(updated_at, now())
 WHERE NOT is_searchable AND is_indexable;

COMMIT;

-- ----------------------------------------------------------------
-- ROLLBACK
-- ----------------------------------------------------------------
--   BEGIN;
--   -- 1. The trigger function, as it was (drop the one added line):
--   --    re-run the CREATE OR REPLACE from
--   --    sql/applied/2026-08-20_approved-ai-candidates-are-indexable.sql.
--   -- 2. Rows. is_indexable differs from the backup on every row touched,
--   --    so the trigger's "explicit change wins" branch keeps what is set here.
--   UPDATE event_editions e
--      SET is_searchable = b.is_searchable, is_indexable = b.is_indexable,
--          title = b.title, slug = b.slug, previous_slugs = b.previous_slugs
--     FROM _bak_20261111_event_editions b WHERE b.id = e.id;
--   UPDATE event_series s SET display_name = b.display_name, canonical_name = b.canonical_name
--     FROM _bak_20261111_event_series b WHERE b.id = s.id;
--   UPDATE event_venues v SET display_name = b.display_name, canonical_name = b.canonical_name
--     FROM _bak_20261111_event_venues b WHERE b.id = v.id;
--   COMMIT;
--   -- Check is_indexable against the backup afterwards; where a row's flag
--   -- was unchanged by this migration the trigger recomputes it, which is
--   -- the value it had. Backups are dropped by a later migration, not here.

-- ----------------------------------------------------------------
-- VERIFY — run on the READ-ONLY connection AFTER applying.
-- ----------------------------------------------------------------
--   -- 1. All 91 are out of the catalogue and out of the sitemap. expect: 0, 0
--   SELECT count(*) FILTER (WHERE e.is_searchable) AS still_searchable,
--          count(*) FILTER (WHERE e.is_indexable)  AS still_indexable
--     FROM event_editions e JOIN _bak_20261111_event_editions b ON b.id = e.id
--    WHERE b._change = 'retire';
--
--   -- 2. Catalogue size. expect: 617 (708 - 91), give or take any edition
--   --    whose date passed or that the crawler published in between.
--   SELECT count(*) FROM event_editions
--    WHERE is_searchable AND COALESCE(end_date,start_date) >= current_date
--      AND status NOT IN ('cancelled','completed');
--
--   -- 3. No retired edition is indexable. expect: 0
--   SELECT count(*) FROM event_editions WHERE NOT is_searchable AND is_indexable;
--
--   -- 4. No entity or escape left in a title or a display name. expect: 0, 0, 0
--   SELECT (SELECT count(*) FROM event_editions WHERE title ~ '&#x?[0-9a-fA-F]+;|&[a-zA-Z][a-zA-Z0-9]{1,8};|%[0-9A-Fa-f]{2}') AS editions,
--          (SELECT count(*) FROM event_series  WHERE display_name ~ '&#8211;|&#038;|%26|&amp;') AS series,
--          (SELECT count(*) FROM event_venues  WHERE display_name ~ '&amp;' OR canonical_name ~ '&amp;') AS venues;
--
--   -- 5. The three canonical names left alone on purpose. expect: 3 rows
--   --    (mococa, sip savour x2)
--   SELECT canonical_name FROM event_series WHERE canonical_name ~ '&#8211;|&#038;|%26|&amp;';
--
--   -- 6. The renamed slug, and its old form remembered. expect: 1 row,
--   --    previous_slugs = {yog-dakar-2026-8211-senegal-8211-natacion-2026}
--   SELECT slug, title, previous_slugs FROM event_editions WHERE id = 'ee02292c-79f2-4ec1-bec3-610ac4b6fa5f';
--
--   -- 7. The retire is now durable: a write that does not mention
--   --    is_indexable no longer brings a retired row back. Read-only proof —
--   --    the function body contains the new condition. expect: true
--   SELECT pg_get_functiondef('public.set_edition_indexable()'::regprocedure) LIKE '%NEW.is_searchable%';
--
--   -- 8. Real swims untouched — spot checks. expect: all is_searchable = true
--   SELECT title, is_searchable FROM event_editions
--    WHERE title IN ('Powercor Lorne Pier to Pub','aQuellé Midmar Mile','Great North SwimRun',
--                    'Acuatlón Las Estacas — Noviembre 2026','Oceanman Vouliagmeni');
--
--   -- 9. Live: https://www.swimloading.com/sitemap.xml no longer lists
--   --    ponto-dive-trip-2026, and /events/ponto-dive-trip-2026 is noindex.
