import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/server/services/audit.service";
import { generateSubRecordCode } from "@/server/services/sequence.service";
import {
  closureUpdateSchema,
  executionSchema,
  threeAActivitySchema,
  workOrderSchema,
} from "@/server/validators/schemas";
import {
  ChecklistStatus,
  ClosureStatus,
  ExecutionStatus,
  Prisma,
  WorkOrderStatus,
} from "@prisma/client";
import { z } from "zod";

export async function upsertWorkOrder(
  id: string | null,
  input: z.infer<typeof workOrderSchema>,
  userId: string,
  ipAddress?: string | null
) {
  const data = workOrderSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    if (id) {
      const existing = await tx.workOrder.findUniqueOrThrow({ where: { id } });
      const updated = await tx.workOrder.update({
        where: { id },
        data: {
          l1ResultDate: data.l1ResultDate ?? null,
          sdSubmissionDate: data.sdSubmissionDate ?? null,
          expectedWorkOrderDate: data.expectedWorkOrderDate ?? null,
          workOrderNumber: data.workOrderNumber ?? null,
          workOrderReceivedDate: data.workOrderReceivedDate ?? null,
          workOrderAmount:
            data.workOrderAmount !== null && data.workOrderAmount !== undefined
              ? new Prisma.Decimal(data.workOrderAmount)
              : null,
          originalStatus: data.originalStatus,
          photocopyStatus: data.photocopyStatus,
          agency: data.agency ?? null,
          transferredToAnnexure2: data.transferredToAnnexure2,
          transferredToSdSheet: data.transferredToSdSheet,
          verifiedByAdmin: data.verifiedByAdmin,
          status: data.status,
          responsibleUserId: data.responsibleUserId ?? null,
          documentId: data.documentId ?? null,
          remarks: data.remarks ?? null,
          updatedById: userId,
        },
      });
      await writeAuditLog(
        {
          userId,
          action: "WORK_ORDER_UPDATED",
          entityType: "WorkOrder",
          entityId: id,
          tenderId: existing.tenderId,
          previousValues: {
            status: existing.status,
            workOrderNumber: existing.workOrderNumber,
          },
          newValues: {
            status: updated.status,
            workOrderNumber: updated.workOrderNumber,
          },
          ipAddress,
        },
        tx
      );
      return updated;
    }

    const created = await tx.workOrder.create({
      data: {
        woCode: generateSubRecordCode("WO"),
        tenderId: data.tenderId,
        l1ResultDate: data.l1ResultDate ?? null,
        sdSubmissionDate: data.sdSubmissionDate ?? null,
        expectedWorkOrderDate: data.expectedWorkOrderDate ?? null,
        workOrderNumber: data.workOrderNumber ?? null,
        workOrderReceivedDate: data.workOrderReceivedDate ?? null,
        workOrderAmount:
          data.workOrderAmount !== null && data.workOrderAmount !== undefined
            ? new Prisma.Decimal(data.workOrderAmount)
            : null,
        originalStatus: data.originalStatus,
        photocopyStatus: data.photocopyStatus,
        agency: data.agency ?? null,
        transferredToAnnexure2: data.transferredToAnnexure2,
        transferredToSdSheet: data.transferredToSdSheet,
        verifiedByAdmin: data.verifiedByAdmin,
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
        action: "WORK_ORDER_CREATED",
        entityType: "WorkOrder",
        entityId: created.id,
        tenderId: created.tenderId,
        newValues: { woCode: created.woCode, status: created.status },
        ipAddress,
      },
      tx
    );
    return created;
  });
}

export async function initiateExecutionFromWorkOrder(
  workOrderId: string,
  userId: string,
  ipAddress?: string | null
) {
  return prisma.$transaction(async (tx) => {
    const wo = await tx.workOrder.findUniqueOrThrow({
      where: { id: workOrderId },
      include: { executions: true },
    });

    if (wo.status !== WorkOrderStatus.RECEIVED) {
      throw new Error("Work Order must be marked RECEIVED before initiating project execution.");
    }

    if (wo.executions.length > 0) {
      return wo.executions[0];
    }

    const execution = await tx.projectExecution.create({
      data: {
        executionCode: generateSubRecordCode("EXE"),
        tenderId: wo.tenderId,
        workOrderId: wo.id,
        workOrderNumber: wo.workOrderNumber,
        workOrderDate: wo.workOrderReceivedDate,
        workOrderAmount: wo.workOrderAmount ?? new Prisma.Decimal(0),
        status: ExecutionStatus.NOT_STARTED,
        progressPercentage: 0,
        responsibleUserId: wo.responsibleUserId,
        createdById: userId,
        updatedById: userId,
      },
    });

    await tx.finalClosure.create({
      data: {
        closureCode: generateSubRecordCode("CLS"),
        tenderId: wo.tenderId,
        executionId: execution.id,
        status: ClosureStatus.PENDING,
      },
    });

    await writeAuditLog(
      {
        userId,
        action: "EXECUTION_INITIATED",
        entityType: "ProjectExecution",
        entityId: execution.id,
        tenderId: wo.tenderId,
        newValues: {
          executionCode: execution.executionCode,
          workOrderId: wo.id,
        },
        ipAddress,
      },
      tx
    );

    return execution;
  });
}

export async function updateExecutionProgress(
  executionId: string,
  input: Partial<z.infer<typeof executionSchema>> & { progressNote?: string },
  userId: string,
  ipAddress?: string | null
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.projectExecution.findUniqueOrThrow({
      where: { id: executionId },
    });

    const nextStatus = input.status ?? existing.status;
    const nextConfirmed = input.completionConfirmed ?? existing.completionConfirmed;

    if (nextStatus === ExecutionStatus.COMPLETED && !nextConfirmed) {
      throw new Error(
        "Cannot mark work execution as COMPLETED without explicit completion confirmation."
      );
    }

    const updated = await tx.projectExecution.update({
      where: { id: executionId },
      data: {
        ...(input.zone !== undefined ? { zone: input.zone } : {}),
        ...(input.typeOfWork !== undefined ? { typeOfWork: input.typeOfWork } : {}),
        ...(input.society !== undefined ? { society: input.society } : {}),
        ...(input.placeAndState !== undefined ? { placeAndState: input.placeAndState } : {}),
        ...(input.contractNumber !== undefined ? { contractNumber: input.contractNumber } : {}),
        ...(input.stipulatedPeriod !== undefined ? { stipulatedPeriod: input.stipulatedPeriod } : {}),
        ...(input.workCompletedAmount !== undefined
          ? { workCompletedAmount: new Prisma.Decimal(input.workCompletedAmount) }
          : {}),
        ...(input.completedYear3A !== undefined ? { completedYear3A: input.completedYear3A } : {}),
        ...(input.multiplyingFactor !== undefined
          ? { multiplyingFactor: new Prisma.Decimal(input.multiplyingFactor) }
          : {}),
        ...(input.threeADocType !== undefined ? { threeADocType: input.threeADocType } : {}),
        ...(input.woDocType !== undefined ? { woDocType: input.woDocType } : {}),
        ...(input.workStartDate !== undefined ? { workStartDate: input.workStartDate } : {}),
        ...(input.targetCompletionDate !== undefined
          ? { targetCompletionDate: input.targetCompletionDate }
          : {}),
        ...(input.actualCompletionDate !== undefined
          ? { actualCompletionDate: input.actualCompletionDate }
          : {}),
        status: nextStatus,
        ...(input.progressPercentage !== undefined
          ? { progressPercentage: input.progressPercentage }
          : {}),
        completionConfirmed: nextConfirmed,
        ...(input.responsibleUserId !== undefined
          ? { responsibleUserId: input.responsibleUserId }
          : {}),
        ...(input.remarks !== undefined ? { remarks: input.remarks } : {}),
        updatedById: userId,
      },
    });

    if (
      input.progressPercentage !== undefined ||
      input.progressNote
    ) {
      await tx.workProgressUpdate.create({
        data: {
          executionId,
          progressPercentage: updated.progressPercentage,
          notes: input.progressNote ?? null,
          updatedById: userId,
        },
      });
    }

    // Note: Reaching 100% progress does NOT auto-close FinalClosure.
    await writeAuditLog(
      {
        userId,
        action: "EXECUTION_UPDATED",
        entityType: "ProjectExecution",
        entityId: executionId,
        tenderId: existing.tenderId,
        previousValues: {
          status: existing.status,
          progressPercentage: existing.progressPercentage,
        },
        newValues: {
          status: updated.status,
          progressPercentage: updated.progressPercentage,
          completionConfirmed: updated.completionConfirmed,
        },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}

export async function upsertThreeAActivity(
  id: string | null,
  input: z.infer<typeof threeAActivitySchema>,
  userId: string,
  ipAddress?: string | null
) {
  const data = threeAActivitySchema.parse(input);

  return prisma.$transaction(async (tx) => {
    if (id) {
      const existing = await tx.threeAActivity.findUniqueOrThrow({ where: { id } });
      const updated = await tx.threeAActivity.update({
        where: { id },
        data: {
          requiredAction: data.requiredAction,
          threeAAmount:
            data.threeAAmount !== null && data.threeAAmount !== undefined
              ? new Prisma.Decimal(data.threeAAmount)
              : null,
          stage: data.stage ?? null,
          contactPersonName: data.contactPersonName ?? null,
          contactPersonPhone: data.contactPersonPhone ?? null,
          dueDate: data.dueDate ?? null,
          submissionDate: data.submissionDate ?? null,
          pendingWith: data.pendingWith ?? null,
          status: data.status,
          completionDate: data.completionDate ?? null,
          responsibleUserId: data.responsibleUserId ?? null,
          documentId: data.documentId ?? null,
          remarks: data.remarks ?? null,
          updatedById: userId,
        },
      });
      await writeAuditLog(
        {
          userId,
          action: "THREE_A_UPDATED",
          entityType: "ThreeAActivity",
          entityId: id,
          tenderId: existing.tenderId,
          previousValues: { status: existing.status },
          newValues: { status: updated.status },
          ipAddress,
        },
        tx
      );
      return updated;
    }

    const created = await tx.threeAActivity.create({
      data: {
        activityCode: generateSubRecordCode("3A"),
        tenderId: data.tenderId,
        requiredAction: data.requiredAction,
        threeAAmount:
          data.threeAAmount !== null && data.threeAAmount !== undefined
            ? new Prisma.Decimal(data.threeAAmount)
            : null,
        stage: data.stage ?? null,
        contactPersonName: data.contactPersonName ?? null,
        contactPersonPhone: data.contactPersonPhone ?? null,
        dueDate: data.dueDate ?? null,
        submissionDate: data.submissionDate ?? null,
        pendingWith: data.pendingWith ?? null,
        status: data.status,
        completionDate: data.completionDate ?? null,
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
        action: "THREE_A_CREATED",
        entityType: "ThreeAActivity",
        entityId: created.id,
        tenderId: created.tenderId,
        newValues: {
          activityCode: created.activityCode,
          requiredAction: created.requiredAction,
          status: created.status,
        },
        ipAddress,
      },
      tx
    );
    return created;
  });
}

export async function updateFinalClosure(
  closureId: string,
  input: z.infer<typeof closureUpdateSchema>,
  userId: string,
  canApproveClosure: boolean,
  ipAddress?: string | null
) {
  const data = closureUpdateSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.finalClosure.findUniqueOrThrow({
      where: { id: closureId },
      include: {
        execution: {
          include: {
            bills: {
              include: { payments: { where: { isValid: true } } },
            },
          },
        },
      },
    });

    // Compute live outstanding payment
    let totalBilled = 0;
    let totalPaid = 0;
    for (const b of existing.execution.bills) {
      totalBilled += Number(b.billAmount);
      totalPaid += b.payments.reduce((s, p) => s + Number(p.amountReceived), 0);
    }
    const outstanding = Math.max(0, totalBilled - totalPaid);

    if (data.status === ClosureStatus.CLOSED) {
      if (!canApproveClosure) {
        throw new Error("Only authorised Management or Admin users can approve final closure.");
      }
      const checklistOk =
        (data.completionCertStatus === ChecklistStatus.VERIFIED ||
          data.completionCertStatus === ChecklistStatus.NOT_APPLICABLE) &&
        (data.finalBillStatus === ChecklistStatus.VERIFIED ||
          data.finalBillStatus === ChecklistStatus.NOT_APPLICABLE) &&
        (data.sdReleaseStatus === ChecklistStatus.VERIFIED ||
          data.sdReleaseStatus === ChecklistStatus.NOT_APPLICABLE) &&
        (data.documentCompletionStatus === ChecklistStatus.VERIFIED ||
          data.documentCompletionStatus === ChecklistStatus.NOT_APPLICABLE);

      if (!checklistOk) {
        throw new Error(
          "All closure checklist items must be VERIFIED (or NOT_APPLICABLE) before closing."
        );
      }

      if (outstanding > 0.01) {
        throw new Error(
          `Cannot close project while outstanding payment remains (${outstanding.toFixed(2)}).`
        );
      }
    }

    const updated = await tx.finalClosure.update({
      where: { id: closureId },
      data: {
        workCompletionDate: data.workCompletionDate ?? null,
        completionCertStatus: data.completionCertStatus,
        finalBillStatus: data.finalBillStatus,
        outstandingPayment: new Prisma.Decimal(outstanding),
        sdReleaseStatus: data.sdReleaseStatus,
        documentCompletionStatus: data.documentCompletionStatus,
        status: data.status,
        closureDate: data.status === ClosureStatus.CLOSED ? new Date() : null,
        closedById: data.status === ClosureStatus.CLOSED ? userId : null,
        remarks: data.remarks ?? null,
      },
    });

    if (data.status === ClosureStatus.CLOSED) {
      await tx.projectExecution.update({
        where: { id: existing.executionId },
        data: { status: ExecutionStatus.CLOSED, updatedById: userId },
      });
    }

    await writeAuditLog(
      {
        userId,
        action:
          data.status === ClosureStatus.CLOSED
            ? "FINAL_CLOSURE_APPROVED"
            : "FINAL_CLOSURE_UPDATED",
        entityType: "FinalClosure",
        entityId: closureId,
        tenderId: existing.tenderId,
        previousValues: { status: existing.status },
        newValues: {
          status: updated.status,
          outstandingPayment: outstanding.toString(),
        },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}
