-- ============================================================================
-- Migration: 107_markdown_file_gen_module.sql
-- Module: MarkDown File Gen
-- Description: Document-to-Markdown conversion tool with RBAC integration
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Register 'markdown-file-gen' in RBAC modules registry
-- ----------------------------------------------------------------------------
INSERT INTO modules (module_key, module_name, route_path, icon, is_active, sort_order)
VALUES ('markdown-file-gen', 'MarkDown File Gen', '/markdown-file-gen', 'FileText', true, 27)
ON CONFLICT (module_key) DO UPDATE SET
  module_name = EXCLUDED.module_name,
  route_path = EXCLUDED.route_path,
  icon = EXCLUDED.icon,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;

-- ----------------------------------------------------------------------------
-- 2. Populate role_module_permissions for 'markdown-file-gen'
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_module_id UUID;
  v_perm_view UUID;
  v_perm_create UUID;
  v_perm_edit UUID;
  v_perm_export UUID;
  v_perm_delete UUID;
  v_role RECORD;
BEGIN
  SELECT id INTO v_module_id FROM modules WHERE module_key = 'markdown-file-gen';
  SELECT id INTO v_perm_view FROM permissions WHERE permission_key = 'can_view';
  SELECT id INTO v_perm_create FROM permissions WHERE permission_key = 'can_create';
  SELECT id INTO v_perm_edit FROM permissions WHERE permission_key = 'can_edit';
  SELECT id INTO v_perm_export FROM permissions WHERE permission_key = 'can_export';
  SELECT id INTO v_perm_delete FROM permissions WHERE permission_key = 'can_delete';

  FOR v_role IN SELECT id, role_key FROM roles LOOP
    -- can_view (markdown.read) - all roles
    IF v_perm_view IS NOT NULL THEN
      INSERT INTO role_module_permissions (role_id, module_id, permission_id, is_enabled)
      VALUES (v_role.id, v_module_id, v_perm_view, true)
      ON CONFLICT (role_id, module_id, permission_id) DO UPDATE SET is_enabled = true;
    END IF;

    -- can_create (markdown.create) - all except guest
    IF v_perm_create IS NOT NULL THEN
      INSERT INTO role_module_permissions (role_id, module_id, permission_id, is_enabled)
      VALUES (v_role.id, v_module_id, v_perm_create, v_role.role_key != 'guest')
      ON CONFLICT (role_id, module_id, permission_id) DO UPDATE SET is_enabled = EXCLUDED.is_enabled;
    END IF;

    -- can_edit (markdown.edit) - all except free and guest
    IF v_perm_edit IS NOT NULL THEN
      INSERT INTO role_module_permissions (role_id, module_id, permission_id, is_enabled)
      VALUES (v_role.id, v_module_id, v_perm_edit, v_role.role_key NOT IN ('free', 'guest'))
      ON CONFLICT (role_id, module_id, permission_id) DO UPDATE SET is_enabled = EXCLUDED.is_enabled;
    END IF;

    -- can_export (markdown.download) - all except free and guest
    IF v_perm_export IS NOT NULL THEN
      INSERT INTO role_module_permissions (role_id, module_id, permission_id, is_enabled)
      VALUES (v_role.id, v_module_id, v_perm_export, v_role.role_key NOT IN ('free', 'guest'))
      ON CONFLICT (role_id, module_id, permission_id) DO UPDATE SET is_enabled = EXCLUDED.is_enabled;
    END IF;

    -- can_delete (markdown.delete) - admin, super_admin, manager, pro
    IF v_perm_delete IS NOT NULL THEN
      INSERT INTO role_module_permissions (role_id, module_id, permission_id, is_enabled)
      VALUES (
        v_role.id, 
        v_module_id, 
        v_perm_delete, 
        v_role.role_key IN ('admin', 'super_admin', 'manager', 'pro')
      )
      ON CONFLICT (role_id, module_id, permission_id) DO UPDATE SET is_enabled = EXCLUDED.is_enabled;
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Create table: markdown_conversions
-- Stores conversion history for each user
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS markdown_conversions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  original_filename TEXT NOT NULL,
  file_format TEXT NOT NULL CHECK (file_format IN ('pdf', 'doc', 'docx', 'xls', 'xlsx')),
  file_size_bytes BIGINT NOT NULL,
  markdown_content TEXT NOT NULL,
  markdown_filename TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('processing', 'completed', 'failed')),
  error_message TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_markdown_conversions_user ON markdown_conversions(user_id);
CREATE INDEX IF NOT EXISTS idx_markdown_conversions_user_created ON markdown_conversions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_markdown_conversions_status ON markdown_conversions(user_id, status);

-- ----------------------------------------------------------------------------
-- 5. Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------
ALTER TABLE markdown_conversions ENABLE ROW LEVEL SECURITY;

-- Users can only access their own conversion history
CREATE POLICY "Users can manage own markdown conversions"
  ON markdown_conversions FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 6. Permissions Grants
-- ----------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON markdown_conversions TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. Updated_at trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_markdown_conversions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS markdown_conversions_updated_at ON markdown_conversions;
CREATE TRIGGER markdown_conversions_updated_at
  BEFORE UPDATE ON markdown_conversions
  FOR EACH ROW EXECUTE FUNCTION update_markdown_conversions_updated_at();

-- ============================================================================
-- END OF MIGRATION: 107_markdown_file_gen_module.sql
-- ============================================================================
