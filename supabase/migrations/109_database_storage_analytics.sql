-- 109_database_storage_analytics.sql
-- Streamlined PostgreSQL + Supabase Storage measurement for the Database Storage section.
-- Drops any superseded overloaded RPC signature before creating the zero-arg function.

DO $$
BEGIN
  GRANT USAGE ON SCHEMA storage TO postgres;
  GRANT SELECT ON TABLE storage.objects TO postgres;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- Singleton storage quota configuration (NULL until explicitly set by Super Admin)
CREATE TABLE IF NOT EXISTS public.storage_quota_config (
  id uuid PRIMARY KEY DEFAULT '00000000-0000-0000-0000-000000000001'::uuid,
  db_capacity_bytes bigint NULL CHECK (db_capacity_bytes IS NULL OR db_capacity_bytes > 0),
  file_capacity_bytes bigint NULL CHECK (file_capacity_bytes IS NULL OR file_capacity_bytes > 0),
  plan_name text NULL,
  updated_by uuid NULL REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.storage_quota_config (id, db_capacity_bytes, file_capacity_bytes, plan_name)
VALUES ('00000000-0000-0000-0000-000000000001'::uuid, NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.storage_quota_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read storage quota config" ON public.storage_quota_config;
CREATE POLICY "Admins can read storage quota config"
  ON public.storage_quota_config
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('admin', 'super_admin')
    )
  );

REVOKE ALL ON TABLE public.storage_quota_config FROM PUBLIC;
GRANT SELECT ON TABLE public.storage_quota_config TO authenticated;

CREATE OR REPLACE FUNCTION public.set_storage_quota_config(
  p_db_capacity_bytes bigint DEFAULT NULL,
  p_file_capacity_bytes bigint DEFAULT NULL,
  p_plan_name text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.role INTO v_role
  FROM public.profiles p
  WHERE p.id = v_uid;

  IF v_role IS NULL OR v_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Forbidden: only super_admin can update storage quota limits'
      USING ERRCODE = '42501';
  END IF;

  IF p_db_capacity_bytes IS NOT NULL AND p_db_capacity_bytes <= 0 THEN
    RAISE EXCEPTION 'Invalid db_capacity_bytes: must be positive or NULL';
  END IF;

  IF p_file_capacity_bytes IS NOT NULL AND p_file_capacity_bytes <= 0 THEN
    RAISE EXCEPTION 'Invalid file_capacity_bytes: must be positive or NULL';
  END IF;

  INSERT INTO public.storage_quota_config (
    id,
    db_capacity_bytes,
    file_capacity_bytes,
    plan_name,
    updated_by,
    updated_at
  )
  VALUES (
    '00000000-0000-0000-0000-000000000001'::uuid,
    p_db_capacity_bytes,
    p_file_capacity_bytes,
    NULLIF(BTRIM(p_plan_name), ''),
    v_uid,
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    db_capacity_bytes = EXCLUDED.db_capacity_bytes,
    file_capacity_bytes = EXCLUDED.file_capacity_bytes,
    plan_name = EXCLUDED.plan_name,
    updated_by = EXCLUDED.updated_by,
    updated_at = now();

  RETURN jsonb_build_object(
    'dbCapacityBytes', p_db_capacity_bytes,
    'fileCapacityBytes', p_file_capacity_bytes,
    'planName', NULLIF(BTRIM(p_plan_name), '')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.set_storage_quota_config(bigint, bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_storage_quota_config(bigint, bigint, text) TO authenticated;

-- Drop earlier parameterized overload if previously created
DROP FUNCTION IF EXISTS public.get_database_storage_analytics(text, boolean);

CREATE OR REPLACE FUNCTION public.get_database_storage_analytics()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage, pg_catalog
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_database_bytes bigint := 0;
  v_public_table_count bigint := 0;
  v_file_bytes bigint := 0;
  v_file_count bigint := 0;
  v_images_bytes bigint := 0;
  v_images_count bigint := 0;
  v_documents_bytes bigint := 0;
  v_documents_count bigint := 0;
  v_pdfs_bytes bigint := 0;
  v_pdfs_count bigint := 0;
  v_spreadsheets_bytes bigint := 0;
  v_spreadsheets_count bigint := 0;
  v_videos_bytes bigint := 0;
  v_videos_count bigint := 0;
  v_other_bytes bigint := 0;
  v_other_count bigint := 0;
  v_tables jsonb := '[]'::jsonb;
  v_categories jsonb := '[]'::jsonb;
  v_db_capacity_bytes bigint := NULL;
  v_file_capacity_bytes bigint := NULL;
  v_plan_name text := NULL;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.role INTO v_role
  FROM public.profiles p
  WHERE p.id = v_uid;

  IF v_role IS NULL OR v_role NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'Forbidden: admin or super_admin role required'
      USING ERRCODE = '42501';
  END IF;

  -- Live PostgreSQL database size
  v_database_bytes := COALESCE(pg_catalog.pg_database_size(pg_catalog.current_database()), 0)::bigint;

  -- Mutually exclusive file-type aggregation across all Supabase Storage objects
  WITH classified AS (
    SELECT
      CASE
        WHEN (o.metadata->>'size') ~ '^[0-9]+$' THEN (o.metadata->>'size')::bigint
        ELSE 0
      END AS byte_size,
      CASE
        WHEN COALESCE(o.metadata->>'mimetype', '') ILIKE '%pdf%' OR o.name ~* '\.pdf$' THEN 'pdfs'
        WHEN COALESCE(o.metadata->>'mimetype', '') ILIKE 'image/%' OR o.name ~* '\.(png|jpe?g|gif|webp|svg|bmp|ico|heic|heif|avif)$' THEN 'images'
        WHEN COALESCE(o.metadata->>'mimetype', '') ~* '(spreadsheet|excel|csv|vnd\.ms-excel|openxmlformats-officedocument\.spreadsheetml)' OR o.name ~* '\.(xlsx?|csv|ods|tsv|numbers)$' THEN 'spreadsheets'
        WHEN COALESCE(o.metadata->>'mimetype', '') ~* '(wordprocessing|msword|opendocument\.text|rtf|markdown|text/plain|application/json|presentation|powerpoint)' OR o.name ~* '\.(docx?|odt|rtf|txt|md|json|xml|pages|pptx?|odp)$' THEN 'documents'
        WHEN COALESCE(o.metadata->>'mimetype', '') ILIKE 'video/%' OR o.name ~* '\.(mp4|webm|mov|avi|mkv|m4v)$' THEN 'videos'
        ELSE 'other'
      END AS category
    FROM storage.objects o
  )
  SELECT
    COALESCE(SUM(byte_size), 0)::bigint,
    COUNT(*)::bigint,
    COALESCE(SUM(byte_size) FILTER (WHERE category = 'images'), 0)::bigint,
    COUNT(*) FILTER (WHERE category = 'images')::bigint,
    COALESCE(SUM(byte_size) FILTER (WHERE category = 'documents'), 0)::bigint,
    COUNT(*) FILTER (WHERE category = 'documents')::bigint,
    COALESCE(SUM(byte_size) FILTER (WHERE category = 'pdfs'), 0)::bigint,
    COUNT(*) FILTER (WHERE category = 'pdfs')::bigint,
    COALESCE(SUM(byte_size) FILTER (WHERE category = 'spreadsheets'), 0)::bigint,
    COUNT(*) FILTER (WHERE category = 'spreadsheets')::bigint,
    COALESCE(SUM(byte_size) FILTER (WHERE category = 'videos'), 0)::bigint,
    COUNT(*) FILTER (WHERE category = 'videos')::bigint,
    COALESCE(SUM(byte_size) FILTER (WHERE category = 'other'), 0)::bigint,
    COUNT(*) FILTER (WHERE category = 'other')::bigint
  INTO
    v_file_bytes,
    v_file_count,
    v_images_bytes,
    v_images_count,
    v_documents_bytes,
    v_documents_count,
    v_pdfs_bytes,
    v_pdfs_count,
    v_spreadsheets_bytes,
    v_spreadsheets_count,
    v_videos_bytes,
    v_videos_count,
    v_other_bytes,
    v_other_count
  FROM classified;

  -- Optional verified plan limits configured by Super Admin
  SELECT q.db_capacity_bytes, q.file_capacity_bytes, q.plan_name
  INTO v_db_capacity_bytes, v_file_capacity_bytes, v_plan_name
  FROM public.storage_quota_config q
  WHERE q.id = '00000000-0000-0000-0000-000000000001'::uuid;

  v_categories := jsonb_build_array(
    jsonb_build_object('key', 'images', 'label', 'Images', 'sizeBytes', v_images_bytes, 'fileCount', v_images_count),
    jsonb_build_object('key', 'documents', 'label', 'Documents', 'sizeBytes', v_documents_bytes, 'fileCount', v_documents_count),
    jsonb_build_object('key', 'pdfs', 'label', 'PDFs', 'sizeBytes', v_pdfs_bytes, 'fileCount', v_pdfs_count),
    jsonb_build_object('key', 'spreadsheets', 'label', 'Spreadsheets', 'sizeBytes', v_spreadsheets_bytes, 'fileCount', v_spreadsheets_count),
    jsonb_build_object('key', 'videos', 'label', 'Videos', 'sizeBytes', v_videos_bytes, 'fileCount', v_videos_count),
    jsonb_build_object('key', 'other', 'label', 'Other Files', 'sizeBytes', v_other_bytes, 'fileCount', v_other_count)
  );

  IF v_role = 'super_admin' THEN
    SELECT COUNT(*)::bigint
    INTO v_public_table_count
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p');

    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'name', t.table_name,
          'totalBytes', t.total_bytes
        )
        ORDER BY t.total_bytes DESC, t.table_name ASC
      ),
      '[]'::jsonb
    )
    INTO v_tables
    FROM (
      SELECT
        c.relname AS table_name,
        pg_catalog.pg_total_relation_size(c.oid)::bigint AS total_bytes
      FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind IN ('r', 'p')
      ORDER BY pg_catalog.pg_total_relation_size(c.oid) DESC
      LIMIT 12
    ) t;

    RETURN jsonb_build_object(
      'scope', 'super_admin',
      'measuredAt', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'databaseBytes', v_database_bytes,
      'tableCount', v_public_table_count,
      'fileBytes', v_file_bytes,
      'fileCount', v_file_count,
      'totalUsedBytes', v_database_bytes + v_file_bytes,
      'dbCapacityBytes', v_db_capacity_bytes,
      'fileCapacityBytes', v_file_capacity_bytes,
      'planName', v_plan_name,
      'categories', v_categories,
      'tables', v_tables
    );
  END IF;

  RETURN jsonb_build_object(
    'scope', 'admin',
    'measuredAt', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'databaseBytes', v_database_bytes,
    'tableCount', NULL,
    'fileBytes', v_file_bytes,
    'fileCount', v_file_count,
    'totalUsedBytes', v_database_bytes + v_file_bytes,
    'dbCapacityBytes', v_db_capacity_bytes,
    'fileCapacityBytes', v_file_capacity_bytes,
    'planName', v_plan_name,
    'categories', v_categories,
    'tables', '[]'::jsonb
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_database_storage_analytics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_database_storage_analytics() TO authenticated;
