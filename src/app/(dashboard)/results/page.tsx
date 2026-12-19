import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import {
  PROTO_RESULTS,
  PROTO_TENDERS,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { ResultsSheetClient } from "@/components/sheets/results-sheet-client";

export const dynamic = "force-dynamic";

export default async function ResultsPage() {
  const ctx = await requirePermission(PERMISSIONS.RESULT_VIEW);

  const [{ data: results, isPrototype }, { data: tenders }] = await Promise.all([
    withPrototypeFallback(
      async () => {
        const rows = await prisma.tenderResult.findMany({
          where: { isCurrent: true },
          include: {
            tender: { select: { tenderCode: true, workName: true } },
          },
          orderBy: { resultDate: "desc" },
          take: 100,
        });
        return rows.map((r) => ({
          id: r.id,
          tenderId: r.tenderId,
          tender: r.tender,
          ourQuotedAmount: r.ourQuotedAmount
            ? r.ourQuotedAmount.toString()
            : null,
          ourRank: r.ourRank,
          l1BidderName: r.l1BidderName,
          l1QuotedAmount: r.l1QuotedAmount ? r.l1QuotedAmount.toString() : null,
          resultDate: r.resultDate.toISOString(),
          finalResult: r.finalResult,
          requiresAdminReview: r.requiresAdminReview,
        }));
      },
      () => PROTO_RESULTS
    ),
    withPrototypeFallback(
      () =>
        prisma.tender.findMany({
          where: { isArchived: false },
          orderBy: { createdAt: "desc" },
          select: { id: true, tenderCode: true, workName: true },
        }),
      () =>
        PROTO_TENDERS.map((t) => ({
          id: t.id,
          tenderCode: t.tenderCode,
          workName: t.workName,
        }))
    ),
  ]);

  return (
    <ResultsSheetClient
      results={results}
      tenders={tenders}
      canRecord={
        ctx.permissions.has(PERMISSIONS.RESULT_RECORD) ||
        ctx.permissions.has(PERMISSIONS.RESULT_MODIFY)
      }
      isPrototype={Boolean(ctx.isPrototype || isPrototype)}
    />
  );
}
