import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import {
  PROTO_BILLS,
  PROTO_EXECUTIONS,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { BillsSheetClient } from "@/components/sheets/bills-sheet-client";

export const dynamic = "force-dynamic";

export default async function BillsPage() {
  const ctx = await requirePermission(PERMISSIONS.BILL_VIEW);

  const [{ data: bills, isPrototype }, { data: executions }] = await Promise.all([
    withPrototypeFallback(
      async () => {
        const rows = await prisma.bill.findMany({
          include: {
            tender: { select: { tenderCode: true } },
            payments: { where: { isValid: true } },
          },
          orderBy: { billDate: "desc" },
          take: 100,
        });
        return rows.map((b) => ({
          id: b.id,
          billCode: b.billCode,
          tenderId: b.tenderId,
          tender: b.tender,
          billNumber: b.billNumber,
          billDate: b.billDate.toISOString(),
          billType: b.billType,
          billAmount: b.billAmount.toString(),
          dueDate: b.dueDate ? b.dueDate.toISOString() : null,
          paymentStatus: b.paymentStatus,
          payments: b.payments.map((p) => ({
            id: p.id,
            paymentCode: p.paymentCode,
            paymentDate: p.paymentDate.toISOString(),
            amountReceived: p.amountReceived.toString(),
            paymentMode: p.paymentMode,
            paymentReference: p.paymentReference,
          })),
        }));
      },
      () => PROTO_BILLS
    ),
    withPrototypeFallback(
      async () => {
        const rows = await prisma.projectExecution.findMany({
          include: {
            tender: { select: { tenderCode: true, workName: true } },
          },
          orderBy: { createdAt: "desc" },
        });
        return rows.map((ex) => ({
          id: ex.id,
          executionCode: ex.executionCode,
          tenderId: ex.tenderId,
          tenderCode: ex.tender.tenderCode,
          workName: ex.tender.workName,
        }));
      },
      () =>
        PROTO_EXECUTIONS.map((ex) => ({
          id: ex.id,
          executionCode: ex.executionCode,
          tenderId: ex.tenderId,
          tenderCode: ex.tender.tenderCode,
          workName: ex.tender.workName,
        }))
    ),
  ]);

  return (
    <BillsSheetClient
      bills={bills}
      executions={executions}
      canManageBills={ctx.permissions.has(PERMISSIONS.BILL_MANAGE)}
      canRecordPayments={ctx.permissions.has(PERMISSIONS.PAYMENT_RECORD)}
      isPrototype={Boolean(ctx.isPrototype || isPrototype)}
    />
  );
}
