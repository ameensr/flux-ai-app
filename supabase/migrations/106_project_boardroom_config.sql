-- ══════════════════════════════════════════════════════════════════════════════
-- Migration 106: Project-Level Configuration — Boardroom Animation Toggle
--
-- Ensures `public.projects.metadata` is non-null JSONB across all projects so
-- per-project settings like `boardroom_animation_enabled` persist cleanly
-- alongside `openproject` without duplicate configuration records.
-- Default behavior when `boardroom_animation_enabled` is omitted: ON (true).
-- Also exposes an authenticated RPC so any report viewer can resolve whether
-- Boardroom Animation is enabled for a project before rendering the animation.
-- ══════════════════════════════════════════════════════════════════════════════

ALTER TABLE public.projects
  ALTER COLUMN metadata SET DEFAULT '{}'::jsonb;

UPDATE public.projects
SET metadata = '{}'::jsonb
WHERE metadata IS NULL;

CREATE OR REPLACE FUNCTION public.get_project_boardroom_animation_enabled(
  p_project_id UUID DEFAULT NULL,
  p_project_name TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_metadata JSONB;
BEGIN
  IF p_project_id IS NOT NULL THEN
    SELECT metadata INTO v_metadata
    FROM public.projects
    WHERE id = p_project_id
    LIMIT 1;
  END IF;

  IF v_metadata IS NULL AND p_project_name IS NOT NULL AND length(trim(p_project_name)) > 0 THEN
    SELECT metadata INTO v_metadata
    FROM public.projects
    WHERE lower(trim(name)) = lower(trim(p_project_name))
    LIMIT 1;
  END IF;

  IF v_metadata IS NULL OR NOT (v_metadata ? 'boardroom_animation_enabled') THEN
    RETURN TRUE;
  END IF;

  RETURN COALESCE((v_metadata->>'boardroom_animation_enabled')::BOOLEAN, TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.get_project_boardroom_animation_enabled(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_project_boardroom_animation_enabled(UUID, TEXT) TO authenticated;
