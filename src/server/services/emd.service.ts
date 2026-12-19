import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/server/services/audit.service";
import { generateSubRecordCode } from "@/server/services/sequence.service";
import { emdRecordSchema } from "@/server/validators/schemas";
import { daysUntil } from "@/lib/utils";
import { EMDStatus, Prisma, TenderStatus } from "@prisma/client";
import { z } from "zod";

export type EmdRecordInput = z.infer<typeof emdRecordSchema>;

export async function createEMDRecord(
  input: EmdRecordInput,
  userId: string,
  ipAddress?: string | null
) {
  const data = emdRecordSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const tender = await tx.tender.findUniqueOrThrow({
      where: { id: data.tenderId },
    });

    const emdCode = generateSubRecordCode("EMD");
    const record = await tx.eMDRecord.create({
      data: {
        emdCode,
        tenderId: data.tenderId,
        financialYear: data.financialYear ?? null,
        emdAmount: new Prisma.Decimal(data.emdAmount),
        emdType: data.emdType,
        bankName: data.bankName ?? null,
        instrumentNumber: data.instrumentNumber ?? null,
        tenderFeeBankDetails: data.tenderFeeBankDetails ?? null,
        tenderFeeReturnStatus: data.tenderFeeReturnStatus ?? null,
        emdPaidBy: data.emdPaidBy ?? null,
        deptContactName: data.deptContactName ?? null,
        deptContactNumber: data.deptContactNumber ?? null,
        deptEmdContact: data.deptEmdContact ?? null,
        expectedReleaseDays: data.expectedReleaseDays ?? null,
        issueDate: data.issueDate ?? null,
        validityDate: data.validityDate ?? null,
        submissionDate: data.submissionDate ?? null,
        status: data.status,
        responsibleUserId: data.responsibleUserId ?? null,
        documentId: data.documentId ?? null,
        remarks: data.remarks ?? null,
        createdById: userId,
        updatedById: userId,
      },
    });

    await writeAuditLog(
      {
        userId,
        action: "EMD_CREATED",
        entityType: "EMDRecord",
        entityId: record.id,
        tenderId: tender.id,
        newValues: {
          emdCode: record.emdCode,
          emdAmount: record.emdAmount.toString(),
          emdType: record.emdType,
          status: record.status,
        },
        ipAddress,
      },
      tx
    );

    return record;
  });
}

export async function updateEMDRecord(
  emdId: string,
  input: Partial<EmdRecordInput>,
  userId: string,
  ipAddress?: string | null
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.eMDRecord.findUniqueOrThrow({
      where: { id: emdId },
    });

    const updated = await tx.eMDRecord.update({
      where: { id: emdId },
      data: {
        ...(input.financialYear !== undefined ? { financialYear: input.financialYear } : {}),
        ...(input.emdAmount !== undefined
          ? { emdAmount: new Prisma.Decimal(input.emdAmount) }
          : {}),
        ...(input.emdType !== undefined ? { emdType: input.emdType } : {}),
        ...(input.bankName !== undefined ? { bankName: input.bankName } : {}),
        ...(input.instrumentNumber !== undefined
          ? { instrumentNumber: input.instrumentNumber }
          : {}),
        ...(input.tenderFeeBankDetails !== undefined ? { tenderFeeBankDetails: input.tenderFeeBankDetails } : {}),
        ...(input.tenderFeeReturnStatus !== undefined ? { tenderFeeReturnStatus: input.tenderFeeReturnStatus } : {}),
        ...(input.emdPaidBy !== undefined ? { emdPaidBy: input.emdPaidBy } : {}),
        ...(input.deptContactName !== undefined ? { deptContactName: input.deptContactName } : {}),
        ...(input.deptContactNumber !== undefined ? { deptContactNumber: input.deptContactNumber } : {}),
        ...(input.deptEmdContact !== undefined ? { deptEmdContact: input.deptEmdContact } : {}),
        ...(input.expectedReleaseDays !== undefined ? { expectedReleaseDays: input.expectedReleaseDays } : {}),
        ...(input.issueDate !== undefined ? { issueDate: input.issueDate } : {}),
        ...(input.validityDate !== undefined
          ? { validityDate: input.validityDate }
          : {}),
        ...(input.submissionDate !== undefined
          ? { submissionDate: input.submissionDate }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.responsibleUserId !== undefined
          ? { responsibleUserId: input.responsibleUserId }
          : {}),
        ...(input.documentId !== undefined ? { documentId: input.documentId } : {}),
        ...(input.remarks !== undefined ? { remarks: input.remarks } : {}),
        updatedById: userId,
      },
    });

    await writeAuditLog(
      {
        userId,
        action: "EMD_UPDATED",
        entityType: "EMDRecord",
        entityId: emdId,
        tenderId: existing.tenderId,
        previousValues: {
          status: existing.status,
          emdAmount: existing.emdAmount.toString(),
          instrumentNumber: existing.instrumentNumber,
        },
        newValues: {
          status: updated.status,
          emdAmount: updated.emdAmount.toString(),
          instrumentNumber: updated.instrumentNumber,
        },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}

export interface EMDPendingItem {
  tenderId: string;
  tenderCode: string;
  workName: string;
  departmentName: string;
  emdAmount: string;
  requiredByDate: Date;
  pendingReason: string;
  responsiblePerson: string | null;
  currentStatus: string;
  daysRemaining: number | null;
  urgency: "OVERDUE" | "DUE_TODAY" | "DUE_SOON" | "IN_PROGRESS";
  remarks: string | null;
}

/**
 * Dynamically calculates EMD Pending items from Tender & EMDRecord tables.
 * Never reads from a manually maintained pending table.
 */
export async function getComputedEMDPending(): Promise<EMDPendingItem[]> {
  const tenders = await prisma.tender.findMany({
    where: {
      isArchived: false,
      status: {
        in: [TenderStatus.DRAFT, TenderStatus.ACTIVE],
      },
      emdAmount: {
        gt: 0,
      },
    },
    include: {
      department: true,
      emdRecords: {
        where: {
          status: { not: EMDStatus.CANCELLED },
        },
        include: {
          responsibleUser: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { submissionLastDate: "asc" },
  });

  const pendingItems: EMDPendingItem[] = [];

  for (const t of tenders) {
    const days = daysUntil(t.submissionLastDate);
    const urgency: EMDPendingItem["urgency"] =
      days !== null && days < 0
        ? "OVERDUE"
        : days === 0
        ? "DUE_TODAY"
        : days !== null && days <= 3
        ? "DUE_SOON"
        : "IN_PROGRESS";

    if (t.emdRecords.length === 0) {
      pendingItems.push({
        tenderId: t.id,
        tenderCode: t.tenderCode,
        workName: t.workName,
        departmentName: t.department.name,
        emdAmount: t.emdAmount.toString(),
        requiredByDate: t.submissionLastDate,
        pendingReason: "No EMD record created",
        responsiblePerson: null,
        currentStatus: "NOT_INITIATED",
        daysRemaining: days,
        urgency,
        remarks: t.remarks,
      });
      continue;
    }

    const latest = t.emdRecords[0];
    if (latest.status === EMDStatus.PENDING_PREPARATION) {
      pendingItems.push({
        tenderId: t.id,
        tenderCode: t.tenderCode,
        workName: t.workName,
        departmentName: t.department.name,
        emdAmount: latest.emdAmount.toString(),
        requiredByDate: t.submissionLastDate,
        pendingReason: "EMD preparation incomplete",
        responsiblePerson: latest.responsibleUser?.name ?? null,
        currentStatus: latest.status,
        daysRemaining: days,
        urgency,
        remarks: latest.remarks,
      });
    } else if (latest.status === EMDStatus.PREPARED) {
      pendingItems.push({
        tenderId: t.id,
        tenderCode: t.tenderCode,
        workName: t.workName,
        departmentName: t.department.name,
        emdAmount: latest.emdAmount.toString(),
        requiredByDate: t.submissionLastDate,
        pendingReason: "EMD prepared but not submitted",
        responsiblePerson: latest.responsibleUser?.name ?? null,
        currentStatus: latest.status,
        daysRemaining: days,
        urgency,
        remarks: latest.remarks,
      });
    } else if (latest.status === EMDStatus.SUBMITTED) {
      pendingItems.push({
        tenderId: t.id,
        tenderCode: t.tenderCode,
        workName: t.workName,
        departmentName: t.department.name,
        emdAmount: latest.emdAmount.toString(),
        requiredByDate: t.submissionLastDate,
        pendingReason: "Awaiting department acknowledgement",
        responsiblePerson: latest.responsibleUser?.name ?? null,
        currentStatus: latest.status,
        daysRemaining: days,
        urgency,
        remarks: latest.remarks,
      });
    }
  }

  return pendingItems;
}
