import Link from "next/link";
import { RefreshCw, CheckSquare } from "lucide-react";
import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { getDashboardData } from "@/server/services/dashboard.service";
import {
  getEmployeeWorkloadSummary,
  getMyAssignedTasks,
} from "@/server/services/accountability.service";
import { prisma } from "@/lib/prisma";
import {
  getProtoMyTasks,
  PROTO_DASHBOARD_DATA,
  PROTO_DEPARTMENTS,
  PROTO_EMPLOYEE_WORKLOAD,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { formatDate, formatDateTime, formatINR } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { AdminPerformanceOverview } from "@/components/dashboard/admin-performance-overview";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    departmentId?: string;
    dateFrom?: string;
    dateTo?: string;
  }>;
}) {
  const ctx = await requirePermission(PERMISSIONS.DASHBOARD_VIEW);
  const sp = await searchParams;
  const isAdminOrMgmt =
    ctx.roles.includes("ADMIN") ||
    ctx.roles.includes("HEAD") ||
    ctx.roles.includes("MANAGEMENT");

  const [
    { data },
    { data: departments },
    { data: myTasks },
    { data: workload },
  ] = await Promise.all([
    withPrototypeFallback(
      () =>
        getDashboardData({
          departmentId: sp.departmentId || undefined,
          dateFrom: sp.dateFrom ? new Date(sp.dateFrom) : undefined,
          dateTo: sp.dateTo ? new Date(sp.dateTo) : undefined,
        }),
      () => PROTO_DASHBOARD_DATA
    ),
    withPrototypeFallback(
      () =>
        prisma.department.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
        }),
      () => PROTO_DEPARTMENTS
    ),
    !isAdminOrMgmt
      ? withPrototypeFallback(
          () => getMyAssignedTasks(ctx.userId),
          () => getProtoMyTasks(ctx.userId)
        )
      : Promise.resolve({ data: [], isPrototype: false }),
    isAdminOrMgmt
      ? withPrototypeFallback(
          () => getEmployeeWorkloadSummary(),
          () => PROTO_EMPLOYEE_WORKLOAD
        )
      : Promise.resolve({ data: null, isPrototype: false }),
  ]);

  const { kpis } = data;

  const kpiCards = [
    {
      label: "Total Tenders",
      value: String(kpis.totalTenders),
      sub: `${kpis.upcomingDeadlines} deadlines (7d)`,
      href: "/tenders",
    },
    {
      label: "EMD Pending",
      value: String(kpis.emdPending),
      sub: formatINR(kpis.emdPendingValue),
      href: "/emd?tab=pending",
    },
    {
      label: "L1 / Non-L1",
      value: `${kpis.l1Tenders} / ${kpis.nonL1Tenders}`,
      sub: `${kpis.emdReleasePending} EMD release pending`,
      href: "/results",
    },
    {
      label: "Work Orders Pending",
      value: String(kpis.workOrdersPending),
      sub: `${kpis.threeAPending} 3A pending`,
      href: "/work-orders",
    },
    {
      label: "Ongoing Works",
      value: String(kpis.ongoingWorks),
      sub: `${kpis.completedWorks} completed · ${kpis.awaitingClosure} closure`,
      href: "/execution",
    },
    {
      label: "Outstanding Payments",
      value: formatINR(kpis.outstandingPayments),
      sub: `${kpis.billsPending} bills pending (${kpis.overdueBills} overdue)`,
      href: "/bills",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Filter & Refresh Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-4 lg:flex-row lg:items-end lg:justify-between">
        <form className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-end" method="GET">
          <div className="w-full sm:w-auto">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              Department
            </label>
            <select
              name="departmentId"
              defaultValue={sp.departmentId ?? ""}
              className="mt-1 h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 transition-colors hover:border-zinc-300 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 sm:w-auto"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              From Date
            </label>
            <input
              type="date"
              name="dateFrom"
              defaultValue={sp.dateFrom ?? ""}
              className="mt-1 h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 transition-colors hover:border-zinc-300 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 sm:w-auto"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              To Date
            </label>
            <input
              type="date"
              name="dateTo"
              defaultValue={sp.dateTo ?? ""}
              className="mt-1 h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 transition-colors hover:border-zinc-300 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 sm:w-auto"
            />
          </div>
          </div>
          <div className="flex items-center gap-2">
          <Button type="submit" size="sm" className="flex-1 sm:flex-none">
            Apply Filters
          </Button>
          {(sp.departmentId || sp.dateFrom || sp.dateTo) && (
            <Link href="/dashboard">
              <Button type="button" variant="outline" size="sm">
                Reset
              </Button>
            </Link>
          )}
          </div>
        </form>

        <div className="flex items-center justify-between gap-3 border-t border-zinc-100 pt-2.5 text-xs text-zinc-500 lg:border-t-0 lg:pt-0">
          <span className="truncate">Updated: {formatDateTime(data.generatedAt)}</span>
          <Link href="/dashboard" className="shrink-0">
            <Button type="button" variant="outline" size="sm">
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </Link>
        </div>
      </div>

      {/* Operational Employees Only: My Pending & Overdue Tasks */}
      {!isAdminOrMgmt && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-[#0F2544]" />
              <CardTitle>
                My Pending &amp; Overdue Actions ({myTasks.length})
              </CardTitle>
            </div>
            <span className="text-[11px] text-slate-500">
              Assigned to {ctx.name}
            </span>
          </CardHeader>
          <CardContent className="p-0">
            {myTasks.length === 0 ? (
              <div className="px-5 py-6 text-center text-xs text-slate-400">
                No pending items assigned to you right now.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {myTasks.slice(0, 8).map((task) => (
                  <Link
                    key={task.id}
                    href={task.href}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-xs hover:bg-slate-50"
                  >
                    <div className="min-w-0 flex-1 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          {task.module}
                        </span>
                        <span className="font-semibold text-[#0F2544]">
                          {task.tenderCode}
                        </span>
                        <span className="font-medium text-slate-800 truncate">
                          {task.title}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-500">
                        {task.workName}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {task.dueDate && (
                        <span
                          className={
                            task.isOverdue
                              ? "font-semibold text-red-700"
                              : "text-slate-500"
                          }
                        >
                          Due: {formatDate(task.dueDate)}
                        </span>
                      )}
                      <StatusBadge
                        status={task.isOverdue ? "OVERDUE" : task.status}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Admin / Head / Management: Employee Performance & Accountability */}
      {isAdminOrMgmt && workload && (
        <AdminPerformanceOverview
          employees={workload.employees}
          unassignedCount={workload.unassignedCount}
          canManageUsers={ctx.permissions.has(PERMISSIONS.USER_MANAGE)}
        />
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpiCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="group rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-150 ease-out hover:-translate-y-0.5 hover:border-zinc-900 hover:shadow-md active:translate-y-0"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 transition-colors group-hover:text-zinc-950">
              {card.label}
            </div>
            <div className="mt-1.5 text-lg font-bold tracking-tight text-zinc-950">
              {card.value}
            </div>
            <div className="mt-1 truncate text-[11px] text-zinc-500">
              {card.sub}
            </div>
          </Link>
        ))}
      </div>

      {/* Recent Tenders & Upcoming Deadlines */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Tenders</CardTitle>
            <Link href="/tenders" className="text-xs font-medium text-zinc-900 underline-offset-4 hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-zinc-100 p-0">
            {data.recentTenders.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-400">
                No tenders recorded yet.
              </div>
            ) : (
              data.recentTenders.map((t) => (
                <Link
                  key={t.id}
                  href={`/tenders/${t.id}`}
                  className="flex items-center justify-between px-5 py-3 transition-colors duration-150 hover:bg-zinc-50"
                >
                  <div className="min-w-0 pr-3">
                    <div className="text-xs font-semibold text-zinc-950">
                      {t.tenderCode}
                    </div>
                    <div className="truncate text-xs text-zinc-700">
                      {t.workName}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {t.department.name}
                    </div>
                  </div>
                  <StatusBadge status={t.status} />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Upcoming Submission Deadlines</CardTitle>
            <Link href="/tenders?status=ACTIVE" className="text-xs font-medium text-zinc-900 underline-offset-4 hover:underline">
              View Active
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-zinc-100 p-0">
            {data.upcomingDeadlinesList.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-400">
                No upcoming deadlines.
              </div>
            ) : (
              data.upcomingDeadlinesList.map((t) => (
                <Link
                  key={t.id}
                  href={`/tenders/${t.id}`}
                  className="flex items-center justify-between px-5 py-3 transition-colors duration-150 hover:bg-zinc-50"
                >
                  <div className="min-w-0 pr-3">
                    <div className="text-xs font-semibold text-zinc-950">
                      {t.tenderCode}
                    </div>
                    <div className="truncate text-xs text-zinc-700">
                      {t.workName}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs font-semibold text-zinc-900">
                      {formatDate(t.submissionLastDate)}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {t.submissionLastTime ?? "—"}
                    </div>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
