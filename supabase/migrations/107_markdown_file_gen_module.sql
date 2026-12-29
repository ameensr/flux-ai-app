-- ============================================================================
-- Migration: 107_markdown_file_gen_module.sql
-- Module: MarkDown File Gen
-- Description: Document-to-Markdown conversion tool with RBAC integration
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Register 'markdown-file-gen' in RBAC modules registry
-- ----------------------------------------------------------------------------
INSERT INTO modules (module_key, module_name, route_path, icon, is_active, sort_order)
VALUES ('markdown-file-gen', 'MarkDown File Gen', '/markdown-file-gen', 'FileDown', true, 27)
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
  v_role RECORD;
BEGIN
  SELECT id INTO v_module_id FROM modules WHERE module_key = 'markdown-file-gen';
  SELECT id INTO v_perm_view FROM permissions WHERE permission_key = 'can_view';
  SELECT id INTO v_perm_create FROM permissions WHERE permission_key = 'can_create';
  SELECT id INTO v_perm_edit FROM permissions WHERE permission_key = 'can_edit';
  SELECT id INTO v_perm_export FROM permissions WHERE permission_key = 'can_export';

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
  END LOOP;
END $$;

-- ============================================================================
-- END OF MIGRATION: 107_markdown_file_gen_module.sql
-- ============================================================================
