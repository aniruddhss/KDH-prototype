import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/server/services/audit.service";
import { generateSubRecordCode } from "@/server/services/sequence.service";
import { tenderResultSchema } from "@/server/validators/schemas";
import {
  EMDReleaseStatus,
  FinalResultStatus,
  Prisma,
  SDStatus,
  SDType,
  TenderStatus,
  WorkOrderStatus,
} from "@prisma/client";
import { z } from "zod";

export type RecordTenderResultInput = z.infer<typeof tenderResultSchema>;

/**
 * Records a tender result and triggers the conditional L1 / Non-L1 workflow
 * inside a single atomic database transaction.
 *
 * - L1: initiates SecurityDeposit (PENDING) and WorkOrder (AWAITED) if not already present.
 * - Non-L1 (L2, L3, UNSUCCESSFUL): initiates EMDRelease (NOT_REQUESTED) if not already present.
 * - Never duplicates downstream records on re-save.
 * - Flags `requiresAdminReview` if result flips after downstream records already exist,
 *   and never deletes existing financial records.
 */
export async function recordTenderResult(
  input: RecordTenderResultInput,
  userId: string,
  ipAddress?: string | null
) {
  const data = tenderResultSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const tender = await tx.tender.findUniqueOrThrow({
      where: { id: data.tenderId },
      include: {
        results: { where: { isCurrent: true } },
        securityDeposits: true,
        workOrders: true,
        emdReleases: true,
        emdRecords: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    const previousCurrent = tender.results[0] ?? null;
    const isL1 = data.finalResult === FinalResultStatus.L1;
    const isNonL1 =
      data.finalResult === FinalResultStatus.L2 ||
      data.finalResult === FinalResultStatus.L3 ||
      data.finalResult === FinalResultStatus.UNSUCCESSFUL;

    let requiresAdminReview = false;
    if (previousCurrent && previousCurrent.finalResult !== data.finalResult) {
      const hasDownstream =
        tender.securityDeposits.length > 0 ||
        tender.workOrders.length > 0 ||
        tender.emdReleases.length > 0;
      if (hasDownstream) {
        requiresAdminReview = true;
      }
    }

    // Mark any prior current result as non-current (retain full history)
    if (previousCurrent) {
      await tx.tenderResult.updateMany({
        where: { tenderId: tender.id, isCurrent: true },
        data: { isCurrent: false },
      });
    }

    const resultRecord = await tx.tenderResult.create({
      data: {
        tenderId: tender.id,
        ourQuotedAmount:
          data.ourQuotedAmount !== null && data.ourQuotedAmount !== undefined
            ? new Prisma.Decimal(data.ourQuotedAmount)
            : null,
        ourRank: data.ourRank,
        l1BidderName: data.l1BidderName ?? null,
        l1QuotedAmount:
          data.l1QuotedAmount !== null && data.l1QuotedAmount !== undefined
            ? new Prisma.Decimal(data.l1QuotedAmount)
            : null,
        l2Agency: data.l2Agency ?? null,
        l2Rate:
          data.l2Rate !== null && data.l2Rate !== undefined
            ? new Prisma.Decimal(data.l2Rate)
            : null,
        l3Rate:
          data.l3Rate !== null && data.l3Rate !== undefined
            ? new Prisma.Decimal(data.l3Rate)
            : null,
        quotedBy: data.quotedBy ?? null,
        officerName: data.officerName ?? null,
        officerNumber: data.officerNumber ?? null,
        resultDate: data.resultDate,
        finalResult: data.finalResult,
        isCurrent: true,
        requiresAdminReview,
        remarks: data.remarks ?? null,
        recordedById: userId,
      },
    });

    // Update Tender status
    let nextTenderStatus: TenderStatus = tender.status;
    if (isL1) {
      nextTenderStatus = TenderStatus.L1;
    } else if (isNonL1) {
      nextTenderStatus = TenderStatus.NON_L1;
    } else if (data.finalResult === FinalResultStatus.CANCELLED) {
      nextTenderStatus = TenderStatus.CANCELLED;
    } else if (data.finalResult === FinalResultStatus.AWAITED) {
      nextTenderStatus = TenderStatus.UNDER_EVALUATION;
    }

    await tx.tender.update({
      where: { id: tender.id },
      data: { status: nextTenderStatus, updatedById: userId },
    });

    // Conditional Workflow Initiation (Idempotent: never create duplicates)
    const initiatedWorkflows: string[] = [];

    if (isL1) {
      if (tender.securityDeposits.length === 0) {
        await tx.securityDeposit.create({
          data: {
            sdCode: generateSubRecordCode("SD"),
            tenderId: tender.id,
            sdAmount: new Prisma.Decimal(0),
            sdType: SDType.BG,
            status: SDStatus.PENDING,
            remarks: "Auto-initiated on L1 tender result.",
            createdById: userId,
            updatedById: userId,
          },
        });
        initiatedWorkflows.push("SECURITY_DEPOSIT");
      }

      if (tender.workOrders.length === 0) {
        await tx.workOrder.create({
          data: {
            woCode: generateSubRecordCode("WO"),
            tenderId: tender.id,
            l1ResultDate: data.resultDate,
            workOrderAmount:
              data.ourQuotedAmount !== null && data.ourQuotedAmount !== undefined
                ? new Prisma.Decimal(data.ourQuotedAmount)
                : tender.estimatedAmount,
            status: WorkOrderStatus.AWAITED,
            remarks: "Auto-initiated on L1 tender result.",
            createdById: userId,
            updatedById: userId,
          },
        });
        initiatedWorkflows.push("WORK_ORDER");
      }
    } else if (isNonL1) {
      if (tender.emdReleases.length === 0 && Number(tender.emdAmount) > 0) {
        const latestEmd = tender.emdRecords[0];
        const instrumentDetails = latestEmd
          ? [latestEmd.emdType, latestEmd.bankName, latestEmd.instrumentNumber]
              .filter(Boolean)
              .join(" - ")
          : null;

        await tx.eMDRelease.create({
          data: {
            releaseCode: generateSubRecordCode("REL"),
            tenderId: tender.id,
            emdRecordId: latestEmd?.id ?? null,
            emdAmount: latestEmd?.emdAmount ?? tender.emdAmount,
            instrumentDetails,
            status: EMDReleaseStatus.NOT_REQUESTED,
            remarks: "Auto-initiated on Non-L1 tender result.",
            createdById: userId,
            updatedById: userId,
          },
        });
        initiatedWorkflows.push("EMD_RELEASE");
      }
    }

    await writeAuditLog(
      {
        userId,
        action: previousCurrent ? "RESULT_UPDATED" : "RESULT_RECORDED",
        entityType: "TenderResult",
        entityId: resultRecord.id,
        tenderId: tender.id,
        previousValues: previousCurrent
          ? {
              finalResult: previousCurrent.finalResult,
              ourRank: previousCurrent.ourRank,
            }
          : null,
        newValues: {
          finalResult: resultRecord.finalResult,
          ourRank: resultRecord.ourRank,
          requiresAdminReview,
          initiatedWorkflows,
        },
        ipAddress,
      },
      tx
    );

    return {
      result: resultRecord,
      initiatedWorkflows,
      requiresAdminReview,
    };
  });
}
