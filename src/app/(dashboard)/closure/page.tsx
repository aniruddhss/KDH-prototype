import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import { PROTO_CLOSURES, withPrototypeFallback } from "@/lib/prototype-data";
import { ClosureClient } from "@/components/closure/closure-client";

export const dynamic = "force-dynamic";

export default async function ClosurePage() {
  const ctx = await requirePermission(PERMISSIONS.CLOSURE_VIEW);

  const { data: rows, isPrototype } = await withPrototypeFallback(
    async () => {
      const closures = await prisma.finalClosure.findMany({
        include: {
          tender: { include: { department: true } },
          execution: {
            include: {
              bills: {
                include: { payments: { where: { isValid: true } } },
              },
            },
          },
          closedBy: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      return closures.map((c) => {
        let billed = 0;
        let paid = 0;
        for (const b of c.execution.bills) {
          billed += Number(b.billAmount);
          paid += b.payments.reduce((s, p) => s + Number(p.amountReceived), 0);
        }
        return {
          id: c.id,
          closureCode: c.closureCode,
          tenderId: c.tenderId,
          tenderCode: c.tender.tenderCode,
          workName: c.tender.workName,
          executionId: c.executionId,
          executionCode: c.execution.executionCode,
          executionStatus: c.execution.status,
          progressPercentage: c.execution.progressPercentage,
          completionCertStatus: c.completionCertStatus,
          finalBillStatus: c.finalBillStatus,
          sdReleaseStatus: c.sdReleaseStatus,
          documentCompletionStatus: c.documentCompletionStatus,
          outstandingPayment: Math.max(0, billed - paid),
          status: c.status,
          closureDate: c.closureDate ? c.closureDate.toISOString() : null,
          closedByName: c.closedBy?.name ?? null,
        };
      });
    },
    () => PROTO_CLOSURES
  );

  return (
    <ClosureClient
      closures={rows}
      canPrepare={ctx.permissions.has(PERMISSIONS.CLOSURE_PREPARE)}
      canApprove={ctx.permissions.has(PERMISSIONS.CLOSURE_APPROVE)}
      isPrototype={Boolean(ctx.isPrototype || isPrototype)}
    />
  );
}
