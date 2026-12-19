import Link from "next/link";
import { Download } from "lucide-react";
import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { getManagementReports } from "@/server/services/report.service";
import { prisma } from "@/lib/prisma";
import {
  PROTO_DEPARTMENTS,
  PROTO_REPORTS,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    departmentId?: string;
    dateFrom?: string;
    dateTo?: string;
  }>;
}) {
  const ctx = await requirePermission(PERMISSIONS.REPORTS_VIEW);
  const sp = await searchParams;
  const canExport = ctx.permissions.has(PERMISSIONS.REPORTS_EXPORT);

  const [{ data: report }, { data: departments }] = await Promise.all([
    withPrototypeFallback(
      () =>
        getManagementReports({
          departmentId: sp.departmentId || undefined,
          dateFrom: sp.dateFrom ? new Date(sp.dateFrom) : undefined,
          dateTo: sp.dateTo ? new Date(sp.dateTo) : undefined,
        }),
      () => PROTO_REPORTS
    ),
    withPrototypeFallback(
      () =>
        prisma.department.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
        }),
      () => PROTO_DEPARTMENTS
    ),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Management Reports
          </h2>
          <p className="text-xs text-slate-500">
            Live database reports across tenders, financials, and project execution.
          </p>
        </div>
        {canExport && (
          <a href="/api/export?type=complete">
            <Button size="sm">
              <Download className="h-3.5 w-3.5" />
              Export Complete KDH Workbook
            </Button>
          </a>
        )}
      </div>

      {/* Filters */}
      <form
        method="GET"
        className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4"
      >
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-500">
            Department
          </label>
          <select
            name="departmentId"
            defaultValue={sp.departmentId ?? ""}
            className="mt-1 h-9 rounded-md border border-slate-300 bg-white px-3 text-xs"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-500">
            From Date
          </label>
          <input
            type="date"
            name="dateFrom"
            defaultValue={sp.dateFrom ?? ""}
            className="mt-1 h-9 rounded-md border border-slate-300 bg-white px-3 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-500">
            To Date
          </label>
          <input
            type="date"
            name="dateTo"
            defaultValue={sp.dateTo ?? ""}
            className="mt-1 h-9 rounded-md border border-slate-300 bg-white px-3 text-xs"
          />
        </div>
        <Button type="submit" size="sm">
          Generate Report
        </Button>
        {(sp.departmentId || sp.dateFrom || sp.dateTo) && (
          <Link href="/reports">
            <Button type="button" variant="outline" size="sm">
              Reset
            </Button>
          </Link>
        )}
      </form>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Tender Reports</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Total Tenders</span>
              <span className="font-bold">{report.tenderSummary.total}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">L1 Won</span>
              <span className="font-semibold text-emerald-700">
                {report.tenderSummary.l1Count}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Non-L1</span>
              <span className="font-semibold">
                {report.tenderSummary.nonL1Count}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Upcoming Deadlines</span>
              <span className="font-semibold">
                {report.tenderSummary.upcomingCount}
              </span>
            </div>

            <div className="pt-2">
              <div className="mb-1 text-[11px] font-semibold uppercase text-slate-400">
                By Department
              </div>
              {report.tenderSummary.byDepartment.map((d) => (
                <div key={d.department} className="flex justify-between py-0.5">
                  <span className="truncate pr-2">{d.department}</span>
                  <span className="font-semibold">{d.count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Financial Reports</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">
                EMD Pending ({report.financialSummary.emdPendingCount})
              </span>
              <span className="font-semibold">
                {formatINR(report.financialSummary.emdPendingValue)}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">
                EMD Release Pending ({report.financialSummary.emdReleasePendingCount})
              </span>
              <span className="font-semibold">
                {formatINR(report.financialSummary.emdReleasePendingValue)}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">
                Active SDs ({report.financialSummary.activeSDCount})
              </span>
              <span className="font-semibold">
                {formatINR(report.financialSummary.activeSDValue)}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Work Order Value</span>
              <span className="font-semibold">
                {formatINR(report.financialSummary.totalWorkOrderValue)}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Bills Submitted</span>
              <span className="font-semibold">
                {formatINR(report.financialSummary.totalBilled)}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Payments Received</span>
              <span className="font-semibold text-emerald-700">
                {formatINR(report.financialSummary.totalReceived)}
              </span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="font-medium text-slate-700">
                Outstanding ({report.financialSummary.overdueBillsCount} overdue)
              </span>
              <span className="font-bold text-red-700">
                {formatINR(report.financialSummary.outstandingPayments)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Project Reports</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Ongoing Projects</span>
              <span className="font-semibold">
                {report.projectSummary.ongoingCount}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Delayed Projects</span>
              <span className="font-semibold text-red-700">
                {report.projectSummary.delayedCount}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Completed Projects</span>
              <span className="font-semibold text-emerald-700">
                {report.projectSummary.completedCount}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">3A Pending</span>
              <span className="font-semibold">
                {report.projectSummary.threeAPendingCount}
              </span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-slate-500">Final Closure Pending</span>
              <span className="font-semibold">
                {report.projectSummary.closurePendingCount}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
