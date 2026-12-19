import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { getComputedEMDPending } from "@/server/services/emd.service";
import { prisma } from "@/lib/prisma";
import {
  PROTO_EMD_PENDING,
  PROTO_EMD_RECORDS,
  PROTO_EMPLOYEES,
  PROTO_TENDERS,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { EMDSheetClient } from "@/components/sheets/emd-sheet-client";

export const dynamic = "force-dynamic";

export default async function EMDPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await requirePermission(PERMISSIONS.EMD_VIEW);
  const sp = await searchParams;
  const activeTab = sp.tab === "records" ? "records" : "pending";

  const [
    { data: pendingItems, isPrototype },
    { data: emdRecords },
    { data: tenders },
    { data: users },
  ] = await Promise.all([
    withPrototypeFallback(
      () => getComputedEMDPending(),
      () => PROTO_EMD_PENDING
    ),
    withPrototypeFallback(
      async () => {
        const rows = await prisma.eMDRecord.findMany({
          include: {
            tender: { select: { tenderCode: true, workName: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        });
        return rows.map((r) => ({
          id: r.id,
          emdCode: r.emdCode,
          tenderId: r.tenderId,
          tender: r.tender,
          emdAmount: r.emdAmount.toString(),
          emdType: r.emdType,
          bankName: r.bankName,
          instrumentNumber: r.instrumentNumber,
          validityDate: r.validityDate ? r.validityDate.toISOString() : null,
          status: r.status,
        }));
      },
      () => PROTO_EMD_RECORDS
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
    <EMDSheetClient
      activeTab={activeTab}
      pendingItems={pendingItems}
      emdRecords={emdRecords}
      tenders={tenders}
      users={users}
      canManage={ctx.permissions.has(PERMISSIONS.EMD_MANAGE)}
      isPrototype={Boolean(ctx.isPrototype || isPrototype)}
    />
  );
}
