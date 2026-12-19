import { NextRequest, NextResponse } from "next/server";
import { requireAuth, AuthorizationError } from "@/server/permissions/guard";
import { globalSearch } from "@/server/services/search.service";
import {
  PROTO_BILLS,
  PROTO_EMD_RECORDS,
  PROTO_SECURITY_DEPOSITS,
  PROTO_TENDERS,
  PROTO_WORK_ORDERS,
  withPrototypeFallback,
} from "@/lib/prototype-data";

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const q = req.nextUrl.searchParams.get("q") ?? "";
    const trimmed = q.trim().toLowerCase();

    const { data: results } = await withPrototypeFallback(
      () => globalSearch(q),
      () => {
        if (trimmed.length < 2) return [];
        const hits: {
          type: string;
          id: string;
          tenderId: string;
          tenderCode: string;
          title: string;
          subtitle: string;
          href: string;
        }[] = [];

        for (const t of PROTO_TENDERS) {
          if (
            t.tenderCode.toLowerCase().includes(trimmed) ||
            t.workName.toLowerCase().includes(trimmed) ||
            t.departmentName.toLowerCase().includes(trimmed)
          ) {
            hits.push({
              type: "TENDER",
              id: t.id,
              tenderId: t.id,
              tenderCode: t.tenderCode,
              title: `${t.tenderCode} — ${t.workName}`,
              subtitle: `${t.departmentName} · ${t.status}`,
              href: `/tenders/${t.id}`,
            });
          }
        }
        for (const w of PROTO_WORK_ORDERS) {
          if (w.workOrderNumber?.toLowerCase().includes(trimmed)) {
            hits.push({
              type: "WORK_ORDER",
              id: w.id,
              tenderId: w.tenderId,
              tenderCode: w.tender.tenderCode,
              title: `WO ${w.workOrderNumber}`,
              subtitle: `${w.tender.tenderCode} · ${w.tender.workName}`,
              href: `/tenders/${w.tenderId}?tab=work-orders`,
            });
          }
        }
        for (const b of PROTO_BILLS) {
          if (b.billNumber.toLowerCase().includes(trimmed)) {
            hits.push({
              type: "BILL",
              id: b.id,
              tenderId: b.tenderId,
              tenderCode: b.tender.tenderCode,
              title: `Bill ${b.billNumber}`,
              subtitle: `${b.tender.tenderCode} · ${b.paymentStatus}`,
              href: `/tenders/${b.tenderId}?tab=bills`,
            });
          }
        }
        for (const e of PROTO_EMD_RECORDS) {
          if (e.instrumentNumber?.toLowerCase().includes(trimmed)) {
            hits.push({
              type: "EMD",
              id: e.id,
              tenderId: e.tenderId,
              tenderCode: e.tender.tenderCode,
              title: `EMD ${e.instrumentNumber}`,
              subtitle: `${e.tender.tenderCode} · ${e.emdType}`,
              href: `/tenders/${e.tenderId}?tab=emd`,
            });
          }
        }
        for (const s of PROTO_SECURITY_DEPOSITS) {
          if (s.instrumentNumber?.toLowerCase().includes(trimmed)) {
            hits.push({
              type: "SD",
              id: s.id,
              tenderId: s.tenderId,
              tenderCode: s.tender.tenderCode,
              title: `SD ${s.instrumentNumber}`,
              subtitle: `${s.tender.tenderCode} · ${s.sdType}`,
              href: `/tenders/${s.tenderId}?tab=security-deposit`,
            });
          }
        }
        return hits;
      }
    );

    return NextResponse.json({ results });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
