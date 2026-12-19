import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import {
  PROTO_TENDERS,
  PROTO_WORK_ORDERS,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { WorkOrdersSheetClient } from "@/components/sheets/work-orders-sheet-client";

export const dynamic = "force-dynamic";

export default async function WorkOrdersPage() {
  const ctx = await requirePermission(PERMISSIONS.WORK_ORDER_VIEW);

  const [{ data: workOrders, isPrototype }, { data: tenders }] =
    await Promise.all([
      withPrototypeFallback(
        async () => {
          const rows = await prisma.workOrder.findMany({
            include: {
              tender: { select: { tenderCode: true, workName: true } },
              executions: { select: { id: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          });
          return rows.map((wo) => ({
            id: wo.id,
            woCode: wo.woCode,
            tenderId: wo.tenderId,
            tender: wo.tender,
            workOrderNumber: wo.workOrderNumber,
            workOrderAmount: wo.workOrderAmount
              ? wo.workOrderAmount.toString()
              : null,
            expectedWorkOrderDate: wo.expectedWorkOrderDate
              ? wo.expectedWorkOrderDate.toISOString()
              : null,
            workOrderReceivedDate: wo.workOrderReceivedDate
              ? wo.workOrderReceivedDate.toISOString()
              : null,
            status: wo.status,
            executionsCount: wo.executions.length,
          }));
        },
        () =>
          PROTO_WORK_ORDERS.map((wo) => ({
            ...wo,
            executionsCount: wo.executions.length,
          }))
      ),
      withPrototypeFallback(
        async () => {
          const rows = await prisma.tender.findMany({
            where: { isArchived: false },
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              tenderCode: true,
              workName: true,
              estimatedAmount: true,
            },
          });
          return rows.map((t) => ({
            ...t,
            estimatedAmount: t.estimatedAmount.toString(),
          }));
        },
        () =>
          PROTO_TENDERS.map((t) => ({
            id: t.id,
            tenderCode: t.tenderCode,
            workName: t.workName,
            estimatedAmount: t.estimatedAmount,
          }))
      ),
    ]);

  return (
    <WorkOrdersSheetClient
      workOrders={workOrders}
      tenders={tenders}
      canManage={ctx.permissions.has(PERMISSIONS.WORK_ORDER_MANAGE)}
      canInitiateExecution={ctx.permissions.has(PERMISSIONS.EXECUTION_MANAGE)}
      isPrototype={Boolean(ctx.isPrototype || isPrototype)}
    />
  );
}
