import Link from "next/link";
import { AlertTriangle, Shield, History, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn, formatDateTime } from "@/lib/utils";
import type { EmployeeWorkloadRow } from "@/server/services/accountability.service";

function getActivityBadge(lastActiveAt: string | null) {
  if (!lastActiveAt) {
    return { label: "No Activity", cls: "bg-red-50 text-red-700 border-red-200" };
  }
  const diffHours =
    (Date.now() - new Date(lastActiveAt).getTime()) / (1000 * 60 * 60);
  if (diffHours <= 24) {
    return {
      label: "Active Today",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (diffHours <= 72) {
    return {
      label: "Recent (3d)",
      cls: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  return {
    label: "Inactive >3d",
    cls: "bg-red-50 text-red-700 border-red-200",
  };
}

export function AdminPerformanceOverview({
  employees,
  unassignedCount,
  canManageUsers,
}: {
  employees: EmployeeWorkloadRow[];
  unassignedCount: number;
  canManageUsers: boolean;
}) {
  const totalOpen = employees.reduce((s, e) => s + e.openTasks, 0);
  const totalOverdue = employees.reduce((s, e) => s + e.overdueTasks, 0);
  const totalActions7d = employees.reduce((s, e) => s + e.actionsLast7Days, 0);

  return (
    <Card className="border-slate-300">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 bg-slate-50/70">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4 text-[#0F2544]" />
            Employee Performance &amp; Accountability Overview
          </CardTitle>
          <p className="mt-0.5 text-xs text-slate-500">
            Monitor per-employee task load, overdue bottlenecks, SLA health, and recent system activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unassignedCount > 0 && (
            <Link href="/emd?tab=pending">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                {unassignedCount} Unassigned Task(s)
              </span>
            </Link>
          )}
          {canManageUsers && (
            <Link href="/employees">
              <Button size="sm" variant="outline">
                <Shield className="h-3.5 w-3.5" />
                Manage Staff &amp; Sheets
              </Button>
            </Link>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-4">
        {/* Team Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-md border border-slate-200 bg-white p-3">
            <div className="text-[11px] font-semibold uppercase text-slate-500">
              Active Staff
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {employees.length}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 bg-white p-3">
            <div className="text-[11px] font-semibold uppercase text-slate-500">
              Total Open Tasks
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {totalOpen}
            </div>
          </div>
          <div
            className={cn(
              "rounded-md border p-3",
              totalOverdue > 0
                ? "border-red-200 bg-red-50/70"
                : "border-emerald-200 bg-emerald-50/70"
            )}
          >
            <div className="text-[11px] font-semibold uppercase text-slate-600">
              Overdue Bottlenecks
            </div>
            <div
              className={cn(
                "mt-1 text-lg font-bold",
                totalOverdue > 0 ? "text-red-700" : "text-emerald-700"
              )}
            >
              {totalOverdue}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 bg-white p-3">
            <div className="text-[11px] font-semibold uppercase text-slate-500">
              Team Updates (7d)
            </div>
            <div className="mt-1 text-lg font-bold text-[#0F2544]">
              {totalActions7d}
            </div>
          </div>
        </div>

        {/* Employee Performance Table */}
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Employee</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Open / Overdue</th>
                <th className="px-4 py-2.5">On-Time SLA</th>
                <th className="px-4 py-2.5">Updates (7d / 30d)</th>
                <th className="px-4 py-2.5">Activity Status</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {employees.map((emp) => {
                const activity = getActivityBadge(emp.lastActiveAt);
                const slaColor =
                  emp.onTimeRate >= 80
                    ? "bg-emerald-600"
                    : emp.onTimeRate >= 50
                    ? "bg-amber-500"
                    : "bg-red-600";

                return (
                  <tr key={emp.userId} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">
                        {emp.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {emp.designation || "—"}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        {emp.roles.join(", ").replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-slate-800">
                        {emp.openTasks} open
                      </span>
                      {emp.overdueTasks > 0 && (
                        <span className="ml-1.5 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                          {emp.overdueTasks} overdue
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 min-w-[120px]">
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span>{emp.onTimeRate}%</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full ${slaColor}`}
                          style={{ width: `${emp.onTimeRate}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      {emp.actionsLast7Days} / {emp.actionsLast30Days}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${activity.cls}`}
                      >
                        {activity.label}
                      </span>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {emp.lastActiveAt
                          ? formatDateTime(emp.lastActiveAt)
                          : "Never"}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <Link href={`/activity-logs?userId=${emp.userId}`}>
                        <Button size="sm" variant="outline">
                          <History className="h-3 w-3" />
                          Logs
                        </Button>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
