import { NextRequest, NextResponse } from "next/server";
import { requirePermission, AuthorizationError } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { prisma } from "@/lib/prisma";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
  buildObjectKey,
  uploadObject,
} from "@/lib/storage";
import { writeAuditLog } from "@/server/services/audit.service";
import { DocumentCategory, DocumentEntityType } from "@prisma/client";

const CATEGORY_FOLDER_MAP: Record<DocumentCategory, string> = {
  TENDER_DOCUMENT: "Tender Documents",
  EMD_INSTRUMENT: "EMD",
  RESULT_COPY: "Results",
  EMD_RELEASE_PROOF: "EMD",
  SD_INSTRUMENT: "Security Deposit",
  WORK_ORDER_COPY: "Work Order",
  THREE_A_DOCUMENT: "3A",
  EXECUTION_DOCUMENT: "Execution",
  BILL_COPY: "Bills",
  COMPLETION_CERTIFICATE: "Completion",
  OTHER: "Other",
};

export async function POST(req: NextRequest) {
  try {
    const ctx = await requirePermission(PERMISSIONS.DOCUMENT_UPLOAD);
    const formData = await req.formData();

    const file = formData.get("file");
    const tenderId = String(formData.get("tenderId") ?? "");
    const entityType =
      (formData.get("entityType") as DocumentEntityType) ||
      DocumentEntityType.TENDER;
    const entityId = formData.get("entityId")
      ? String(formData.get("entityId"))
      : null;
    const category =
      (formData.get("category") as DocumentCategory) ||
      DocumentCategory.TENDER_DOCUMENT;
    const isConfidential = formData.get("isConfidential") === "true";
    const remarks = formData.get("remarks")
      ? String(formData.get("remarks"))
      : null;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    if (!tenderId) {
      return NextResponse.json({ error: "tenderId is required" }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 15 MB limit" },
        { status: 400 }
      );
    }

    if (!ALLOWED_UPLOAD_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: `Unsupported file type: ${file.type}` },
        { status: 400 }
      );
    }

    const tender = await prisma.tender.findUnique({ where: { id: tenderId } });
    if (!tender) {
      return NextResponse.json({ error: "Tender not found" }, { status: 404 });
    }

    const folder = CATEGORY_FOLDER_MAP[category] ?? "Other";
    const objectKey = buildObjectKey(tender.tenderCode, folder, file.name);
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    await uploadObject(objectKey, buffer, file.type);

    const doc = await prisma.document.create({
      data: {
        tenderId: tender.id,
        entityType,
        entityId,
        category,
        fileName: file.name,
        originalName: file.name,
        mimeType: file.type,
        fileSize: file.size,
        objectKey,
        uploadedById: ctx.userId,
        isConfidential,
        remarks,
      },
    });

    await writeAuditLog({
      userId: ctx.userId,
      action: "DOCUMENT_UPLOADED",
      entityType: "Document",
      entityId: doc.id,
      tenderId: tender.id,
      newValues: {
        fileName: doc.originalName,
        category: doc.category,
        isConfidential: doc.isConfidential,
      },
    });

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
