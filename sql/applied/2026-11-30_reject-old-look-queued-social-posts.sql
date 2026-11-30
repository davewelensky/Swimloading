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
-- Migration: 2026-11-30_reject-old-look-queued-social-posts.sql   (see MIGRATIONS.md)
-- ================================================================
-- Purpose:
--   Retire queued posts rendered with the old look so the daily autopilot (08:00 UTC) rebuilds those slots and the reserves
--   with the new variety rules (commit 42b79e2). Rows are marked REJECTED, nothing is deleted.
--   KEPT: 1 Dec FORM challenge (hand-made) and 5 Dec JAKED (product photo).
-- Requested by:
--   Dave
-- Rows (10):
--   af5d2ca1-2bb8-41a0-a20c-1321d5717a5d  SCHEDULED 3 Dec  explore carousel
--   20b13f3d-c49d-4338-b380-27da5b4b28b6  SCHEDULED 8 Dec  explore carousel
--   378b209e-c349-4640-85b4-3eca97144186  SCHEDULED 10 Dec crossing season
--   d1eb41e1-ba73-41be-b0df-808cd5f32bc2  PENDING_REVIEW   stale explore (16 Nov week)
--   05a3a2c2-9481-4839-8a84-9dab62f573bf  reserve crossing season
--   db4949de-2f72-4261-82da-134a3655b26a  reserve crossing season
--   81a44cf0-5e71-42e2-a84f-d71eae853e91  reserve map France p1
--   a0d7503e-2abd-44cb-b943-467907372f54  reserve map UK p2
--   c5068bfc-ed6e-4d3c-93f2-6d10bb67c8d6  reserve map UK p3
--   d1f244d4-728f-4b1d-bf2a-b78d8125bda3  reserve map Croatia p1

-- PRE-CHECKS (read-only, 30 Nov 2026): 10 rows, none PUBLISHED, none claimed (idempotency_key null).
--   SELECT id, status, is_reserve, scheduled_for, idempotency_key FROM social_posts WHERE id IN (...the 10 ids below...);

-- BACKUP
CREATE TABLE _bak_20261130_social_posts AS SELECT * FROM social_posts WHERE id IN (
  'af5d2ca1-2bb8-41a0-a20c-1321d5717a5d',
  '20b13f3d-c49d-4338-b380-27da5b4b28b6',
  '378b209e-c349-4640-85b4-3eca97144186',
  'd1eb41e1-ba73-41be-b0df-808cd5f32bc2',
  '05a3a2c2-9481-4839-8a84-9dab62f573bf',
  'db4949de-2f72-4261-82da-134a3655b26a',
  '81a44cf0-5e71-42e2-a84f-d71eae853e91',
  'a0d7503e-2abd-44cb-b943-467907372f54',
  'c5068bfc-ed6e-4d3c-93f2-6d10bb67c8d6',
  'd1f244d4-728f-4b1d-bf2a-b78d8125bda3'
);
ALTER TABLE _bak_20261130_social_posts ENABLE ROW LEVEL SECURITY;

-- MIGRATION (applied only after Dave types "apply")
BEGIN;
UPDATE social_posts
   SET status = 'REJECTED', is_reserve = false, scheduled_for = NULL,
       review_reasons = coalesce(review_reasons, '[]'::jsonb) || '["replaced 30 Nov 2026: rebuilt with the new feed variety rules"]'::jsonb,
       updated_at = now()
 WHERE status IN ('SCHEDULED','APPROVED','PENDING_REVIEW') AND idempotency_key IS NULL AND id IN (
  'af5d2ca1-2bb8-41a0-a20c-1321d5717a5d',
  '20b13f3d-c49d-4338-b380-27da5b4b28b6',
  '378b209e-c349-4640-85b4-3eca97144186',
  'd1eb41e1-ba73-41be-b0df-808cd5f32bc2',
  '05a3a2c2-9481-4839-8a84-9dab62f573bf',
  'db4949de-2f72-4261-82da-134a3655b26a',
  '81a44cf0-5e71-42e2-a84f-d71eae853e91',
  'a0d7503e-2abd-44cb-b943-467907372f54',
  'c5068bfc-ed6e-4d3c-93f2-6d10bb67c8d6',
  'd1f244d4-728f-4b1d-bf2a-b78d8125bda3'
);
COMMIT;

-- ROLLBACK (only if the new rows for those slots are rejected first)
--   UPDATE social_posts s SET status = b.status, is_reserve = b.is_reserve, scheduled_for = b.scheduled_for, review_reasons = b.review_reasons, updated_at = now()
--     FROM _bak_20261130_social_posts b WHERE s.id = b.id;

-- VERIFY (read-only)
--   SELECT status, count(*) FROM social_posts WHERE id IN (SELECT id FROM _bak_20261130_social_posts) GROUP BY 1;  -- expect: REJECTED 10
--   SELECT source_key, scheduled_for FROM social_posts WHERE status = 'SCHEDULED' ORDER BY scheduled_for;           -- expect: FORM 1 Dec, JAKED 5 Dec
