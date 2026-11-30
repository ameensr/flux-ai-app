-- ============================================================================
-- Migration: 104_timesheet_module.sql
-- Module: Timesheet Automation & Management
-- Description: Database structure for timesheet generation, templates,
--              references, drafts, and RBAC integration.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Register 'timesheet' in RBAC modules registry
-- ----------------------------------------------------------------------------
INSERT INTO modules (module_key, module_name, route_path, icon, is_active, sort_order)
VALUES ('timesheet', 'Timesheet', '/timesheet', 'Clock', true, 26)
ON CONFLICT (module_key) DO UPDATE SET
  module_name = EXCLUDED.module_name,
  route_path = EXCLUDED.route_path,
  icon = EXCLUDED.icon,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;

-- ----------------------------------------------------------------------------
-- 2. Populate role_module_permissions for 'timesheet'
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_module_id UUID;
  v_perm_view UUID;
  v_perm_export UUID;
  v_perm_configure UUID;
  v_role RECORD;
BEGIN
  SELECT id INTO v_module_id FROM modules WHERE module_key = 'timesheet';
  SELECT id INTO v_perm_view FROM permissions WHERE permission_key = 'can_view';
  SELECT id INTO v_perm_export FROM permissions WHERE permission_key = 'can_export';
  SELECT id INTO v_perm_configure FROM permissions WHERE permission_key = 'can_configure';

  FOR v_role IN SELECT id, role_key FROM roles LOOP
    -- can_view - all roles get access
    IF v_perm_view IS NOT NULL THEN
      INSERT INTO role_module_permissions (role_id, module_id, permission_id, is_enabled)
      VALUES (v_role.id, v_module_id, v_perm_view, true)
      ON CONFLICT (role_id, module_id, permission_id) DO UPDATE SET is_enabled = true;
    END IF;

    -- can_export - all except free
    IF v_perm_export IS NOT NULL THEN
      INSERT INTO role_module_permissions (role_id, module_id, permission_id, is_enabled)
      VALUES (
        v_role.id, 
        v_module_id, 
        v_perm_export, 
        v_role.role_key != 'free'
      )
      ON CONFLICT (role_id, module_id, permission_id) DO UPDATE SET is_enabled = EXCLUDED.is_enabled;
    END IF;

    -- can_configure - admin, super_admin, manager
    IF v_perm_configure IS NOT NULL THEN
      INSERT INTO role_module_permissions (role_id, module_id, permission_id, is_enabled)
      VALUES (
        v_role.id, 
        v_module_id, 
        v_perm_configure, 
        v_role.role_key IN ('admin', 'super_admin', 'manager')
      )
      ON CONFLICT (role_id, module_id, permission_id) DO UPDATE SET is_enabled = EXCLUDED.is_enabled;
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Create table: timesheet_templates
-- Stores uploaded timesheet templates
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS timesheet_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_data BYTEA,
  column_mapping JSONB DEFAULT '{}'::jsonb,
  is_default BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. Create table: timesheet_references
-- Stores approved reference timesheets for consistency
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS timesheet_references (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_data BYTEA,
  month INTEGER NOT NULL CHECK (month >= 0 AND month <= 11),
  year INTEGER NOT NULL,
  is_approved BOOLEAN DEFAULT FALSE,
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 5. Create table: timesheet_drafts
-- Stores user's timesheet drafts and generated timesheets
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS timesheet_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  month INTEGER NOT NULL CHECK (month >= 0 AND month <= 11),
  year INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'approved', 'exported')),
  entries JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_file_name TEXT,
  template_id UUID REFERENCES timesheet_templates(id) ON DELETE SET NULL,
  processing_summary JSONB DEFAULT '{}'::jsonb,
  validation_report JSONB DEFAULT '{}'::jsonb,
  approved_at TIMESTAMPTZ,
  exported_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT uq_timesheet_draft_user_period UNIQUE (user_id, month, year, status)
);

-- ----------------------------------------------------------------------------
-- 6. Create table: timesheet_processing_rules
-- Stores custom processing rules per user
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS timesheet_processing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rule_name TEXT NOT NULL,
  rule_type TEXT NOT NULL CHECK (rule_type IN ('column_mapping', 'activity_merge', 'module_alias', 'task_id_pattern')),
  rule_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN DEFAULT TRUE,
  priority INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT uq_timesheet_rule_user_name UNIQUE (user_id, rule_name)
);

-- ----------------------------------------------------------------------------
-- 7. Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_timesheet_templates_user ON timesheet_templates(user_id);
CREATE INDEX IF NOT EXISTS idx_timesheet_references_user ON timesheet_references(user_id);
CREATE INDEX IF NOT EXISTS idx_timesheet_references_approved ON timesheet_references(user_id, is_approved);
CREATE INDEX IF NOT EXISTS idx_timesheet_drafts_user ON timesheet_drafts(user_id);
CREATE INDEX IF NOT EXISTS idx_timesheet_drafts_user_period ON timesheet_drafts(user_id, year, month);
CREATE INDEX IF NOT EXISTS idx_timesheet_rules_user ON timesheet_processing_rules(user_id);

-- ----------------------------------------------------------------------------
-- 8. Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------
ALTER TABLE timesheet_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE timesheet_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE timesheet_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE timesheet_processing_rules ENABLE ROW LEVEL SECURITY;

-- Users can only access their own data
CREATE POLICY "Users can manage own timesheet templates"
  ON timesheet_templates FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can manage own timesheet references"
  ON timesheet_references FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can manage own timesheet drafts"
  ON timesheet_drafts FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can manage own timesheet rules"
  ON timesheet_processing_rules FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 9. Permissions Grants
-- ----------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON timesheet_templates TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON timesheet_references TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON timesheet_drafts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON timesheet_processing_rules TO authenticated;

-- ============================================================================
-- END OF MIGRATION: 104_timesheet_module.sql
-- ============================================================================
