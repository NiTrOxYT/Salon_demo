import {
  ROLE_PERMISSIONS,
  type Permission,
  type SalonRole,
} from "@/config/permissions.config";

export function hasPermission(role: SalonRole, permission: Permission): boolean {
  const permissions = ROLE_PERMISSIONS[role];
  return permissions.includes(permission);
}

export function hasAnyPermission(
  role: SalonRole,
  permissions: readonly Permission[],
): boolean {
  return permissions.some((permission) => hasPermission(role, permission));
}

export function hasAllPermissions(
  role: SalonRole,
  permissions: readonly Permission[],
): boolean {
  return permissions.every((permission) => hasPermission(role, permission));
}

export class AuthorizationError extends Error {
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export function assertPermission(role: SalonRole, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    throw new AuthorizationError();
  }
}
