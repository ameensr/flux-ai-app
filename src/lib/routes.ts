// src/lib/routes.ts
// Single source of truth for all application route paths.
// Import ROUTES everywhere — never hardcode path strings.

export const ROUTES = {
  // Public
  landing: '/',
  login: '/login',
  signup: '/signup',
  resetPassword: '/reset-password',
  maintenance: '/maintenance',
  qalyAiEngine404: '/qalyaiengine-404',
  qalyAiEngine401: '/qalyaiengine-401',

  // Authenticated — app shell
  dashboard: '/dashboard',
  projectHub: '/project-hub',
  bugRefiner: '/bug-refiner',
  testGenerator: '/test-generator',
  writingAssistant: '/writing-assistant',
  settings: '/settings',

  qaReport: '/qa-report',
  reportPreview: '/report-preview',

  // AI News
  aiNews: '/ai-news',

  // Announcements (Admin-only, no standalone route)
  adminAnnouncements: '/admin/announcements',

  // Lazy Panda Config (super_admin only)
  adminPanda: '/admin/panda',

  // Event & Greetings (super_admin only)
  adminEvents: '/admin/events',

  // Admin only
  admin: '/admin',
  adminUsers: '/admin/users',
  adminAI: '/admin/ai-providers',
  adminPermissions: '/admin/permissions',

  // Enterprise RBAC
  enterprise: '/admin/enterprise',
  enterpriseUsers: '/admin/enterprise/users',
  enterpriseRoles: '/admin/enterprise/roles',
  enterpriseTemplates: '/admin/enterprise/templates',
  enterpriseAudit: '/admin/enterprise/audit',
  enterpriseMaintenance: '/admin/enterprise/maintenance',
  enterpriseAI: '/admin/enterprise/ai',
  enterprisePanda: '/admin/enterprise/panda',
  enterpriseAppConfig: '/admin/enterprise/app-config',
  enterpriseTeams: '/admin/enterprise/teams',

  // Daily Update Report (the centralized Configuration page/route was
  // removed — Support & Exception Log / Release Testing Log now manage
  // their own dropdown options per-column via the Customize Columns drawer)
  dailyReport: '/daily-report',

  // Bug Status Module
  bugStatus: '/bug-status',

  // Support Issue Tracker Module
  supportTracker: '/support-tracker',

  // Release Task Tracker Module
  releaseTracker: '/release-tracker',

  // Ticket Bowl Module
  ticketBowl: '/ticket-bowl',
  storyPot: '/ticket-bowl', // Backward compatibility redirect alias

  // Timesheet Module
  timesheet: '/timesheet',

  // MarkDown File Gen Module
  markdownFileGen: '/markdown-file-gen',

  // QA Weekly Report Config
  qaReportConfig: '/qa-report/configuration', // Project Configurations (name/code/description/status)


  // Project Hub — Centralized Dropdown Configuration
  // Route: /project-hub/:projectId/dropdown-config
  projectDropdownConfig: '/project-hub/:projectId/dropdown-config',
} as const

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES]

/** Map a route path back to the RBAC module key used by usePermissions */
export const ROUTE_MODULE_KEY: Partial<Record<AppRoute, string>> = {
  [ROUTES.dashboard]: 'dashboard',
  [ROUTES.projectHub]: 'project-hub',
  [ROUTES.bugRefiner]: 'bug-refiner',
  [ROUTES.testGenerator]: 'test-generator',
  [ROUTES.writingAssistant]: 'writing-assistant',
  [ROUTES.qaReport]: 'qa-report',
  [ROUTES.qaReportConfig]: 'qa-report',

  [ROUTES.reportPreview]: 'qa-report',
  [ROUTES.settings]: 'settings',
  [ROUTES.adminAnnouncements]: 'admin',
  [ROUTES.admin]: 'admin',
  [ROUTES.adminUsers]: 'admin',
  [ROUTES.adminAI]: 'admin',
  [ROUTES.adminPermissions]: 'admin',
  [ROUTES.enterprise]: 'admin',
  [ROUTES.enterpriseUsers]: 'admin',
  [ROUTES.enterpriseRoles]: 'admin',
  [ROUTES.enterpriseTemplates]: 'admin',
  [ROUTES.enterpriseAudit]: 'admin',
  [ROUTES.enterpriseMaintenance]: 'admin',
  [ROUTES.enterpriseAI]: 'admin',
  [ROUTES.enterprisePanda]: 'admin',
  [ROUTES.enterpriseAppConfig]: 'admin',
  [ROUTES.enterpriseTeams]: 'admin',
  [ROUTES.dailyReport]: 'daily-report',
  [ROUTES.bugStatus]: 'bug-status',
  [ROUTES.supportTracker]: 'support-tracker',
  [ROUTES.releaseTracker]: 'release-tracker',
  [ROUTES.ticketBowl]: 'ticket-bowl',
  [ROUTES.timesheet]: 'timesheet',
  [ROUTES.markdownFileGen]: 'markdown-file-gen',
  // project dropdown config is nested under project-hub
}

/** Resolve RBAC module for a pathname (exact or nested, e.g. `/project-hub/:id`). */
export function resolveModuleKey(pathname: string): string | undefined {
  const exact = ROUTE_MODULE_KEY[pathname as AppRoute]
  if (exact) return exact

  const matches = (Object.entries(ROUTE_MODULE_KEY) as [AppRoute, string][])
    .filter(([route]) => pathname === route || pathname.startsWith(`${route}/`))
    .sort((a, b) => b[0].length - a[0].length)

  return matches[0]?.[1]
}

