// src/hooks/usePermissions.ts
import { useMemo } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { canAccessModule, hasModulePermission } from '@/lib/rbac'

export function usePermissions() {
  const permissionMap = useAppStore((s) => s.permissionMap)
  const role = useAppStore((s) => s.role)
  const permissionsLoaded = useAppStore((s) => s.permissionsLoaded)

  return useMemo(() => {
    const isAdmin = role === 'admin' || role === 'super_admin'

    return {
      permissionsLoaded,
      role,
      canView: (moduleKey: string) => {
        if (isAdmin) return true
        return canAccessModule(permissionMap, moduleKey)
      },
      can: (moduleKey: string, permissionKey: string) => {
        if (isAdmin) return true
        return hasModulePermission(permissionMap, moduleKey, permissionKey)
      },
      canCreate: (moduleKey: string) => {
        if (isAdmin) return true
        return hasModulePermission(permissionMap, moduleKey, 'can_create')
      },
      canEdit: (moduleKey: string) => {
        if (isAdmin) return true
        return hasModulePermission(permissionMap, moduleKey, 'can_edit')
      },
      canDelete: (moduleKey: string) => {
        if (isAdmin) return true
        return hasModulePermission(permissionMap, moduleKey, 'can_delete')
      },
      canExport: (moduleKey: string) => {
        if (isAdmin) return true
        return hasModulePermission(permissionMap, moduleKey, 'can_export')
      },
    }
  }, [permissionMap, role, permissionsLoaded])
}
