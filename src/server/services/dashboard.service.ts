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
  TenderStatus,
  ThreeAStatus,
  WorkOrderStatus,
} from "@prisma/client";

export interface DashboardFilters {
  departmentId?: string;
  dateFrom?: Date;
  dateTo?: Date;
}

export async function getDashboardData(filters: DashboardFilters = {}) {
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
  const next7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    totalTenders,
    upcomingDeadlinesCount,
    tendersByStatus,
    tendersByDept,
    recentTenders,
    upcomingDeadlinesList,
    l1Count,
    nonL1Count,
    emdPendingList,
    emdReleasesPending,
    sdsPending,
    sdsActiveSum,
    workOrdersPending,
    totalWorkOrderValue,
    threeAPending,
    ongoingWorks,
    completedWorks,
    delayedProjects,
    awaitingClosure,
    allBills,
    allValidPayments,
    resultsAwaitedCount,
  ] = await Promise.all([
    prisma.tender.count({ where: tenderWhere }),
    prisma.tender.count({
      where: {
        ...tenderWhere,
        status: { in: [TenderStatus.DRAFT, TenderStatus.ACTIVE] },
        submissionLastDate: { gte: now, lte: next7Days },
      },
    }),
    prisma.tender.groupBy({
      by: ["status"],
      where: tenderWhere,
      _count: { _all: true },
    }),
    prisma.tender.groupBy({
      by: ["departmentId"],
      where: tenderWhere,
      _count: { _all: true },
    }),
    prisma.tender.findMany({
      where: tenderWhere,
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { department: true },
    }),
    prisma.tender.findMany({
      where: {
        ...tenderWhere,
        status: { in: [TenderStatus.DRAFT, TenderStatus.ACTIVE] },
        submissionLastDate: { gte: now },
      },
      orderBy: { submissionLastDate: "asc" },
      take: 6,
      include: { department: true },
    }),
    prisma.tenderResult.count({
      where: {
        isCurrent: true,
        finalResult: FinalResultStatus.L1,
        tender: tenderWhere,
      },
    }),
    prisma.tenderResult.count({
      where: {
        isCurrent: true,
        finalResult: {
          in: [
            FinalResultStatus.L2,
            FinalResultStatus.L3,
            FinalResultStatus.UNSUCCESSFUL,
          ],
        },
        tender: tenderWhere,
      },
    }),
    getComputedEMDPending(),
    prisma.eMDRelease.findMany({
      where: {
        status: {
          notIn: [EMDReleaseStatus.RECEIVED, EMDReleaseStatus.CLOSED],
        },
        tender: tenderWhere,
      },
      select: { emdAmount: true },
    }),
    prisma.securityDeposit.count({
      where: {
        status: { in: [SDStatus.PENDING, SDStatus.IN_PREPARATION] },
        tender: tenderWhere,
      },
    }),
    prisma.securityDeposit.aggregate({
      where: {
        status: {
          in: [SDStatus.SUBMITTED, SDStatus.ACKNOWLEDGED],
        },
        tender: tenderWhere,
      },
      _sum: { sdAmount: true },
    }),
    prisma.workOrder.count({
      where: {
        status: {
          in: [WorkOrderStatus.AWAITED, WorkOrderStatus.FOLLOW_UP_REQUIRED],
        },
        tender: tenderWhere,
      },
    }),
    prisma.workOrder.aggregate({
      where: {
        status: { in: [WorkOrderStatus.RECEIVED, WorkOrderStatus.CLOSED] },
        tender: tenderWhere,
      },
      _sum: { workOrderAmount: true },
    }),
    prisma.threeAActivity.count({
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
    }),
    prisma.projectExecution.count({
      where: {
        status: {
          in: [
            ExecutionStatus.NOT_STARTED,
            ExecutionStatus.MOBILISATION,
            ExecutionStatus.IN_PROGRESS,
            ExecutionStatus.ON_HOLD,
          ],
        },
        tender: tenderWhere,
      },
    }),
    prisma.projectExecution.count({
      where: {
        status: { in: [ExecutionStatus.COMPLETED, ExecutionStatus.CLOSED] },
        tender: tenderWhere,
      },
    }),
    prisma.projectExecution.count({
      where: {
        status: {
          in: [
            ExecutionStatus.NOT_STARTED,
            ExecutionStatus.MOBILISATION,
            ExecutionStatus.IN_PROGRESS,
          ],
        },
        targetCompletionDate: { lt: now },
        tender: tenderWhere,
      },
    }),
    prisma.finalClosure.count({
      where: {
        status: { not: ClosureStatus.CLOSED },
        tender: tenderWhere,
      },
    }),
    prisma.bill.findMany({
      where: { tender: tenderWhere },
      select: {
        billAmount: true,
        paymentStatus: true,
        dueDate: true,
      },
    }),
    prisma.payment.aggregate({
      where: { isValid: true, tender: tenderWhere },
      _sum: { amountReceived: true },
    }),
    prisma.tender.count({
      where: {
        ...tenderWhere,
        status: { in: [TenderStatus.SUBMITTED, TenderStatus.UNDER_EVALUATION] },
      },
    }),
  ]);

  const departments = await prisma.department.findMany({
    select: { id: true, name: true },
  });
  const deptNameMap = new Map(departments.map((d) => [d.id, d.name]));

  const filteredEmdPending = filters.departmentId
    ? emdPendingList.filter(
        (item) => item.departmentName === deptNameMap.get(filters.departmentId!)
      )
    : emdPendingList;

  const emdPendingValue = filteredEmdPending.reduce(
    (sum, item) => sum + Number(item.emdAmount),
    0
  );

  const emdReleaseValue = emdReleasesPending.reduce(
    (sum, r) => sum + Number(r.emdAmount),
    0
  );

  const totalBilled = allBills.reduce((s, b) => s + Number(b.billAmount), 0);
  const totalReceived = Number(allValidPayments._sum.amountReceived ?? 0);
  const outstandingPayments = Math.max(0, totalBilled - totalReceived);
  const billsPendingCount = allBills.filter(
    (b) => b.paymentStatus !== BillPaymentStatus.PAID
  ).length;
  const overdueBillsCount = allBills.filter(
    (b) =>
      b.paymentStatus !== BillPaymentStatus.PAID &&
      b.dueDate !== null &&
      b.dueDate < now
  ).length;

  return {
    generatedAt: new Date().toISOString(),
    kpis: {
      totalTenders,
      upcomingDeadlines: upcomingDeadlinesCount,
      emdPending: filteredEmdPending.length,
      emdPendingValue,
      l1Tenders: l1Count,
      nonL1Tenders: nonL1Count,
      emdReleasePending: emdReleasesPending.length,
      emdReleaseValue,
      sdPending: sdsPending,
      sdActiveValue: Number(sdsActiveSum._sum.sdAmount ?? 0),
      workOrdersPending,
      totalWorkOrderValue: Number(totalWorkOrderValue._sum.workOrderAmount ?? 0),
      threeAPending,
      ongoingWorks,
      completedWorks,
      delayedProjects,
      awaitingClosure,
      billsPending: billsPendingCount,
      overdueBills: overdueBillsCount,
      totalBilled,
      totalReceived,
      outstandingPayments,
      resultsAwaited: resultsAwaitedCount,
    },
    tenderDistributionByStatus: tendersByStatus.map((g) => ({
      status: g.status,
      count: g._count._all,
    })),
    tenderDistributionByDepartment: tendersByDept.map((g) => ({
      departmentId: g.departmentId,
      departmentName: deptNameMap.get(g.departmentId) ?? "Unknown",
      count: g._count._all,
    })),
    recentTenders,
    upcomingDeadlinesList,
  };
}
