import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import {
  PROTO_EMPLOYEES,
  PROTO_SECURITY_DEPOSITS,
  PROTO_TENDERS,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { SDSheetClient } from "@/components/sheets/sd-sheet-client";

export const dynamic = "force-dynamic";

export default async function SecurityDepositsPage() {
  const ctx = await requirePermission(PERMISSIONS.SD_VIEW);

  const [{ data: sds, isPrototype }, { data: tenders }, { data: users }] =
    await Promise.all([
    withPrototypeFallback(
      async () => {
        const rows = await prisma.securityDeposit.findMany({
          include: {
            tender: { select: { tenderCode: true, workName: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        });
        return rows.map((sd) => ({
          id: sd.id,
          sdCode: sd.sdCode,
          tenderId: sd.tenderId,
          tender: sd.tender,
          sdAmount: sd.sdAmount.toString(),
          sdType: sd.sdType,
          bankName: sd.bankName,
          instrumentNumber: sd.instrumentNumber,
          validityDate: sd.validityDate ? sd.validityDate.toISOString() : null,
          status: sd.status,
        }));
      },
      () => PROTO_SECURITY_DEPOSITS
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
    <SDSheetClient
      sds={sds}
      tenders={tenders}
      users={users}
      canManage={ctx.permissions.has(PERMISSIONS.SD_MANAGE)}
      isPrototype={Boolean(ctx.isPrototype || isPrototype)}
    />
  );
}
