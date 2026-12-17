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
-- Migration: 2026-12-17_venue-missing-countries.sql
-- Process:   see MIGRATIONS.md
-- Applied:   17 Dec 2026 via supabase-admin after Dave typed "apply"; verified read-only, all as expected
-- ================================================================

-- Purpose:
--   Give 13 event venues the country their own stored text, event title or coordinates already settle. Without it their
--   17 upcoming swims never appear in a country search on /explore: a search of Switzerland finds nothing while the
--   Lac Léman swim is listed. Optional: no code depends on it.
--
--   CH  Lac Léman: the event title begins SWITZERLAND
--   ME  Melijne, near Herceg Novi: title begins MONTENEGRO
--   GR  Panormos, Skopelos: title begins GREECE
--   GR  Pollonia, Milos: title begins GREECE
--   PH  Olongapo, Zambales, Philippines
--   TC  Providenciales, Turks and Caicos Islands
--   US  Waikiki, Hawai'i
--   MX  Cancún, ROO (Quintana Roo); coordinates 21.14, -86.75
--   MX  Guaymas, SON (Sonora); coordinates 27.97, -111.11
--   MX  Los Cabos, BCS (Baja California Sur); coordinates 23.01, -109.72
--   MX  San Carlos, SON (Sonora); coordinates 27.96, -111.10
--   KY  George Town, GCI (Grand Cayman); coordinates 19.34, -81.38
--   KN  Nevis; coordinates 17.15, -62.59
--
--   Left alone because the stored text does not settle it: Manly, Lough Cutra Castle, Marina Grande, North Wales, TAS, VIC,
--   Skopelos (a second, bare entry with no source) and the virtual Rottnest swim.

-- Requested by:
--   Dave (17 Dec 2026)

-- ----------------------------------------------------------------
-- PRE-CHECKS (read-only). Run 17 Dec 2026: 13 venues, all without a country.
-- ----------------------------------------------------------------
-- SELECT count(*) FROM event_venues WHERE country_code IS NULL AND id IN (
--   'f8ba7694-f368-4353-80f0-ca4d41702c50',
--   '5ddebdac-2697-4dca-92e8-3e6eb499dfc7',
--   'a5f3d132-a10e-4f19-a07a-81a4c7404b1a',
--   '8fb5402f-22c1-48fc-b7d0-79fbdf2e2f66',
--   'abbb7028-25cf-47b5-80bc-1e6602a743b3',
--   '83408cd8-2d02-4696-b5a4-7e758e237b21',
--   '3c5aeb37-d4ad-46f5-9250-2accdc2fc033',
--   '30788894-5917-483d-8aff-905492c6b31b',
--   'ba60dd55-f812-4db4-b149-cbe93c47a63a',
--   '7a4907af-c65a-4635-96a7-3fcabdb49b6e',
--   '63515e1c-4d21-4dfa-b4ff-9fcdc379277b',
--   '315a83f2-29b3-4b73-acaf-105f6569d5c8',
--   '54995a99-6c38-4810-9254-3e0cf77c7ba9');     -- expect: 13

-- ----------------------------------------------------------------
-- BACKUP and MIGRATION: applied only after Dave types "apply".
-- ----------------------------------------------------------------
BEGIN;

CREATE TABLE public._bak_20261217_event_venues AS SELECT * FROM public.event_venues WHERE id IN (
  'f8ba7694-f368-4353-80f0-ca4d41702c50',
  '5ddebdac-2697-4dca-92e8-3e6eb499dfc7',
  'a5f3d132-a10e-4f19-a07a-81a4c7404b1a',
  '8fb5402f-22c1-48fc-b7d0-79fbdf2e2f66',
  'abbb7028-25cf-47b5-80bc-1e6602a743b3',
  '83408cd8-2d02-4696-b5a4-7e758e237b21',
  '3c5aeb37-d4ad-46f5-9250-2accdc2fc033',
  '30788894-5917-483d-8aff-905492c6b31b',
  'ba60dd55-f812-4db4-b149-cbe93c47a63a',
  '7a4907af-c65a-4635-96a7-3fcabdb49b6e',
  '63515e1c-4d21-4dfa-b4ff-9fcdc379277b',
  '315a83f2-29b3-4b73-acaf-105f6569d5c8',
  '54995a99-6c38-4810-9254-3e0cf77c7ba9');
ALTER TABLE public._bak_20261217_event_venues ENABLE ROW LEVEL SECURITY;

UPDATE public.event_venues v SET country_code = x.cc
FROM (VALUES
    ('f8ba7694-f368-4353-80f0-ca4d41702c50'::uuid, 'CH'),
    ('5ddebdac-2697-4dca-92e8-3e6eb499dfc7'::uuid, 'ME'),
    ('a5f3d132-a10e-4f19-a07a-81a4c7404b1a'::uuid, 'GR'),
    ('8fb5402f-22c1-48fc-b7d0-79fbdf2e2f66'::uuid, 'GR'),
    ('abbb7028-25cf-47b5-80bc-1e6602a743b3'::uuid, 'PH'),
    ('83408cd8-2d02-4696-b5a4-7e758e237b21'::uuid, 'TC'),
    ('3c5aeb37-d4ad-46f5-9250-2accdc2fc033'::uuid, 'US'),
    ('30788894-5917-483d-8aff-905492c6b31b'::uuid, 'MX'),
    ('ba60dd55-f812-4db4-b149-cbe93c47a63a'::uuid, 'MX'),
    ('7a4907af-c65a-4635-96a7-3fcabdb49b6e'::uuid, 'MX'),
    ('63515e1c-4d21-4dfa-b4ff-9fcdc379277b'::uuid, 'MX'),
    ('315a83f2-29b3-4b73-acaf-105f6569d5c8'::uuid, 'KY'),
    ('54995a99-6c38-4810-9254-3e0cf77c7ba9'::uuid, 'KN')
) AS x(id, cc)
WHERE v.id = x.id AND v.country_code IS NULL;

DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.event_venues v JOIN public._bak_20261217_event_venues b USING (id)
  WHERE b.country_code IS NULL AND v.country_code IS NOT NULL;
  IF n <> 13 THEN RAISE EXCEPTION 'expected 13 venues changed, got %', n; END IF;
END $$;

COMMIT;

-- ----------------------------------------------------------------
-- ROLLBACK
-- ----------------------------------------------------------------
-- UPDATE event_venues v SET country_code = b.country_code FROM _bak_20261217_event_venues b WHERE b.id = v.id;

-- ----------------------------------------------------------------
-- VERIFY (read-only)
-- ----------------------------------------------------------------
-- SELECT v.country_code, count(*) FROM event_venues v JOIN _bak_20261217_event_venues USING (id) GROUP BY 1 ORDER BY 1;
--   -- expect: CH 1, GR 2, KN 1, KY 1, ME 1, MX 4, PH 1, TC 1, US 1
