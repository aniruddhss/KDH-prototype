import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { listTenders } from "@/server/services/tender.service";
import { prisma } from "@/lib/prisma";
import {
  PROTO_CLOSURES,
  PROTO_DEPARTMENTS,
  PROTO_EMD_RECORDS,
  PROTO_EMD_RELEASES,
  PROTO_EXECUTIONS,
  PROTO_TENDERS,
  PROTO_WORK_ORDERS,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { TendersClient } from "@/components/tenders/tenders-client";
import type { TenderStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function TendersPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    departmentId?: string;
    status?: string;
    page?: string;
  }>;
}) {
  const ctx = await requirePermission(PERMISSIONS.TENDER_VIEW);
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1) || 1);

  const [{ data: result, isPrototype: p1 }, { data: departments }] = await Promise.all([
    withPrototypeFallback(
      async () => {
        const res = await listTenders({
          search: sp.search,
          departmentId: sp.departmentId || undefined,
          status: (sp.status as TenderStatus) || undefined,
          page,
          pageSize: 20,
        });
        return {
          items: res.items.map((t) => ({
            id: t.id,
            tenderCode: t.tenderCode,
            serialNumber: t.serialNumber,
            workName: t.workName,
            departmentName: t.department.name,
            estimatedAmount: t.estimatedAmount.toString(),
            tenderFee: t.tenderFee.toString(),
            emdAmount: t.emdAmount.toString(),
            submissionLastDate: t.submissionLastDate.toISOString(),
            submissionLastTime: t.submissionLastTime,
            status: t.status,
            currentResult: t.results[0]?.finalResult ?? null,
            lifecycleStage: (() => {
              const cls = t.closures[0];
              if (cls?.status === "CLOSED") return { label: "Closed", step: 8, total: 8, tone: "green" as const };
              if (cls?.status === "READY_FOR_CLOSURE") return { label: "Ready for Closure", step: 7, total: 8, tone: "green" as const };
              const ex = t.executions[0];
              if (ex) return { label: `Execution (${ex.progressPercentage}%)`, step: 6, total: 8, tone: ex.status === "COMPLETED" ? ("green" as const) : ("yellow" as const) };
              const wo = t.workOrders[0];
              if (wo) return { label: `WO ${wo.status.replace(/_/g, " ")}`, step: 5, total: 8, tone: wo.status === "RECEIVED" ? ("green" as const) : ("yellow" as const) };
              const res = t.results[0];
              if (res?.finalResult === "L1") return { label: "L1 · SD / WO", step: 4, total: 8, tone: "green" as const };
              if (res && ["L2", "L3", "UNSUCCESSFUL"].includes(res.finalResult)) {
                const rel = t.emdReleases[0];
                return { label: rel ? `EMD Release: ${rel.status.replace(/_/g, " ")}` : "EMD Release Pending", step: 4, total: 4, tone: rel?.status === "RECEIVED" || rel?.status === "CLOSED" ? ("green" as const) : ("yellow" as const) };
              }
              const emd = t.emdRecords[0];
              if (Number(t.emdAmount) > 0 && (!emd || !["SUBMITTED", "ACKNOWLEDGED"].includes(emd.status))) {
                return { label: emd ? `EMD ${emd.status.replace(/_/g, " ")}` : "EMD Pending", step: 2, total: 8, tone: "red" as const };
              }
              return { label: "Awaiting Result", step: 3, total: 8, tone: "yellow" as const };
            })(),
          })),
          total: res.total,
          page: res.page,
          totalPages: res.totalPages,
        };
      },
      () => {
        const q = sp.search?.trim().toLowerCase();
        const filtered = PROTO_TENDERS.filter((t) => {
          if (sp.departmentId && t.departmentId !== sp.departmentId) return false;
          if (sp.status && t.status !== sp.status) return false;
          if (
            q &&
            !t.tenderCode.toLowerCase().includes(q) &&
            !t.workName.toLowerCase().includes(q) &&
            !t.departmentName.toLowerCase().includes(q)
          ) {
            return false;
          }
          return true;
        });
        return {
          items: filtered.map((t) => {
            const cls = PROTO_CLOSURES.find((c) => c.tenderId === t.id);
            const ex = PROTO_EXECUTIONS.find((e) => e.tenderId === t.id);
            const wo = PROTO_WORK_ORDERS.find((w) => w.tenderId === t.id);
            const rel = PROTO_EMD_RELEASES.find((r) => r.tenderId === t.id);
            const emd = PROTO_EMD_RECORDS.find((e) => e.tenderId === t.id);

            let lifecycleStage: {
              label: string;
              step: number;
              total: number;
              tone: "red" | "yellow" | "green";
            } = { label: "Awaiting Result", step: 3, total: 8, tone: "yellow" };

            if (cls?.status === "CLOSED") {
              lifecycleStage = { label: "Closed", step: 8, total: 8, tone: "green" };
            } else if (cls?.status === "READY_FOR_CLOSURE") {
              lifecycleStage = { label: "Ready for Closure", step: 7, total: 8, tone: "green" };
            } else if (ex) {
              lifecycleStage = {
                label: `Execution (${ex.progressPercentage}%)`,
                step: 6,
                total: 8,
                tone: ex.status === "COMPLETED" ? "green" : "yellow",
              };
            } else if (wo) {
              lifecycleStage = {
                label: `WO ${wo.status.replace(/_/g, " ")}`,
                step: 5,
                total: 8,
                tone: wo.status === "RECEIVED" ? "green" : "yellow",
              };
            } else if (t.currentResult && ["L2", "L3", "UNSUCCESSFUL"].includes(t.currentResult)) {
              lifecycleStage = {
                label: rel ? `EMD Release: ${rel.status.replace(/_/g, " ")}` : "EMD Release Pending",
                step: 4,
                total: 4,
                tone: rel?.status === "RECEIVED" || rel?.status === "CLOSED" ? "green" : "yellow",
              };
            } else if (Number(t.emdAmount) > 0 && (!emd || !["SUBMITTED", "ACKNOWLEDGED"].includes(emd.status))) {
              lifecycleStage = {
                label: emd ? `EMD ${emd.status.replace(/_/g, " ")}` : "EMD Pending",
                step: 2,
                total: 8,
                tone: "red",
              };
            }

            return { ...t, lifecycleStage };
          }),
          total: filtered.length,
          page: 1,
          totalPages: 1,
        };
      }
    ),
    withPrototypeFallback(
      () =>
        prisma.department.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        }),
      () => PROTO_DEPARTMENTS
    ),
  ]);

  return (
    <TendersClient
      tenders={result.items}
      total={result.total}
      page={result.page}
      totalPages={result.totalPages}
      departments={departments}
      canCreate={ctx.permissions.has(PERMISSIONS.TENDER_CREATE)}
      canArchive={ctx.permissions.has(PERMISSIONS.TENDER_ARCHIVE)}
      isPrototype={Boolean(ctx.isPrototype || p1)}
      initialFilters={{
        search: sp.search,
        departmentId: sp.departmentId,
        status: sp.status,
      }}
    />
  );
}
