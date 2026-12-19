import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import {
  PROTO_EMPLOYEES,
  PROTO_TENDERS,
  PROTO_THREE_A,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { ThreeASheetClient } from "@/components/sheets/three-a-sheet-client";

export const dynamic = "force-dynamic";

export default async function ThreeAPage() {
  const ctx = await requirePermission(PERMISSIONS.THREE_A_VIEW);

  const [{ data: activities, isPrototype }, { data: tenders }, { data: users }] =
    await Promise.all([
      withPrototypeFallback(
        async () => {
          const rows = await prisma.threeAActivity.findMany({
            include: {
              tender: { select: { tenderCode: true, workName: true } },
              responsibleUser: { select: { name: true } },
            },
            orderBy: { dueDate: "asc" },
            take: 100,
          });
          return rows.map((a) => ({
            id: a.id,
            activityCode: a.activityCode,
            tenderId: a.tenderId,
            tender: a.tender,
            requiredAction: a.requiredAction,
            dueDate: a.dueDate ? a.dueDate.toISOString() : null,
            pendingWith: a.pendingWith,
            status: a.status,
            responsibleUser: a.responsibleUser,
          }));
        },
        () => PROTO_THREE_A
      ),
      withPrototypeFallback(
        () =>
          prisma.tender.findMany({
            where: { isArchived: false },
            orderBy: { createdAt: "desc" },
            select: { id: true, tenderCode: true, workName: true },
          }),
        () =>
          PROTO_TENDERS.map((t) => ({
            id: t.id,
            tenderCode: t.tenderCode,
            workName: t.workName,
          }))
      ),
      withPrototypeFallback(
        () =>
          prisma.user.findMany({
            where: { isActive: true },
            orderBy: { name: "asc" },
            select: { id: true, name: true },
          }),
        () => PROTO_EMPLOYEES.map((e) => ({ id: e.id, name: e.name }))
      ),
    ]);

  return (
    <ThreeASheetClient
      activities={activities}
      tenders={tenders}
      users={users}
      canManage={ctx.permissions.has(PERMISSIONS.THREE_A_MANAGE)}
      isPrototype={Boolean(ctx.isPrototype || isPrototype)}
    />
  );
}
