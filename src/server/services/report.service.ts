import { prisma } from "@/lib/prisma";
import { getComputedEMDPending } from "@/server/services/emd.service";
import {
  BillPaymentStatus,
  ClosureStatus,
  EMDReleaseStatus,
  ExecutionStatus,
  FinalResultStatus,
  Prisma,
  SDStatus,
  ThreeAStatus,
  WorkOrderStatus,
} from "@prisma/client";

export interface ReportFilters {
  departmentId?: string;
  dateFrom?: Date;
  dateTo?: Date;
}

export async function getManagementReports(filters: ReportFilters = {}) {
  const tenderWhere: Prisma.TenderWhereInput = {
    isArchived: false,
    ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
    ...(filters.dateFrom || filters.dateTo
      ? {
          submissionLastDate: {
            ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
            ...(filters.dateTo ? { lte: filters.dateTo } : {}),
          },
        }
      : {}),
  };

  const now = new Date();

  const [
    tenders,
    emdPending,
    emdReleases,
    securityDeposits,
    workOrders,
    threeAPending,
    executions,
    bills,
    closuresPending,
  ] = await Promise.all([
    prisma.tender.findMany({
      where: tenderWhere,
      include: {
        department: true,
        results: { where: { isCurrent: true }, take: 1 },
      },
      orderBy: { submissionLastDate: "desc" },
    }),
    getComputedEMDPending(),
    prisma.eMDRelease.findMany({
      where: {
        status: { notIn: [EMDReleaseStatus.RECEIVED, EMDReleaseStatus.CLOSED] },
        tender: tenderWhere,
      },
      include: { tender: { include: { department: true } } },
    }),
    prisma.securityDeposit.findMany({
      where: { tender: tenderWhere },
      include: { tender: { include: { department: true } } },
    }),
    prisma.workOrder.findMany({
      where: { tender: tenderWhere },
      include: { tender: { include: { department: true } } },
    }),
    prisma.threeAActivity.findMany({
      where: {
        status: {
          in: [
            ThreeAStatus.PENDING,
            ThreeAStatus.IN_PREPARATION,
            ThreeAStatus.AWAITING_INFORMATION,
          ],
        },
        tender: tenderWhere,
      },
      include: { tender: true },
    }),
    prisma.projectExecution.findMany({
      where: { tender: tenderWhere },
      include: { tender: { include: { department: true } } },
    }),
    prisma.bill.findMany({
      where: { tender: tenderWhere },
      include: {
        tender: true,
        payments: { where: { isValid: true } },
      },
    }),
    prisma.finalClosure.findMany({
      where: { status: { not: ClosureStatus.CLOSED }, tender: tenderWhere },
      include: { tender: true, execution: true },
    }),
  ]);

  const byMonth = new Map<string, number>();
  const byDept = new Map<string, number>();
  let l1Count = 0;
  let nonL1Count = 0;
  let unsuccessfulCount = 0;

  for (const t of tenders) {
    const monthKey = t.submissionLastDate.toISOString().slice(0, 7);
    byMonth.set(monthKey, (byMonth.get(monthKey) ?? 0) + 1);
    byDept.set(t.department.name, (byDept.get(t.department.name) ?? 0) + 1);

    const res = t.results[0];
    if (res?.finalResult === FinalResultStatus.L1) l1Count++;
    else if (
      res?.finalResult === FinalResultStatus.L2 ||
      res?.finalResult === FinalResultStatus.L3
    )
      nonL1Count++;
    else if (res?.finalResult === FinalResultStatus.UNSUCCESSFUL)
      unsuccessfulCount++;
  }

  let totalBilled = 0;
  let totalPaid = 0;
  const overdueBills: typeof bills = [];

  for (const b of bills) {
    const paid = b.payments.reduce((s, p) => s + Number(p.amountReceived), 0);
    totalBilled += Number(b.billAmount);
    totalPaid += paid;
    if (
      b.paymentStatus !== BillPaymentStatus.PAID &&
      b.dueDate &&
      b.dueDate < now
    ) {
      overdueBills.push(b);
    }
  }

  return {
    tenderSummary: {
      total: tenders.length,
      byMonth: Array.from(byMonth.entries()).map(([month, count]) => ({
        month,
        count,
      })),
      byDepartment: Array.from(byDept.entries()).map(([department, count]) => ({
        department,
        count,
      })),
      l1Count,
      nonL1Count: nonL1Count + unsuccessfulCount,
      unsuccessfulCount,
      upcomingCount: tenders.filter((t) => t.submissionLastDate >= now).length,
    },
    financialSummary: {
      emdPendingCount: emdPending.length,
      emdPendingValue: emdPending.reduce((s, e) => s + Number(e.emdAmount), 0),
      emdReleasePendingCount: emdReleases.length,
      emdReleasePendingValue: emdReleases.reduce(
        (s, r) => s + Number(r.emdAmount),
        0
      ),
      activeSDCount: securityDeposits.filter(
        (sd) =>
          sd.status === SDStatus.SUBMITTED || sd.status === SDStatus.ACKNOWLEDGED
      ).length,
      activeSDValue: securityDeposits
        .filter(
          (sd) =>
            sd.status === SDStatus.SUBMITTED ||
            sd.status === SDStatus.ACKNOWLEDGED
        )
        .reduce((s, sd) => s + Number(sd.sdAmount), 0),
      totalWorkOrderValue: workOrders
        .filter((w) => w.status === WorkOrderStatus.RECEIVED || w.status === WorkOrderStatus.CLOSED)
        .reduce((s, w) => s + Number(w.workOrderAmount ?? 0), 0),
      totalBilled,
      totalReceived: totalPaid,
      outstandingPayments: Math.max(0, totalBilled - totalPaid),
      overdueBillsCount: overdueBills.length,
    },
    projectSummary: {
      ongoingCount: executions.filter(
        (e) =>
          e.status === ExecutionStatus.NOT_STARTED ||
          e.status === ExecutionStatus.MOBILISATION ||
          e.status === ExecutionStatus.IN_PROGRESS ||
          e.status === ExecutionStatus.ON_HOLD
      ).length,
      delayedCount: executions.filter(
        (e) =>
          e.status !== ExecutionStatus.COMPLETED &&
          e.status !== ExecutionStatus.CLOSED &&
          e.targetCompletionDate &&
          e.targetCompletionDate < now
      ).length,
      completedCount: executions.filter(
        (e) =>
          e.status === ExecutionStatus.COMPLETED ||
          e.status === ExecutionStatus.CLOSED
      ).length,
      threeAPendingCount: threeAPending.length,
      closurePendingCount: closuresPending.length,
    },
  };
}
