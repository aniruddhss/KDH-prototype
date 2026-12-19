import { prisma } from "@/lib/prisma";

export interface GlobalSearchResult {
  type: "TENDER" | "WORK_ORDER" | "BILL" | "EMD" | "SD";
  id: string;
  tenderId: string;
  tenderCode: string;
  title: string;
  subtitle: string;
  href: string;
}

export async function globalSearch(query: string): Promise<GlobalSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const [tenders, workOrders, bills, emds, sds] = await Promise.all([
    prisma.tender.findMany({
      where: {
        isArchived: false,
        OR: [
          { tenderCode: { contains: q, mode: "insensitive" } },
          { workName: { contains: q, mode: "insensitive" } },
          { department: { name: { contains: q, mode: "insensitive" } } },
        ],
      },
      include: { department: true },
      take: 8,
    }),
    prisma.workOrder.findMany({
      where: {
        workOrderNumber: { contains: q, mode: "insensitive" },
      },
      include: { tender: true },
      take: 5,
    }),
    prisma.bill.findMany({
      where: {
        billNumber: { contains: q, mode: "insensitive" },
      },
      include: { tender: true },
      take: 5,
    }),
    prisma.eMDRecord.findMany({
      where: {
        instrumentNumber: { contains: q, mode: "insensitive" },
      },
      include: { tender: true },
      take: 5,
    }),
    prisma.securityDeposit.findMany({
      where: {
        instrumentNumber: { contains: q, mode: "insensitive" },
      },
      include: { tender: true },
      take: 5,
    }),
  ]);

  const results: GlobalSearchResult[] = [];

  for (const t of tenders) {
    results.push({
      type: "TENDER",
      id: t.id,
      tenderId: t.id,
      tenderCode: t.tenderCode,
      title: `${t.tenderCode} — ${t.workName}`,
      subtitle: `${t.department.name} · ${t.status}`,
      href: `/tenders/${t.id}`,
    });
  }

  for (const w of workOrders) {
    results.push({
      type: "WORK_ORDER",
      id: w.id,
      tenderId: w.tenderId,
      tenderCode: w.tender.tenderCode,
      title: `WO ${w.workOrderNumber ?? w.woCode}`,
      subtitle: `${w.tender.tenderCode} · ${w.tender.workName}`,
      href: `/tenders/${w.tenderId}?tab=work-orders`,
    });
  }

  for (const b of bills) {
    results.push({
      type: "BILL",
      id: b.id,
      tenderId: b.tenderId,
      tenderCode: b.tender.tenderCode,
      title: `Bill ${b.billNumber}`,
      subtitle: `${b.tender.tenderCode} · ${b.paymentStatus}`,
      href: `/tenders/${b.tenderId}?tab=bills`,
    });
  }

  for (const e of emds) {
    results.push({
      type: "EMD",
      id: e.id,
      tenderId: e.tenderId,
      tenderCode: e.tender.tenderCode,
      title: `EMD Instrument ${e.instrumentNumber ?? e.emdCode}`,
      subtitle: `${e.tender.tenderCode} · ${e.emdType}`,
      href: `/tenders/${e.tenderId}?tab=emd`,
    });
  }

  for (const s of sds) {
    results.push({
      type: "SD",
      id: s.id,
      tenderId: s.tenderId,
      tenderCode: s.tender.tenderCode,
      title: `SD Instrument ${s.instrumentNumber ?? s.sdCode}`,
      subtitle: `${s.tender.tenderCode} · ${s.sdType}`,
      href: `/tenders/${s.tenderId}?tab=security-deposit`,
    });
  }

  return results;
}
