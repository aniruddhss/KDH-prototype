import { requireAuth } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import {
  PROTO_DEPARTMENTS,
  PROTO_NOTIFICATION_PREFERENCES,
  PROTO_SYSTEM_SETTINGS,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { SettingsClient } from "@/components/admin/settings-client";
import { NotificationEventType } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await requireAuth();
  const canManageSettings = ctx.permissions.has(PERMISSIONS.SETTINGS_MANAGE);
  const canImport = ctx.permissions.has(PERMISSIONS.IMPORT_MANAGE);

  const [{ data: departments }, { data: settings }, { data: allEventTypes }] =
    await Promise.all([
      withPrototypeFallback(
        () => prisma.department.findMany({ orderBy: { name: "asc" } }),
        () => PROTO_DEPARTMENTS
      ),
      withPrototypeFallback(
        () =>
          canManageSettings
            ? prisma.systemSetting.findMany({ orderBy: { key: "asc" } })
            : Promise.resolve([]),
        () => (canManageSettings ? PROTO_SYSTEM_SETTINGS : [])
      ),
      withPrototypeFallback(
        async () => {
          const preferences = await prisma.notificationPreference.findMany({
            where: { userId: ctx.userId },
          });
          const prefMap = new Map(preferences.map((p) => [p.eventType, p]));
          return Object.values(NotificationEventType).map((et) => {
            const existing = prefMap.get(et);
            return {
              eventType: et,
              inAppEnabled: existing ? existing.inAppEnabled : true,
              emailEnabled: existing ? existing.emailEnabled : true,
            };
          });
        },
        () => PROTO_NOTIFICATION_PREFERENCES
      ),
    ]);

  return (
    <SettingsClient
      departments={departments.map((d) => ({
        id: d.id,
        name: d.name,
        code: d.code,
        isActive: d.isActive,
      }))}
      settings={settings.map((s) => ({
        id: s.id,
        key: s.key,
        value: s.value,
        description: s.description,
      }))}
      notificationPreferences={allEventTypes}
      canManageSettings={canManageSettings}
      canImport={canImport}
    />
  );
}
