import { prisma } from "@/lib/prisma";
import {
  BillPaymentStatus,
  EMDReleaseStatus,
  EMDStatus,
  ExecutionStatus,
  SDStatus,
  ThreeAStatus,
  WorkOrderStatus,
} from "@prisma/client";

export interface AssignedTaskItem {
  id: string;
  module: string;
  tenderId: string;
  tenderCode: string;
  workName: string;
  title: string;
  dueDate: string | null;
  status: string;
  isOverdue: boolean;
  href: string;
}

export interface EmployeeWorkloadRow {
  userId: string;
  name: string;
  designation: string | null;
  roles: string[];
  openTasks: number;
  overdueTasks: number;
  actionsLast7Days: number;
  actionsLast30Days: number;
  onTimeRate: number;
  lastActiveAt: string | null;
}

export async function getMyAssignedTasks(
  userId: string
): Promise<AssignedTaskItem[]> {
  const now = new Date();
  const tasks: AssignedTaskItem[] = [];

  const [emds, releases, sds, wos, threeAs, execs, bills] = await Promise.all([
    prisma.eMDRecord.findMany({
      where: {
        responsibleUserId: userId,
        status: {
          in: [
            EMDStatus.PENDING_PREPARATION,
            EMDStatus.PREPARED,
            EMDStatus.SUBMITTED,
          ],
        },
      },
      include: { tender: true },
    }),
    prisma.eMDRelease.findMany({
      where: {
        responsibleUserId: userId,
        status: {
          notIn: [EMDReleaseStatus.RECEIVED, EMDReleaseStatus.CLOSED],
        },
      },
      include: { tender: true },
    }),
    prisma.securityDeposit.findMany({
      where: {
        responsibleUserId: userId,
        status: { in: [SDStatus.PENDING, SDStatus.IN_PREPARATION] },
      },
      include: { tender: true },
    }),
    prisma.workOrder.findMany({
      where: {
        responsibleUserId: userId,
        status: {
          in: [WorkOrderStatus.AWAITED, WorkOrderStatus.FOLLOW_UP_REQUIRED],
        },
      },
      include: { tender: true },
    }),
    prisma.threeAActivity.findMany({
      where: {
        responsibleUserId: userId,
        status: {
          in: [
            ThreeAStatus.PENDING,
            ThreeAStatus.IN_PREPARATION,
            ThreeAStatus.AWAITING_INFORMATION,
          ],
        },
      },
      include: { tender: true },
    }),
    prisma.projectExecution.findMany({
      where: {
        responsibleUserId: userId,
        status: {
          in: [
            ExecutionStatus.NOT_STARTED,
            ExecutionStatus.MOBILISATION,
            ExecutionStatus.IN_PROGRESS,
            ExecutionStatus.ON_HOLD,
          ],
        },
      },
      include: { tender: true },
    }),
    prisma.bill.findMany({
      where: {
        responsibleUserId: userId,
        paymentStatus: {
          in: [
            BillPaymentStatus.UNPAID,
            BillPaymentStatus.PARTIAL,
            BillPaymentStatus.OVERDUE,
          ],
        },
      },
      include: { tender: true },
    }),
  ]);

  for (const e of emds) {
    const due = e.tender.submissionLastDate;
    tasks.push({
      id: e.id,
      module: "02. EMD",
      tenderId: e.tenderId,
      tenderCode: e.tender.tenderCode,
      workName: e.tender.workName,
      title: `${e.emdCode} (${e.emdType})`,
      dueDate: due.toISOString(),
      status: e.status,
      isOverdue: due < now,
      href: `/tenders/${e.tenderId}?tab=emd`,
    });
  }

  for (const r of releases) {
    tasks.push({
      id: r.id,
      module: "05. EMD Release",
      tenderId: r.tenderId,
      tenderCode: r.tender.tenderCode,
      workName: r.tender.workName,
      title: `${r.releaseCode} refund follow-up`,
      dueDate: r.releaseRequestDate ? r.releaseRequestDate.toISOString() : null,
      status: r.status,
      isOverdue: r.status === EMDReleaseStatus.FOLLOW_UP_REQUIRED,
      href: `/tenders/${r.tenderId}?tab=emd-release`,
    });
  }

  for (const s of sds) {
    tasks.push({
      id: s.id,
      module: "06. Security Deposit",
      tenderId: s.tenderId,
      tenderCode: s.tender.tenderCode,
      workName: s.tender.workName,
      title: `${s.sdCode} (${s.sdType})`,
      dueDate: s.validityDate ? s.validityDate.toISOString() : null,
      status: s.status,
      isOverdue: s.status === SDStatus.PENDING,
      href: `/tenders/${s.tenderId}?tab=security-deposit`,
    });
  }

  for (const w of wos) {
    const due = w.expectedWorkOrderDate;
    tasks.push({
      id: w.id,
      module: "07. Work Order",
      tenderId: w.tenderId,
      tenderCode: w.tender.tenderCode,
      workName: w.tender.workName,
      title: `${w.woCode} receipt follow-up`,
      dueDate: due ? due.toISOString() : null,
      status: w.status,
      isOverdue: due !== null && due < now,
      href: `/tenders/${w.tenderId}?tab=work-orders`,
    });
  }

  for (const a of threeAs) {
    const due = a.dueDate;
    tasks.push({
      id: a.id,
      module: "08. 3A Docs",
      tenderId: a.tenderId,
      tenderCode: a.tender.tenderCode,
      workName: a.tender.workName,
      title: a.requiredAction,
      dueDate: due ? due.toISOString() : null,
      status: a.status,
      isOverdue: due !== null && due < now,
      href: `/tenders/${a.tenderId}?tab=three-a`,
    });
  }

  for (const ex of execs) {
    const due = ex.targetCompletionDate;
    tasks.push({
      id: ex.id,
      module: "09. Execution",
      tenderId: ex.tenderId,
      tenderCode: ex.tender.tenderCode,
      workName: ex.tender.workName,
      title: `${ex.executionCode} (${ex.progressPercentage}%)`,
      dueDate: due ? due.toISOString() : null,
      status: ex.status,
      isOverdue: due !== null && due < now,
      href: `/tenders/${ex.tenderId}?tab=execution`,
    });
  }

  for (const b of bills) {
    const due = b.dueDate;
    tasks.push({
      id: b.id,
      module: "Bills & Payments",
      tenderId: b.tenderId,
      tenderCode: b.tender.tenderCode,
      workName: b.tender.workName,
      title: `Bill #${b.billNumber}`,
      dueDate: due ? due.toISOString() : null,
      status: b.paymentStatus,
      isOverdue: due !== null && due < now,
      href: `/tenders/${b.tenderId}?tab=bills`,
    });
  }

  return sortTasksByUrgency(tasks);
}

export function sortTasksByUrgency(tasks: AssignedTaskItem[]): AssignedTaskItem[] {
  return [...tasks].sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (a.dueDate && b.dueDate) {
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    }
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return 0;
  });
}

export async function getEmployeeWorkloadSummary(): Promise<{
  employees: EmployeeWorkloadRow[];
  unassignedCount: number;
}> {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [users, auditRecent, emds, releases, sds, wos, threeAs, execs, bills] =
    await Promise.all([
      prisma.user.findMany({
        where: { isActive: true },
        include: { roles: { include: { role: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.auditLog.findMany({
        where: { userId: { not: null } },
        orderBy: { createdAt: "desc" },
        take: 1000,
        select: { userId: true, createdAt: true },
      }),
      prisma.eMDRecord.findMany({
        where: {
          status: {
            in: [
              EMDStatus.PENDING_PREPARATION,
              EMDStatus.PREPARED,
              EMDStatus.SUBMITTED,
            ],
          },
        },
        include: { tender: { select: { submissionLastDate: true } } },
      }),
      prisma.eMDRelease.findMany({
        where: {
          status: {
            notIn: [EMDReleaseStatus.RECEIVED, EMDReleaseStatus.CLOSED],
          },
        },
        select: { responsibleUserId: true, status: true },
      }),
      prisma.securityDeposit.findMany({
        where: { status: { in: [SDStatus.PENDING, SDStatus.IN_PREPARATION] } },
        select: { responsibleUserId: true, status: true },
      }),
      prisma.workOrder.findMany({
        where: {
          status: {
            in: [WorkOrderStatus.AWAITED, WorkOrderStatus.FOLLOW_UP_REQUIRED],
          },
        },
        select: { responsibleUserId: true, expectedWorkOrderDate: true },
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
        },
        select: { responsibleUserId: true, dueDate: true },
      }),
      prisma.projectExecution.findMany({
        where: {
          status: {
            in: [
              ExecutionStatus.NOT_STARTED,
              ExecutionStatus.MOBILISATION,
              ExecutionStatus.IN_PROGRESS,
              ExecutionStatus.ON_HOLD,
            ],
          },
        },
        select: { responsibleUserId: true, targetCompletionDate: true },
      }),
      prisma.bill.findMany({
        where: {
          paymentStatus: {
            in: [
              BillPaymentStatus.UNPAID,
              BillPaymentStatus.PARTIAL,
              BillPaymentStatus.OVERDUE,
            ],
          },
        },
        select: { responsibleUserId: true, dueDate: true, paymentStatus: true },
      }),
    ]);

  let unassignedCount = 0;
  const openMap = new Map<string, number>();
  const overdueMap = new Map<string, number>();

  const bump = (uid: string | null, overdue: boolean) => {
    if (!uid) {
      unassignedCount++;
      return;
    }
    openMap.set(uid, (openMap.get(uid) ?? 0) + 1);
    if (overdue) {
      overdueMap.set(uid, (overdueMap.get(uid) ?? 0) + 1);
    }
  };

  for (const e of emds) bump(e.responsibleUserId, e.tender.submissionLastDate < now);
  for (const r of releases) bump(r.responsibleUserId, r.status === EMDReleaseStatus.FOLLOW_UP_REQUIRED);
  for (const s of sds) bump(s.responsibleUserId, s.status === SDStatus.PENDING);
  for (const w of wos) bump(w.responsibleUserId, w.expectedWorkOrderDate !== null && w.expectedWorkOrderDate < now);
  for (const a of threeAs) bump(a.responsibleUserId, a.dueDate !== null && a.dueDate < now);
  for (const ex of execs) bump(ex.responsibleUserId, ex.targetCompletionDate !== null && ex.targetCompletionDate < now);
  for (const b of bills)
    bump(
      b.responsibleUserId,
      b.paymentStatus === BillPaymentStatus.OVERDUE ||
        (b.dueDate !== null && b.dueDate < now)
    );

  const count7dMap = new Map<string, number>();
  const count30dMap = new Map<string, number>();
  const lastActiveMap = new Map<string, string>();

  for (const log of auditRecent) {
    if (!log.userId) continue;
    if (!lastActiveMap.has(log.userId)) {
      lastActiveMap.set(log.userId, log.createdAt.toISOString());
    }
    if (log.createdAt >= sevenDaysAgo) {
      count7dMap.set(log.userId, (count7dMap.get(log.userId) ?? 0) + 1);
    }
    if (log.createdAt >= thirtyDaysAgo) {
      count30dMap.set(log.userId, (count30dMap.get(log.userId) ?? 0) + 1);
    }
  }

  const employees: EmployeeWorkloadRow[] = users.map((u) => {
    const open = openMap.get(u.id) ?? 0;
    const overdue = overdueMap.get(u.id) ?? 0;
    const onTimeRate =
      open === 0 ? 100 : Math.max(0, Math.round(((open - overdue) / open) * 100));

    return {
      userId: u.id,
      name: u.name,
      designation: u.designation,
      roles: u.roles.map((r) => r.role.code),
      openTasks: open,
      overdueTasks: overdue,
      actionsLast7Days: count7dMap.get(u.id) ?? 0,
      actionsLast30Days: count30dMap.get(u.id) ?? 0,
      onTimeRate,
      lastActiveAt: lastActiveMap.get(u.id) ?? null,
    };
  });

  return { employees, unassignedCount };
}
