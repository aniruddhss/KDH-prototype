"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { writeAuditLog } from "@/server/services/audit.service";
import {
  createUserSchema,
  updateUserSchema,
} from "@/server/validators/schemas";
import { NotificationEventType } from "@prisma/client";

export async function createEmployeeAction(input: unknown) {
  try {
    const ctx = await requirePermission(PERMISSIONS.USER_MANAGE);
    const data = createUserSchema.parse(input);
    const email = data.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return { ok: false as const, error: "An employee with this email already exists." };
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const roles = await prisma.role.findMany({
      where: { code: { in: data.roles } },
    });

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: data.name,
          email,
          passwordHash,
          phone: data.phone ?? null,
          designation: data.designation ?? null,
          isActive: data.isActive,
        },
      });

      for (const role of roles) {
        await tx.userRole.create({
          data: { userId: created.id, roleId: role.id },
        });
      }

      await writeAuditLog(
        {
          userId: ctx.userId,
          action: "EMPLOYEE_CREATED",
          entityType: "User",
          entityId: created.id,
          newValues: { name: created.name, email: created.email, roles: data.roles },
        },
        tx
      );

      return created;
    });

    revalidatePath("/employees");
    return { ok: true as const, data: user };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to create employee",
    };
  }
}

export async function updateEmployeeAction(employeeId: string, input: unknown) {
  try {
    const ctx = await requirePermission(PERMISSIONS.USER_MANAGE);
    const data = updateUserSchema.parse(input);

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUniqueOrThrow({
        where: { id: employeeId },
        include: { roles: { include: { role: true } } },
      });

      const passwordHash = data.newPassword
        ? await bcrypt.hash(data.newPassword, 12)
        : undefined;

      const user = await tx.user.update({
        where: { id: employeeId },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.phone !== undefined ? { phone: data.phone } : {}),
          ...(data.designation !== undefined ? { designation: data.designation } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
          ...(passwordHash ? { passwordHash } : {}),
        },
      });

      if (data.roles) {
        await tx.userRole.deleteMany({ where: { userId: employeeId } });
        const roles = await tx.role.findMany({
          where: { code: { in: data.roles } },
        });
        for (const role of roles) {
          await tx.userRole.create({
            data: { userId: employeeId, roleId: role.id },
          });
        }
      }

      await writeAuditLog(
        {
          userId: ctx.userId,
          action: "EMPLOYEE_UPDATED",
          entityType: "User",
          entityId: employeeId,
          previousValues: {
            isActive: existing.isActive,
            roles: existing.roles.map((r) => r.role.code),
          },
          newValues: {
            isActive: user.isActive,
            roles: data.roles,
          },
        },
        tx
      );

      return user;
    });

    revalidatePath("/employees");
    return { ok: true as const, data: updated };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to update employee",
    };
  }
}

export async function updateEmployeeSheetPermissionsAction(
  employeeId: string,
  permissionOverrides: { code: string; granted: boolean }[]
) {
  try {
    const ctx = await requirePermission(PERMISSIONS.USER_MANAGE);

    const allPerms = await prisma.permission.findMany({
      where: { code: { in: permissionOverrides.map((p) => p.code) } },
    });
    const permMap = new Map(allPerms.map((p) => [p.code, p.id]));

    await prisma.$transaction(async (tx) => {
      await tx.userPermission.deleteMany({ where: { userId: employeeId } });

      for (const item of permissionOverrides) {
        const permissionId = permMap.get(item.code);
        if (!permissionId) continue;
        await tx.userPermission.create({
          data: {
            userId: employeeId,
            permissionId,
            granted: item.granted,
          },
        });
      }

      await writeAuditLog(
        {
          userId: ctx.userId,
          action: "EMPLOYEE_SHEET_PERMISSIONS_UPDATED",
          entityType: "User",
          entityId: employeeId,
          newValues: {
            overridesCount: permissionOverrides.length,
            granted: permissionOverrides
              .filter((p) => p.granted)
              .map((p) => p.code),
          },
        },
        tx
      );
    });

    revalidatePath("/employees");
    return { ok: true as const };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error
          ? err.message
          : "Failed to update sheet permissions",
    };
  }
}

export async function createDepartmentAction(name: string, code?: string) {
  try {
    const ctx = await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      return { ok: false as const, error: "Department name is required." };
    }
    const dept = await prisma.department.create({
      data: { name: trimmed, code: code?.trim() || null },
    });
    await writeAuditLog({
      userId: ctx.userId,
      action: "DEPARTMENT_CREATED",
      entityType: "Department",
      entityId: dept.id,
      newValues: { name: dept.name, code: dept.code },
    });
    revalidatePath("/settings");
    revalidatePath("/tenders");
    return { ok: true as const, data: dept };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to create department",
    };
  }
}

export async function updateSystemSettingAction(key: string, value: string) {
  try {
    const ctx = await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
    const setting = await prisma.systemSetting.upsert({
      where: { key },
      update: { value, updatedById: ctx.userId },
      create: { key, value, updatedById: ctx.userId },
    });
    await writeAuditLog({
      userId: ctx.userId,
      action: "SYSTEM_SETTING_UPDATED",
      entityType: "SystemSetting",
      entityId: setting.id,
      newValues: { key, value },
    });
    revalidatePath("/settings");
    return { ok: true as const, data: setting };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to update setting",
    };
  }
}

export async function markNotificationReadAction(notificationId: string) {
  try {
    const ctx = await requireAuth();
    await prisma.notification.updateMany({
      where: { id: notificationId, userId: ctx.userId },
      data: { isRead: true, readAt: new Date() },
    });
    revalidatePath("/dashboard");
    return { ok: true as const };
  } catch {
    return { ok: false as const, error: "Failed to mark notification read" };
  }
}

export async function updateNotificationPreferenceAction(
  eventType: NotificationEventType,
  inAppEnabled: boolean,
  emailEnabled: boolean
) {
  try {
    const ctx = await requireAuth();
    const pref = await prisma.notificationPreference.upsert({
      where: {
        userId_eventType: {
          userId: ctx.userId,
          eventType,
        },
      },
      update: { inAppEnabled, emailEnabled },
      create: {
        userId: ctx.userId,
        eventType,
        inAppEnabled,
        emailEnabled,
      },
    });
    revalidatePath("/settings");
    return { ok: true as const, data: pref };
  } catch {
    return { ok: false as const, error: "Failed to update preference" };
  }
}
