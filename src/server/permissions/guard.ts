import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  isPrototypeModeEnabled,
  PROTO_AUTH_CONTEXT,
  PROTO_EMPLOYEES,
} from "@/lib/prototype-data";
import {
  computePermissionsForRoles,
  computePermissionsForUser,
  type PermissionCode,
} from "@/server/permissions/rbac";
import type { RoleCode } from "@prisma/client";

export interface AuthenticatedContext {
  userId: string;
  name: string;
  email: string;
  roles: RoleCode[];
  permissions: Set<PermissionCode>;
  isPrototype?: boolean;
}

export class AuthorizationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 403) {
    super(message);
    this.name = "AuthorizationError";
    this.statusCode = statusCode;
  }
}

/**
 * Verifies the session, re-fetches active status & roles from PostgreSQL
 * (never trusting client-submitted role claims), and checks the required permission.
 * Falls back to PROTO_AUTH_CONTEXT when PROTOTYPE_MODE is enabled and DB/session is unavailable.
 */
async function getPrototypeContext(): Promise<AuthenticatedContext> {
  try {
    const cookieStore = await cookies();
    const roleCookie = cookieStore.get("kdh_proto_role")?.value as
      | RoleCode
      | undefined;
    if (roleCookie) {
      const emp = PROTO_EMPLOYEES.find((e) => e.roles.includes(roleCookie));
      if (emp) {
        const roles = emp.roles as RoleCode[];
        return {
          userId: emp.id,
          name: `${emp.name} (Prototype)`,
          email: emp.email,
          roles,
          permissions: computePermissionsForRoles(roles),
          isPrototype: true,
        };
      }
    }
  } catch {
    // cookies() may not be available outside request context
  }
  return PROTO_AUTH_CONTEXT;
}

export async function requireAuth(): Promise<AuthenticatedContext> {
  if (
    process.env.PROTOTYPE_MODE === "true" ||
    (!process.env.DATABASE_URL && isPrototypeModeEnabled())
  ) {
    return getPrototypeContext();
  }

  try {
    const session = await auth();
    if (!session?.user?.id) {
      if (isPrototypeModeEnabled()) {
        return PROTO_AUTH_CONTEXT;
      }
      throw new AuthorizationError("Authentication required", 401);
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        roles: {
          select: {
            role: {
              select: { code: true },
            },
          },
        },
        userPermissions: {
          select: {
            granted: true,
            permission: {
              select: { code: true },
            },
          },
        },
      },
    });

    if (!dbUser || !dbUser.isActive) {
      throw new AuthorizationError("Account is inactive or unavailable", 401);
    }

    const roles = dbUser.roles.map((r) => r.role.code);
    const overrides = dbUser.userPermissions.map((up) => ({
      code: up.permission.code,
      granted: up.granted,
    }));
    const permissions = computePermissionsForUser(roles, overrides);

    return {
      userId: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      roles,
      permissions,
      isPrototype: false,
    };
  } catch (err) {
    if (err instanceof AuthorizationError) {
      throw err;
    }
    if (isPrototypeModeEnabled()) {
      return PROTO_AUTH_CONTEXT;
    }
    throw err;
  }
}

export async function requirePermission(
  permission: PermissionCode
): Promise<AuthenticatedContext> {
  const ctx = await requireAuth();
  if (!ctx.permissions.has(permission)) {
    throw new AuthorizationError(`Missing required permission: ${permission}`, 403);
  }
  return ctx;
}

export async function requireAnyPermission(
  permissions: PermissionCode[]
): Promise<AuthenticatedContext> {
  const ctx = await requireAuth();
  const allowed = permissions.some((p) => ctx.permissions.has(p));
  if (!allowed) {
    throw new AuthorizationError("Insufficient permissions for this operation", 403);
  }
  return ctx;
}
