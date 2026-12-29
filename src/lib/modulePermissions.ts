// src/lib/modulePermissions.ts
// Centralized module permission definitions
// Each module declares which permissions it actually supports

export type PermissionKey =
  | 'can_view'
  | 'can_create'
  | 'can_edit'
  | 'can_delete'
  | 'can_export'
  | 'can_generate_ai'
  | 'can_use_advanced_ai'
  | 'can_share'
  | 'can_configure'
  | 'can_assign_members'
  | 'can_manage_roles'
  | 'can_manage_users'
  | 'can_manage_permissions'
  | 'can_manage_announcements'
  | 'can_view_audit_logs'
  | 'can_manage_templates'
  | 'can_manage_maintenance'
  | 'can_manage_system'
  // ── QA Daily Update: column customization ──────────────────────────────
  | 'can_manage_columns'
  | 'can_add_columns'
  | 'can_rename_columns'
  | 'can_reorder_columns'
  | 'can_hide_show_columns'
  | 'can_delete_custom_columns'
  | 'can_manage_org_config'
  | 'can_manage_project_config'
  // ── Support Issue Tracker & Release Task Tracker ────────────────────────
  | 'can_view_dashboard'
  | 'can_view_history'
  | 'can_configure_dropdowns'
  | 'can_import'
  | 'can_lock_estimated_hours'
  | 'can_unlock_estimated_hours'
  | 'can_edit_estimated_hours'
  | 'can_edit_time_logs'
  // ── Dashboard Quick Details ─────────────────────────────────────────────
  | 'can_view_quick_details'
  // ── Project Data Archive ────────────────────────────────────────────────
  | 'can_archive_data'
  // ── Project-Wise Dropdown Configuration ────────────────────────────────
  | 'can_manage_dropdown_config'

export interface ModulePermissionDefinition {
  moduleKey: string
  moduleName: string
  supportedPermissions: PermissionKey[]
  description?: string
}

/**
 * Module Permission Registry
 * 
 * Each module declares ONLY the permissions that are actually meaningful.
 * This prevents:
 * - Empty toggles in RBAC UI
 * - Meaningless permissions
 * - Confusion for administrators
 */
export const MODULE_PERMISSIONS: Record<string, ModulePermissionDefinition> = {
  // ── Core Modules ──────────────────────────────────────────────────────────

  'dashboard': {
    moduleKey: 'dashboard',
    moduleName: 'Dashboard',
    supportedPermissions: [
      'can_view',
      'can_view_quick_details', // Role-based Project Pulse & AI insights section
      'can_export', // Export dashboard data/reports
    ],
    description: 'Main dashboard with overview and metrics'
  },

  'bug-refiner': {
    moduleKey: 'bug-refiner',
    moduleName: 'AI Bug Refiner',
    supportedPermissions: [
      'can_view',
      'can_create',
      'can_edit',
      'can_delete',
      'can_export', // Export refined bugs
      'can_generate_ai', // Use AI to refine bugs
      'can_use_advanced_ai', // Use premium AI models
      'can_share', // Share bugs externally
    ],
    description: 'AI-powered bug report refinement tool'
  },

  'test-generator': {
    moduleKey: 'test-generator',
    moduleName: 'Test Case Generator',
    supportedPermissions: [
      'can_view',
      'can_create',
      'can_edit',
      'can_delete',
      'can_export', // Export test cases
      'can_generate_ai', // Generate test cases with AI
      'can_use_advanced_ai', // Use premium AI models
      'can_share', // Share test cases
    ],
    description: 'AI-powered test case generation'
  },

  'writing-assistant': {
    moduleKey: 'writing-assistant',
    moduleName: 'Writing Assistant',
    supportedPermissions: [
      'can_view',
      'can_create',
      'can_edit',
      'can_delete',
      'can_export', // Export documents
      'can_generate_ai', // Generate content with AI
      'can_use_advanced_ai', // Use premium AI models
    ],
    description: 'AI-powered writing and documentation assistant'
  },

  'qa-report': {
    moduleKey: 'qa-report',
    moduleName: 'QA Weekly Report',
    supportedPermissions: [
      'can_view',
      'can_create',
      'can_edit',
      'can_delete',
      'can_export', // Export reports
      'can_generate_ai', // Generate reports with AI
      'can_use_advanced_ai', // Copilot / advanced AI assistants
      'can_configure', // Configure report templates
    ],
    description: 'Weekly QA status reports'
  },

  'daily-report': {
    moduleKey: 'daily-report',
    moduleName: 'Daily Update Report',
    supportedPermissions: [
      'can_view',
      'can_create',
      'can_edit',
      'can_delete',
      'can_export', // Export reports
      'can_configure', // Configure dropdown master lists
      'can_manage_columns', // Open the Customize QA Daily Update Columns interface
      'can_add_columns', // Add new custom columns
      'can_rename_columns', // Rename column display labels
      'can_reorder_columns', // Drag-and-drop reorder columns
      'can_hide_show_columns', // Toggle column visibility
      'can_delete_custom_columns', // Delete custom (non-system) columns
      'can_manage_org_config', // Manage the organization-wide default column configuration
      'can_manage_project_config', // Manage a project-specific column configuration
    ],
    description: 'Daily status update reports'
  },

  // ── Settings ──────────────────────────────────────────────────────────────

  'settings': {
    moduleKey: 'settings',
    moduleName: 'Settings',
    supportedPermissions: [
      'can_view',
      'can_edit', // Edit user settings
    ],
    description: 'User profile and preferences'
  },

  // ── Admin Modules ─────────────────────────────────────────────────────────

  'admin': {
    moduleKey: 'admin',
    moduleName: 'Admin Panel',
    supportedPermissions: [
      'can_view', // Access admin panel
      'can_configure', // Configure system settings
    ],
    description: 'Administrative panel and system configuration'
  },

  'announcements': {
    moduleKey: 'announcements',
    moduleName: 'Announcements',
    supportedPermissions: [
      'can_view',
      'can_create',
      'can_edit',
      'can_delete',
      'can_configure', // Configure announcement settings
    ],
    description: 'System-wide announcements and notifications'
  },

  // ── Enterprise RBAC Modules ───────────────────────────────────────────────

  'user-management': {
    moduleKey: 'user-management',
    moduleName: 'User Management',
    supportedPermissions: [
      'can_view',
      'can_create',
      'can_edit',
      'can_delete',
      'can_export',
    ],
    description: 'Manage user accounts and profiles'
  },

  'team-management': {
    moduleKey: 'team-management',
    moduleName: 'Team Management',
    supportedPermissions: [
      'can_view',
      'can_create',
      'can_edit',
      'can_delete',
      'can_configure', // Assign users to teams
    ],
    description: 'Manage teams and user team assignments'
  },

  'roles-permissions': {
    moduleKey: 'roles-permissions',
    moduleName: 'Roles & Permissions',
    supportedPermissions: [
      'can_view',
      'can_create', // Create roles
      'can_edit', // Edit permissions
      'can_delete', // Delete roles
      'can_configure', // Configure permission templates
    ],
    description: 'Role-based access control configuration'
  },

  // ── Other Modules ─────────────────────────────────────────────────────────

  'history': {
    moduleKey: 'history',
    moduleName: 'History',
    supportedPermissions: [
      'can_view',
      'can_delete', // Clear history
      'can_export', // Export history
    ],
    description: 'User activity history'
  },

  // ── Project Hub ───────────────────────────────────────────────────────────

  'project-hub': {
    moduleKey: 'project-hub',
    moduleName: 'Project Hub',
    supportedPermissions: [
      'can_view',
      'can_create',
      'can_edit',
      'can_delete',
      'can_assign_members',
      'can_manage_roles',
      'can_archive_data',
      'can_manage_dropdown_config',
    ],
    description: 'Project management and team collaboration'
  },

  // ── Admin Hub ─────────────────────────────────────────────────────────────

  'admin-hub': {
    moduleKey: 'admin-hub',
    moduleName: 'Admin Hub',
    supportedPermissions: [
      'can_view',
      'can_manage_users',
      'can_manage_roles',
      'can_manage_permissions',
      'can_manage_announcements',
      'can_view_audit_logs',
      'can_manage_templates',
      'can_manage_maintenance',
      'can_manage_system',
    ],
    description: 'Central administration hub for system management'
  },

  // ── Bug Status Module ─────────────────────────────────────────────────────

  'bug-status': {
    moduleKey: 'bug-status',
    moduleName: "What's the Bug Status?",
    supportedPermissions: [
      'can_view',
      'can_export',
    ],
    description: 'Upload bug tracker exports to analyze status distribution'
  },

  // ── Support Issue Tracker ─────────────────────────────────────────────────

  'support-tracker': {
    moduleKey: 'support-tracker',
    moduleName: 'Support Issue Tracker',
    supportedPermissions: [
      'can_view',
      'can_view_dashboard',
      'can_create',
      'can_edit',
      'can_delete',
      'can_export',
      'can_import',
      'can_view_history',
      'can_configure_dropdowns',
      'can_manage_permissions',
      'can_lock_estimated_hours',
      'can_unlock_estimated_hours',
      'can_edit_estimated_hours',
      'can_edit_time_logs',
    ],
    description: 'Enterprise QA & support issue tracking system with manager dashboard'
  },

  // ── Hybrid Copilot ──────────────────────────────────────────────────────────

  'hybrid-copilot': {
    moduleKey: 'hybrid-copilot',
    moduleName: 'Hybrid Co-Pilot',
    supportedPermissions: [
      'can_view',
    ],
    description: 'Panda AI Copilot — rule-based data assistant with optional AI intelligence'
  },

  // ── Release Task Tracker ───────────────────────────────────────────────────

  'release-tracker': {
    moduleKey: 'release-tracker',
    moduleName: 'Release Task Tracker',
    supportedPermissions: [
      'can_view',
      'can_view_dashboard',
      'can_create',
      'can_edit',
      'can_delete',
      'can_export',
      'can_import',
      'can_view_history',
      'can_configure_dropdowns',
      'can_manage_permissions',
      'can_lock_estimated_hours',
      'can_unlock_estimated_hours',
      'can_edit_estimated_hours',
      'can_edit_time_logs',
    ],
    description: 'Enterprise QA & release task tracking system with manager dashboard and time logs'
  },

  // ── Ticket Bowl Module ───────────────────────────────────────────────────────

  'ticket-bowl': {
    moduleKey: 'ticket-bowl',
    moduleName: 'Ticket Bowl',
    supportedPermissions: [
      'can_view',           // View the Ticket Bowl listing and filters
      'can_view_dashboard', // View Testing Status distribution and stats cards
      'can_export',         // Export tickets to Release or Support Tracker
      'can_import',         // Sync Data from OpenProject API
      'can_view_history',   // View complete verified forwarding transition history
    ],
    description: 'Track QA handoffs, forwarding counts, actor identification, and Testing Status analytics'
  },

  // ── Timesheet Module ────────────────────────────────────────────────────────

  'timesheet': {
    moduleKey: 'timesheet',
    moduleName: 'Timesheet',
    supportedPermissions: [
      'can_view',              // Access the Timesheet module and dashboard
      'can_create',            // Generate new timesheets from source work logs
      'can_edit',              // Edit draft timesheets and Task ID mappings
      'can_delete',            // Delete drafts and saved data
      'can_export',            // Download generated Excel files
      'can_view_history',      // Access Timesheet History tab
      'can_configure',         // Manage Timesheet processing settings
      'can_manage_templates',  // Manage templates and references
    ],
    description: 'Automated timesheet generation from work logs with Task ID mapping and Excel export'
  },

  // ── MarkDown File Gen Module ────────────────────────────────────────────────

  'markdown-file-gen': {
    moduleKey: 'markdown-file-gen',
    moduleName: 'MarkDown File Gen',
    supportedPermissions: [
      'can_view',    // Access the module and view conversion history (markdown.read)
      'can_create',  // Upload documents and initiate conversions (markdown.create)
      'can_edit',    // Edit generated Markdown content (markdown.edit)
      'can_export',  // Download generated Markdown files (markdown.download)
      'can_delete',  // Delete conversion history and generated files (markdown.delete)
    ],
    description: 'Convert PDF, Word, and Excel documents to structured Markdown files'
  },
}

/**
 * Get supported permissions for a module
 */
export function getModulePermissions(moduleKey: string): PermissionKey[] {
  return MODULE_PERMISSIONS[moduleKey]?.supportedPermissions ?? []
}

/**
 * Check if a module supports a specific permission
 */
export function moduleSupportsPermission(moduleKey: string, permissionKey: PermissionKey): boolean {
  const permissions = getModulePermissions(moduleKey)
  return permissions.includes(permissionKey)
}

/**
 * Get all module keys that are registered
 */
export function getAllModuleKeys(): string[] {
  return Object.keys(MODULE_PERMISSIONS)
}

/**
 * Get module definition by key
 */
export function getModuleDefinition(moduleKey: string): ModulePermissionDefinition | undefined {
  return MODULE_PERMISSIONS[moduleKey]
}

/**
 * Permission display labels
 */
export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  can_view: 'View',
  can_create: 'Create',
  can_edit: 'Edit',
  can_delete: 'Delete',
  can_export: 'Export',
  can_generate_ai: 'AI Generate',
  can_use_advanced_ai: 'Advanced AI',
  can_share: 'Share',
  can_configure: 'Configure',
  can_assign_members: 'Assign Members',
  can_manage_roles: 'Manage Roles',
  can_manage_users: 'Manage Users',
  can_manage_permissions: 'Manage Permissions',
  can_manage_announcements: 'Manage Announcements',
  can_view_audit_logs: 'View Audit Logs',
  can_manage_templates: 'Manage Templates',
  can_manage_maintenance: 'Manage Maintenance',
  can_manage_system: 'Manage System',
  can_manage_columns: 'Manage Columns',
  can_add_columns: 'Add Custom Columns',
  can_rename_columns: 'Rename Columns',
  can_reorder_columns: 'Reorder Columns',
  can_hide_show_columns: 'Hide/Show Columns',
  can_delete_custom_columns: 'Delete Custom Columns',
  can_manage_org_config: 'Manage Org-Level Config',
  can_manage_project_config: 'Manage Project-Level Config',
  can_view_dashboard: 'View Support Dashboard',
  can_view_history: 'View History',
  can_configure_dropdowns: 'Configure Dropdowns',
  can_import: 'Sync Data',
  can_lock_estimated_hours: 'Lock Estimated Hours',
  can_unlock_estimated_hours: 'Unlock Estimated Hours',
  can_edit_estimated_hours: 'Edit Estimated Hours',
  can_edit_time_logs: 'Edit / Correct Logged Hours',
  can_view_quick_details: 'Project Pulse',
  can_archive_data: 'Archive Project Data',
  can_manage_dropdown_config: 'Manage Project-Wise Dropdown Configuration',
}

/**
 * Permission descriptions for tooltips
 */
export const PERMISSION_DESCRIPTIONS: Record<PermissionKey, string> = {
  can_view: 'Can view and access the module',
  can_create: 'Can create new items',
  can_edit: 'Can edit existing items',
  can_delete: 'Can delete items',
  can_export: 'Can export data (Jira, Slack, CSV, etc.)',
  can_generate_ai: 'Can run AI features in this module (also requires Centralised AI to be ON)',
  can_use_advanced_ai: 'Can use Copilot and advanced AI assistants (also requires Centralised AI to be ON)',
  can_share: 'Can share items with external stakeholders',
  can_configure: 'Can modify module settings and configurations',
  can_assign_members: 'Can add and remove project members',
  can_manage_roles: 'Can change member roles within projects',
  can_manage_users: 'Can create, edit, and delete user accounts',
  can_manage_permissions: 'Can assign module permissions to roles',
  can_manage_announcements: 'Can create, publish, and delete announcements',
  can_view_audit_logs: 'Can view system audit logs and security events',
  can_manage_templates: 'Can create and edit permission templates',
  can_manage_maintenance: 'Can configure maintenance mode settings',
  can_manage_system: 'Can perform system-level configuration (super admin only)',
  can_manage_columns: 'Can open the Customize QA Daily Update Columns interface',
  can_add_columns: 'Can add new custom columns to the QA Daily Update table',
  can_rename_columns: 'Can rename the display label of existing columns',
  can_reorder_columns: 'Can reorder columns via drag-and-drop',
  can_hide_show_columns: 'Can toggle column visibility in the QA Daily Update table',
  can_delete_custom_columns: 'Can permanently delete custom (non-system) columns',
  can_manage_org_config: 'Can manage the organization-wide default column configuration',
  can_manage_project_config: 'Can manage the column configuration for a specific project',
  can_view_dashboard: 'Can view the Manager Live Dashboard overview and analytics',
  can_view_history: 'Can view complete audit history logs and change trails',
  can_configure_dropdowns: 'Can configure master dropdown lists (testing status, testers)',
  can_import: 'Can sync / import data (e.g. sync from OpenProject, import from Excel/CSV)',
  can_lock_estimated_hours: 'Can lock Estimated Hours for a specific task or issue to prevent modifications',
  can_unlock_estimated_hours: 'Can unlock Estimated Hours for a specific task or issue',
  can_edit_estimated_hours: 'Can modify Estimated Hours when the estimation is unlocked',
  can_edit_time_logs: 'Can correct previously logged time-log entries. Every correction is recorded in audit history with a mandatory reason.',
  can_view_quick_details: 'Can view the role-based Project Pulse health dashboard and AI risk summary on the main dashboard',
  can_archive_data: 'Can export project data to Excel and permanently delete archived records from the active database',
  can_manage_dropdown_config: 'Can view, add, edit, and delete centralized dropdown configuration values for a project (Status, QA Engineers, Priority, Is QA Miss?)',
}
