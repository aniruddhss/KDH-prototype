import Link from "next/link";
import { ExternalLink, Lock } from "lucide-react";
import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import { PROTO_DOCUMENTS, withPrototypeFallback } from "@/lib/prototype-data";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const ctx = await requirePermission(PERMISSIONS.DOCUMENT_VIEW);
  const canViewConfidential = ctx.permissions.has(
    PERMISSIONS.DOCUMENT_CONFIDENTIAL
  );

  const { data: documents } = await withPrototypeFallback(
    () =>
      prisma.document.findMany({
        where: canViewConfidential ? {} : { isConfidential: false },
        include: {
          tender: { select: { tenderCode: true, workName: true } },
          uploadedBy: { select: { name: true } },
        },
        orderBy: { uploadedAt: "desc" },
        take: 150,
      }),
    () =>
      PROTO_DOCUMENTS.filter(
        (d) => canViewConfidential || !d.isConfidential
      )
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Document Repository
        </h2>
        <p className="text-xs text-slate-500">
          Centralized object-storage index organized by Tender ID. Upload new documents from any tender detail page.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Accessible Documents</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Tender ID</th>
                <th className="px-4 py-2.5">File Name</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Size</th>
                <th className="px-4 py-2.5">Uploaded By</th>
                <th className="px-4 py-2.5">Uploaded At</th>
                <th className="px-4 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {documents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No documents uploaded yet.
                  </td>
                </tr>
              ) : (
                documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                      <Link href={`/tenders/${doc.tenderId}?tab=documents`} className="hover:underline">
                        {doc.tender.tenderCode}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        {doc.isConfidential && (
                          <Lock className="h-3 w-3 text-amber-600" />
                        )}
                        {doc.originalName}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {doc.category.replace(/_/g, " ")}
                    </td>
                    <td className="px-4 py-2.5">
                      {(doc.fileSize / 1024).toFixed(1)} KB
                    </td>
                    <td className="px-4 py-2.5">{doc.uploadedBy.name}</td>
                    <td className="px-4 py-2.5">{formatDateTime(doc.uploadedAt)}</td>
                    <td className="px-4 py-2.5">
                      <a
                        href={`/api/documents/${doc.id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button size="sm" variant="outline">
                          <ExternalLink className="h-3.5 w-3.5" />
                          Open
                        </Button>
                      </a>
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
