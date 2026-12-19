import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import {
  PROTO_EMD_RELEASES,
  PROTO_EMPLOYEES,
  PROTO_TENDERS,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { EMDReleaseSheetClient } from "@/components/sheets/emd-release-sheet-client";

export const dynamic = "force-dynamic";

export default async function EMDReleasePage() {
  const ctx = await requirePermission(PERMISSIONS.EMD_RELEASE_VIEW);

  const [{ data: releases, isPrototype }, { data: tenders }, { data: users }] =
    await Promise.all([
    withPrototypeFallback(
      async () => {
        const rows = await prisma.eMDRelease.findMany({
          include: {
            tender: { select: { tenderCode: true, workName: true } },
            responsibleUser: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        });
        return rows.map((r) => ({
          id: r.id,
          releaseCode: r.releaseCode,
          tenderId: r.tenderId,
          tender: r.tender,
          emdAmount: r.emdAmount.toString(),
          instrumentDetails: r.instrumentDetails,
          releaseRequestDate: r.releaseRequestDate
            ? r.releaseRequestDate.toISOString()
            : null,
          receivedDate: r.receivedDate ? r.receivedDate.toISOString() : null,
          status: r.status,
          responsibleUser: r.responsibleUser,
        }));
      },
      () => PROTO_EMD_RELEASES
    ),
    withPrototypeFallback(
      async () => {
        const rows = await prisma.tender.findMany({
          where: { isArchived: false },
          orderBy: { createdAt: "desc" },
          select: { id: true, tenderCode: true, workName: true, emdAmount: true },
        });
        return rows.map((t) => ({
          id: t.id,
          tenderCode: t.tenderCode,
          workName: t.workName,
          emdAmount: t.emdAmount.toString(),
        }));
      },
      () =>
        PROTO_TENDERS.map((t) => ({
          id: t.id,
          tenderCode: t.tenderCode,
          workName: t.workName,
          emdAmount: t.emdAmount,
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
    <EMDReleaseSheetClient
      releases={releases}
      tenders={tenders}
      users={users}
      canManage={ctx.permissions.has(PERMISSIONS.EMD_RELEASE_MANAGE)}
      isPrototype={Boolean(ctx.isPrototype || isPrototype)}
    />
  );
}
