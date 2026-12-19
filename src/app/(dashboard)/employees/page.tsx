import { requirePermission } from "@/server/permissions/guard";
import {
  computePermissionsForUser,
  PERMISSIONS,
} from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import { PROTO_EMPLOYEES, withPrototypeFallback } from "@/lib/prototype-data";
import { EmployeesClient } from "@/components/admin/employees-client";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const ctx = await requirePermission(PERMISSIONS.USER_MANAGE);

  const { data: rows, isPrototype } = await withPrototypeFallback(
    async () => {
      const users = await prisma.user.findMany({
        include: {
          roles: { include: { role: true } },
          userPermissions: {
            include: { permission: true },
          },
        },
        orderBy: { createdAt: "asc" },
      });
      return users.map((u) => {
        const roleCodes = u.roles.map((r) => r.role.code);
        const overrides = u.userPermissions.map((up) => ({
          code: up.permission.code,
          granted: up.granted,
        }));
        const effective = computePermissionsForUser(roleCodes, overrides);

        return {
          id: u.id,
          name: u.name,
          email: u.email,
          phone: u.phone,
          designation: u.designation,
          isActive: u.isActive,
          roles: roleCodes,
          effectivePermissions: Array.from(effective),
          createdAt: u.createdAt.toISOString(),
        };
      });
    },
    () => PROTO_EMPLOYEES
  );

  return (
    <EmployeesClient
      employees={rows}
      isPrototype={Boolean(ctx.isPrototype || isPrototype)}
    />
  );
}
