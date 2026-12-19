import { notFound } from "next/navigation";
import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { getTenderDetail } from "@/server/services/tender.service";
import { prisma } from "@/lib/prisma";
import {
  getProtoTenderDetail,
  PROTO_DEPARTMENTS,
  PROTO_EMPLOYEES,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { TenderDetailClient } from "@/components/tenders/tender-detail-client";

export const dynamic = "force-dynamic";

export default async function TenderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await requirePermission(PERMISSIONS.TENDER_VIEW);
  const { id } = await params;
  const sp = await searchParams;

  const [{ data: tender }, { data: users }, { data: departments }] =
    await Promise.all([
      withPrototypeFallback(
        () => getTenderDetail(id),
        () => getProtoTenderDetail(id)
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

  if (!tender) {
    notFound();
  }

  const serialized = JSON.parse(JSON.stringify(tender));

  return (
    <TenderDetailClient
      tender={serialized}
      users={users}
      departments={departments}
      permissions={Array.from(ctx.permissions)}
      initialTab={sp.tab ?? "overview"}
    />
  );
}
