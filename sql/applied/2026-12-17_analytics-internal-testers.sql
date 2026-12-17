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
-- Migration: 2026-12-17_analytics-internal-testers.sql
-- Process:   see MIGRATIONS.md
-- Applied:   17 Dec 2026 via supabase-admin after Dave typed "apply"; verified read-only, all as expected
-- ================================================================

-- Purpose:
--   A short list of accounts whose visits are our own testing, so /admin can leave them out of the visitor figures.
--   Chosen by name on /admin; being an admin puts nobody on it. Changes no existing table and deletes no analytics row.

-- Requested by:
--   Dave (17 Dec 2026)

-- ----------------------------------------------------------------
-- PRE-CHECKS (read-only)
-- ----------------------------------------------------------------
-- SELECT to_regclass('public.analytics_internal_testers');                                   -- expect: null
-- SELECT count(*) FROM profiles WHERE id IN ('df137255-3add-4153-b368-32e06e2be188',
--                                            'cff2fc33-4a55-451b-8c7f-20f12c1898ce');        -- expect: 2
-- Both run 17 Dec 2026 with the expected results.

-- ----------------------------------------------------------------
-- BACKUP: not needed. Nothing existing is changed.
-- ----------------------------------------------------------------

-- ----------------------------------------------------------------
-- MIGRATION: applied only after Dave types "apply".
-- ----------------------------------------------------------------
BEGIN;

CREATE TABLE public.analytics_internal_testers (
  user_id  uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  label    text NOT NULL CHECK (length(label) BETWEEN 1 AND 80),
  added_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.analytics_internal_testers IS 'Accounts whose analytics_events are our own testing. Read by admin.html; the events themselves are kept.';

ALTER TABLE public.analytics_internal_testers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.analytics_internal_testers FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.analytics_internal_testers TO authenticated;

CREATE POLICY admin_manage_internal_testers ON public.analytics_internal_testers
  FOR ALL TO authenticated
  USING      (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_admin = true))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_admin = true));

INSERT INTO public.analytics_internal_testers (user_id, label) VALUES
  ('df137255-3add-4153-b368-32e06e2be188', 'Dave'),
  ('cff2fc33-4a55-451b-8c7f-20f12c1898ce', 'Carina');

COMMIT;

-- ----------------------------------------------------------------
-- ROLLBACK
-- ----------------------------------------------------------------
-- DROP TABLE public.analytics_internal_testers;      -- /admin then says the list is not set up, and counts everyone

-- ----------------------------------------------------------------
-- VERIFY (read-only)
-- ----------------------------------------------------------------
-- SELECT label FROM analytics_internal_testers ORDER BY label;                                              -- expect: Carina, Dave
-- SELECT relrowsecurity FROM pg_class WHERE oid = 'public.analytics_internal_testers'::regclass;            -- expect: true
-- SELECT has_table_privilege('anon', 'public.analytics_internal_testers', 'SELECT');                        -- expect: false
