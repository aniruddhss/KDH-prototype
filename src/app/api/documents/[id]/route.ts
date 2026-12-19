import { NextRequest, NextResponse } from "next/server";
import { requirePermission, AuthorizationError } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import { getDownloadUrlOrBuffer } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requirePermission(PERMISSIONS.DOCUMENT_VIEW);
    const { id } = await context.params;

    const doc = await prisma.document.findUnique({ where: { id } });
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    if (
      doc.isConfidential &&
      !ctx.permissions.has(PERMISSIONS.DOCUMENT_CONFIDENTIAL)
    ) {
      return NextResponse.json(
        { error: "Access denied for confidential document" },
        { status: 403 }
      );
    }

    const result = await getDownloadUrlOrBuffer(doc.objectKey);
    if (result.type === "url") {
      return NextResponse.redirect(result.url);
    }

    return new NextResponse(new Uint8Array(result.buffer), {
      headers: {
        "Content-Type": doc.mimeType,
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="${encodeURIComponent(
          doc.originalName
        )}"`,
      },
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Failed to retrieve document" },
      { status: 500 }
    );
  }
}
