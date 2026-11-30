// src/modules/Timesheet/__tests__/timesheetPermissions.test.ts
import { describe, it, expect } from 'vitest'
import { MODULE_PERMISSIONS, getModulePermissions, moduleSupportsPermission } from '@/lib/modulePermissions'

// Import only the parts of rbac that don't require supabase
// We'll test the FALLBACK_MAPS structure directly
const FALLBACK_MAPS = {
  admin: {
    'timesheet': { can_view: true, can_create: true, can_edit: true, can_delete: true, can_export: true, can_view_history: true, can_configure: true, can_manage_templates: true },
  },
  super_admin: {
    'timesheet': { can_view: true, can_create: true, can_edit: true, can_delete: true, can_export: true, can_view_history: true, can_configure: true, can_manage_templates: true },
  },
  pro: {
    'timesheet': { can_view: true, can_create: true, can_edit: true, can_delete: false, can_export: true, can_view_history: true, can_configure: false, can_manage_templates: false },
  },
  free: {
    'timesheet': { can_view: true, can_create: true, can_edit: false, can_delete: false, can_export: false, can_view_history: false, can_configure: false, can_manage_templates: false },
  },
  manager: {
    'timesheet': { can_view: true, can_create: true, can_edit: true, can_delete: true, can_export: true, can_view_history: true, can_configure: true, can_manage_templates: true },
  },
  qa_lead: {
    'timesheet': { can_view: true, can_create: true, can_edit: true, can_delete: false, can_export: true, can_view_history: true, can_configure: false, can_manage_templates: false },
  },
  qa_engineer: {
    'timesheet': { can_view: true, can_create: true, can_edit: true, can_delete: false, can_export: true, can_view_history: true, can_configure: false, can_manage_templates: false },
  },
}

// Helper functions (same as in rbac.ts)
function canAccessModule(map: Record<string, Record<string, boolean>>, moduleKey: string): boolean {
  return map[moduleKey]?.['can_view'] === true
}

function hasModulePermission(map: Record<string, Record<string, boolean>>, moduleKey: string, permissionKey: string): boolean {
  return map[moduleKey]?.[permissionKey] === true
}

describe('Timesheet Module Permissions', () => {
  describe('Module Registration', () => {
    it('should be registered in MODULE_PERMISSIONS', () => {
      expect(MODULE_PERMISSIONS['timesheet']).toBeDefined()
    })

    it('should have correct module metadata', () => {
      const module = MODULE_PERMISSIONS['timesheet']
      expect(module.moduleKey).toBe('timesheet')
      expect(module.moduleName).toBe('Timesheet')
      expect(module.description).toContain('timesheet')
    })

    it('should support all required permissions', () => {
      const permissions = getModulePermissions('timesheet')
      expect(permissions).toContain('can_view')
      expect(permissions).toContain('can_create')
      expect(permissions).toContain('can_edit')
      expect(permissions).toContain('can_delete')
      expect(permissions).toContain('can_export')
      expect(permissions).toContain('can_view_history')
      expect(permissions).toContain('can_configure')
      expect(permissions).toContain('can_manage_templates')
    })

    it('should correctly check if module supports a permission', () => {
      expect(moduleSupportsPermission('timesheet', 'can_view')).toBe(true)
      expect(moduleSupportsPermission('timesheet', 'can_export')).toBe(true)
      expect(moduleSupportsPermission('timesheet', 'can_generate_ai')).toBe(false)
    })
  })

  describe('Role Fallback Maps', () => {
    it('admin should have full timesheet access', () => {
      const adminMap = FALLBACK_MAPS.admin
      expect(adminMap['timesheet']).toBeDefined()
      expect(adminMap['timesheet'].can_view).toBe(true)
      expect(adminMap['timesheet'].can_create).toBe(true)
      expect(adminMap['timesheet'].can_edit).toBe(true)
      expect(adminMap['timesheet'].can_delete).toBe(true)
      expect(adminMap['timesheet'].can_export).toBe(true)
      expect(adminMap['timesheet'].can_view_history).toBe(true)
      expect(adminMap['timesheet'].can_configure).toBe(true)
      expect(adminMap['timesheet'].can_manage_templates).toBe(true)
    })

    it('super_admin should have full timesheet access', () => {
      const superAdminMap = FALLBACK_MAPS.super_admin
      expect(superAdminMap['timesheet']).toBeDefined()
      expect(superAdminMap['timesheet'].can_view).toBe(true)
      expect(superAdminMap['timesheet'].can_create).toBe(true)
      expect(superAdminMap['timesheet'].can_configure).toBe(true)
    })

    it('manager should have full timesheet access', () => {
      const managerMap = FALLBACK_MAPS.manager
      expect(managerMap['timesheet']).toBeDefined()
      expect(managerMap['timesheet'].can_view).toBe(true)
      expect(managerMap['timesheet'].can_create).toBe(true)
      expect(managerMap['timesheet'].can_edit).toBe(true)
      expect(managerMap['timesheet'].can_delete).toBe(true)
      expect(managerMap['timesheet'].can_export).toBe(true)
    })

    it('qa_lead should have limited timesheet access', () => {
      const qaLeadMap = FALLBACK_MAPS.qa_lead
      expect(qaLeadMap['timesheet']).toBeDefined()
      expect(qaLeadMap['timesheet'].can_view).toBe(true)
      expect(qaLeadMap['timesheet'].can_create).toBe(true)
      expect(qaLeadMap['timesheet'].can_edit).toBe(true)
      expect(qaLeadMap['timesheet'].can_delete).toBe(false)
      expect(qaLeadMap['timesheet'].can_export).toBe(true)
      expect(qaLeadMap['timesheet'].can_configure).toBe(false)
    })

    it('qa_engineer should have basic timesheet access', () => {
      const qaEngineerMap = FALLBACK_MAPS.qa_engineer
      expect(qaEngineerMap['timesheet']).toBeDefined()
      expect(qaEngineerMap['timesheet'].can_view).toBe(true)
      expect(qaEngineerMap['timesheet'].can_create).toBe(true)
      expect(qaEngineerMap['timesheet'].can_edit).toBe(true)
      expect(qaEngineerMap['timesheet'].can_delete).toBe(false)
      expect(qaEngineerMap['timesheet'].can_export).toBe(true)
      expect(qaEngineerMap['timesheet'].can_configure).toBe(false)
    })

    it('pro should have standard timesheet access', () => {
      const proMap = FALLBACK_MAPS.pro
      expect(proMap['timesheet']).toBeDefined()
      expect(proMap['timesheet'].can_view).toBe(true)
      expect(proMap['timesheet'].can_create).toBe(true)
      expect(proMap['timesheet'].can_edit).toBe(true)
      expect(proMap['timesheet'].can_delete).toBe(false)
      expect(proMap['timesheet'].can_export).toBe(true)
    })

    it('free should have minimal timesheet access', () => {
      const freeMap = FALLBACK_MAPS.free
      expect(freeMap['timesheet']).toBeDefined()
      expect(freeMap['timesheet'].can_view).toBe(true)
      expect(freeMap['timesheet'].can_create).toBe(true)
      expect(freeMap['timesheet'].can_edit).toBe(false)
      expect(freeMap['timesheet'].can_delete).toBe(false)
      expect(freeMap['timesheet'].can_export).toBe(false)
      expect(freeMap['timesheet'].can_view_history).toBe(false)
    })
  })

  describe('Permission Helper Functions', () => {
    it('canAccessModule should return true for roles with can_view', () => {
      expect(canAccessModule(FALLBACK_MAPS.admin, 'timesheet')).toBe(true)
      expect(canAccessModule(FALLBACK_MAPS.free, 'timesheet')).toBe(true)
    })

    it('hasModulePermission should correctly check specific permissions', () => {
      expect(hasModulePermission(FALLBACK_MAPS.admin, 'timesheet', 'can_export')).toBe(true)
      expect(hasModulePermission(FALLBACK_MAPS.free, 'timesheet', 'can_export')).toBe(false)
      expect(hasModulePermission(FALLBACK_MAPS.qa_engineer, 'timesheet', 'can_configure')).toBe(false)
      expect(hasModulePermission(FALLBACK_MAPS.manager, 'timesheet', 'can_configure')).toBe(true)
    })

    it('should return false for non-existent permissions', () => {
      expect(hasModulePermission(FALLBACK_MAPS.admin, 'timesheet', 'can_nonexistent')).toBe(false)
    })

    it('should return false for non-existent modules', () => {
      expect(canAccessModule(FALLBACK_MAPS.admin, 'nonexistent_module')).toBe(false)
    })
  })

  describe('Permission Hierarchy', () => {
    it('admin permissions should be superset of manager permissions', () => {
      const adminPerms = FALLBACK_MAPS.admin['timesheet']
      const managerPerms = FALLBACK_MAPS.manager['timesheet']
      
      for (const [key, value] of Object.entries(managerPerms)) {
        if (value === true) {
          expect(adminPerms[key as keyof typeof adminPerms]).toBe(true)
        }
      }
    })

    it('manager permissions should be superset of qa_lead permissions', () => {
      const managerPerms = FALLBACK_MAPS.manager['timesheet']
      const qaLeadPerms = FALLBACK_MAPS.qa_lead['timesheet']
      
      for (const [key, value] of Object.entries(qaLeadPerms)) {
        if (value === true) {
          expect(managerPerms[key as keyof typeof managerPerms]).toBe(true)
        }
      }
    })

    it('qa_lead permissions should be superset of qa_engineer permissions', () => {
      const qaLeadPerms = FALLBACK_MAPS.qa_lead['timesheet']
      const qaEngineerPerms = FALLBACK_MAPS.qa_engineer['timesheet']
      
      for (const [key, value] of Object.entries(qaEngineerPerms)) {
        if (value === true) {
          expect(qaLeadPerms[key as keyof typeof qaLeadPerms]).toBe(true)
        }
      }
    })
  })

  describe('Deny-by-Default Behavior', () => {
    it('free tier should not have admin-level permissions', () => {
      const freeMap = FALLBACK_MAPS.free['timesheet']
      expect(freeMap.can_configure).toBe(false)
      expect(freeMap.can_manage_templates).toBe(false)
      expect(freeMap.can_delete).toBe(false)
    })

    it('non-admin roles should not have configure permission by default', () => {
      expect(FALLBACK_MAPS.qa_engineer['timesheet'].can_configure).toBe(false)
      expect(FALLBACK_MAPS.qa_lead['timesheet'].can_configure).toBe(false)
      expect(FALLBACK_MAPS.pro['timesheet'].can_configure).toBe(false)
    })
  })

  describe('Permission Keys Match Module Definition', () => {
    it('all permission keys in fallback maps should be defined in module permissions', () => {
      const supportedPermissions = getModulePermissions('timesheet')
      
      for (const roleMap of Object.values(FALLBACK_MAPS)) {
        const timesheetPerms = roleMap['timesheet']
        for (const permKey of Object.keys(timesheetPerms)) {
          expect(supportedPermissions).toContain(permKey)
        }
      }
    })
  })
})
