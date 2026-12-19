import Link from "next/link";
import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import {
  PROTO_AUDIT_LOGS,
  PROTO_EMPLOYEES,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

function formatAuditSummary(values: unknown): string {
  if (!values || typeof values !== "object") return "—";
  const entries = Object.entries(values as Record<string, unknown>);
  if (entries.length === 0) return "—";
  return entries
    .map(([k, v]) => {
      const label = k.replace(/([A-Z])/g, " $1").replace(/_/g, " ").trim();
      const val = Array.isArray(v) ? v.join(", ") : String(v ?? "—");
      return `${label}: ${val}`;
    })
    .join(" · ");
}

export default async function ActivityLogsPage({
  searchParams,
}: {
  searchParams: Promise<{
    userId?: string;
    entityType?: string;
    dateFrom?: string;
    dateTo?: string;
  }>;
}) {
  await requirePermission(PERMISSIONS.AUDIT_VIEW);
  const sp = await searchParams;

  const [{ data: logs }, { data: users }] = await Promise.all([
    withPrototypeFallback(
      () =>
        prisma.auditLog.findMany({
          where: {
            ...(sp.userId ? { userId: sp.userId } : {}),
            ...(sp.entityType ? { entityType: sp.entityType } : {}),
            ...(sp.dateFrom || sp.dateTo
              ? {
                  createdAt: {
                    ...(sp.dateFrom ? { gte: new Date(sp.dateFrom) } : {}),
                    ...(sp.dateTo
                      ? { lte: new Date(`${sp.dateTo}T23:59:59.999Z`) }
                      : {}),
                  },
                }
              : {}),
          },
          include: {
            user: { select: { name: true, email: true } },
            tender: { select: { tenderCode: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 200,
        }),
      () =>
        PROTO_AUDIT_LOGS.filter((l) => {
          if (sp.userId) {
            const emp = PROTO_EMPLOYEES.find((e) => e.id === sp.userId);
            if (emp && l.user?.email !== emp.email) return false;
          }
          if (sp.entityType && l.entityType !== sp.entityType) return false;
          if (sp.dateFrom && l.createdAt < sp.dateFrom) return false;
          if (sp.dateTo && l.createdAt > `${sp.dateTo}T23:59:59.999Z`)
            return false;
          return true;
        })
    ),
    withPrototypeFallback(
      () =>
        prisma.user.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        }),
      () => PROTO_EMPLOYEES.map((e) => ({ id: e.id, name: e.name }))
    ),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Audit &amp; Activity Logs
        </h2>
        <p className="text-xs text-slate-500">
          Filter employee updates by person, sheet/module, and date to verify daily execution.
        </p>
      </div>

      {/* Filters */}
      <form
        method="GET"
        className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4"
      >
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-500">
            Employee
          </label>
          <select
            name="userId"
            defaultValue={sp.userId ?? ""}
            className="mt-1 h-9 rounded-md border border-slate-300 bg-white px-3 text-xs"
          >
            <option value="">All Employees</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-500">
            Module / Sheet
          </label>
          <select
            name="entityType"
            defaultValue={sp.entityType ?? ""}
            className="mt-1 h-9 rounded-md border border-slate-300 bg-white px-3 text-xs"
          >
            <option value="">All Modules</option>
            <option value="Tender">Tender</option>
            <option value="EMDRecord">EMD Record</option>
            <option value="TenderResult">Tender Result</option>
            <option value="EMDRelease">EMD Release</option>
            <option value="SecurityDeposit">Security Deposit</option>
            <option value="WorkOrder">Work Order</option>
            <option value="ThreeAActivity">3A Activity</option>
            <option value="ProjectExecution">Work Execution</option>
            <option value="Bill">Bill</option>
            <option value="Payment">Payment</option>
            <option value="FinalClosure">Final Closure</option>
            <option value="User">Employee / Permissions</option>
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
          Filter Logs
        </Button>
        {(sp.userId || sp.entityType || sp.dateFrom || sp.dateTo) && (
          <Link href="/activity-logs">
            <Button type="button" variant="outline" size="sm">
              Reset
            </Button>
          </Link>
        )}
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Audit Events ({logs.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Employee</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Module</th>
                <th className="px-4 py-2.5">Tender ID</th>
                <th className="px-4 py-2.5">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No audit events match your filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      {log.user?.name ?? "System"}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                      {log.action.replace(/_/g, " ")}
                    </td>
                    <td className="px-4 py-2.5">{log.entityType}</td>
                    <td className="px-4 py-2.5">
                      {log.tender ? (
                        <Link
                          href={`/tenders/${log.tenderId}`}
                          className="font-semibold text-[#0F2544] hover:underline"
                        >
                          {log.tender.tenderCode}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="max-w-[360px] px-4 py-2.5 text-[11px] text-slate-600">
                      {formatAuditSummary(log.newValues)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
