import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import { PROTO_EXECUTIONS, withPrototypeFallback } from "@/lib/prototype-data";
import { ExecutionSheetClient } from "@/components/sheets/execution-sheet-client";

export const dynamic = "force-dynamic";

export default async function ExecutionPage() {
  const ctx = await requirePermission(PERMISSIONS.EXECUTION_VIEW);

  const { data: executions, isPrototype } = await withPrototypeFallback(
    async () => {
      const rows = await prisma.projectExecution.findMany({
        include: {
          tender: { select: { tenderCode: true, workName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return rows.map((ex) => ({
        id: ex.id,
        executionCode: ex.executionCode,
        tenderId: ex.tenderId,
        tender: ex.tender,
        workOrderNumber: ex.workOrderNumber,
        workOrderAmount: ex.workOrderAmount.toString(),
        targetCompletionDate: ex.targetCompletionDate
          ? ex.targetCompletionDate.toISOString()
          : null,
        progressPercentage: ex.progressPercentage,
        status: ex.status,
        billStatus: ex.billStatus,
        paymentStatus: ex.paymentStatus,
        completionConfirmed: ex.completionConfirmed,
      }));
    },
    () => PROTO_EXECUTIONS
  );

  return (
    <ExecutionSheetClient
      executions={executions}
      canManage={ctx.permissions.has(PERMISSIONS.EXECUTION_MANAGE)}
      isPrototype={Boolean(ctx.isPrototype || isPrototype)}
    />
  );
}
