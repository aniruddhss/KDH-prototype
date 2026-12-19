import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/server/services/audit.service";
import { generateSubRecordCode } from "@/server/services/sequence.service";
import {
  billSchema,
  emdReleaseSchema,
  paymentSchema,
  securityDepositSchema,
} from "@/server/validators/schemas";
import {
  BillPaymentStatus,
  ExecutionBillStatus,
  ExecutionPaymentStatus,
  Prisma,
} from "@prisma/client";
import { z } from "zod";

export async function upsertEMDRelease(
  id: string | null,
  input: z.infer<typeof emdReleaseSchema>,
  userId: string,
  ipAddress?: string | null
) {
  const data = emdReleaseSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    if (id) {
      const existing = await tx.eMDRelease.findUniqueOrThrow({ where: { id } });
      const updated = await tx.eMDRelease.update({
        where: { id },
        data: {
          emdAmount: new Prisma.Decimal(data.emdAmount),
          instrumentDetails: data.instrumentDetails ?? null,
          releaseRequestDate: data.releaseRequestDate ?? null,
          followUpDetails: data.followUpDetails ?? null,
          receivedDate: data.receivedDate ?? null,
          receivedAmount:
            data.receivedAmount !== null && data.receivedAmount !== undefined
              ? new Prisma.Decimal(data.receivedAmount)
              : null,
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
          action: "EMD_RELEASE_UPDATED",
          entityType: "EMDRelease",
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

    const created = await tx.eMDRelease.create({
      data: {
        releaseCode: generateSubRecordCode("REL"),
        tenderId: data.tenderId,
        emdRecordId: data.emdRecordId ?? null,
        emdAmount: new Prisma.Decimal(data.emdAmount),
        instrumentDetails: data.instrumentDetails ?? null,
        releaseRequestDate: data.releaseRequestDate ?? null,
        followUpDetails: data.followUpDetails ?? null,
        receivedDate: data.receivedDate ?? null,
        receivedAmount:
          data.receivedAmount !== null && data.receivedAmount !== undefined
            ? new Prisma.Decimal(data.receivedAmount)
            : null,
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
        action: "EMD_RELEASE_CREATED",
        entityType: "EMDRelease",
        entityId: created.id,
        tenderId: created.tenderId,
        newValues: { releaseCode: created.releaseCode, status: created.status },
        ipAddress,
      },
      tx
    );
    return created;
  });
}

export async function upsertSecurityDeposit(
  id: string | null,
  input: z.infer<typeof securityDepositSchema>,
  userId: string,
  ipAddress?: string | null
) {
  const data = securityDepositSchema.parse(input);
  const kdhInvestment = Math.max(0, data.sdAmount - (data.subContractorAmount ?? 0));

  return prisma.$transaction(async (tx) => {
    if (id) {
      const existing = await tx.securityDeposit.findUniqueOrThrow({ where: { id } });
      const updated = await tx.securityDeposit.update({
        where: { id },
        data: {
          financialYear: data.financialYear ?? null,
          zone: data.zone ?? null,
          sdAmount: new Prisma.Decimal(data.sdAmount),
          sdType: data.sdType,
          bankName: data.bankName ?? null,
          instrumentNumber: data.instrumentNumber ?? null,
          subContractorName: data.subContractorName ?? null,
          subContractorAmount: new Prisma.Decimal(data.subContractorAmount ?? 0),
          kdhInvestmentAmount: new Prisma.Decimal(kdhInvestment),
          stampRequired: data.stampRequired ?? false,
          stampDetails: data.stampDetails ?? null,
          submissionDate: data.submissionDate ?? null,
          validityDate: data.validityDate ?? null,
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
          action: "SD_UPDATED",
          entityType: "SecurityDeposit",
          entityId: id,
          tenderId: existing.tenderId,
          previousValues: { status: existing.status, sdAmount: existing.sdAmount.toString() },
          newValues: { status: updated.status, sdAmount: updated.sdAmount.toString() },
          ipAddress,
        },
        tx
      );
      return updated;
    }

    const created = await tx.securityDeposit.create({
      data: {
        sdCode: generateSubRecordCode("SD"),
        tenderId: data.tenderId,
        financialYear: data.financialYear ?? null,
        zone: data.zone ?? null,
        sdAmount: new Prisma.Decimal(data.sdAmount),
        sdType: data.sdType,
        bankName: data.bankName ?? null,
        instrumentNumber: data.instrumentNumber ?? null,
        subContractorName: data.subContractorName ?? null,
        subContractorAmount: new Prisma.Decimal(data.subContractorAmount ?? 0),
        kdhInvestmentAmount: new Prisma.Decimal(kdhInvestment),
        stampRequired: data.stampRequired ?? false,
        stampDetails: data.stampDetails ?? null,
        submissionDate: data.submissionDate ?? null,
        validityDate: data.validityDate ?? null,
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
        action: "SD_CREATED",
        entityType: "SecurityDeposit",
        entityId: created.id,
        tenderId: created.tenderId,
        newValues: { sdCode: created.sdCode, status: created.status },
        ipAddress,
      },
      tx
    );
    return created;
  });
}

export async function createBill(
  input: z.infer<typeof billSchema>,
  userId: string,
  ipAddress?: string | null
) {
  const data = billSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const execution = await tx.projectExecution.findUniqueOrThrow({
      where: { id: data.executionId },
    });

    const bill = await tx.bill.create({
      data: {
        billCode: generateSubRecordCode("BILL"),
        tenderId: execution.tenderId,
        executionId: execution.id,
        billNumber: data.billNumber,
        billDate: data.billDate,
        billType: data.billType,
        billAmount: new Prisma.Decimal(data.billAmount),
        submissionDate: data.submissionDate ?? null,
        dueDate: data.dueDate ?? null,
        paymentStatus: BillPaymentStatus.UNPAID,
        responsibleUserId: data.responsibleUserId ?? null,
        documentId: data.documentId ?? null,
        remarks: data.remarks ?? null,
        createdById: userId,
        updatedById: userId,
      },
    });

    const nextExecBillStatus =
      data.billType === "FINAL_BILL" ||
      execution.billStatus === ExecutionBillStatus.FINAL_BILLED
        ? ExecutionBillStatus.FINAL_BILLED
        : ExecutionBillStatus.PARTIALLY_BILLED;

    await tx.projectExecution.update({
      where: { id: execution.id },
      data: {
        billStatus: nextExecBillStatus,
        updatedById: userId,
      },
    });

    await writeAuditLog(
      {
        userId,
        action: "BILL_CREATED",
        entityType: "Bill",
        entityId: bill.id,
        tenderId: execution.tenderId,
        newValues: {
          billCode: bill.billCode,
          billNumber: bill.billNumber,
          billAmount: bill.billAmount.toString(),
          billType: bill.billType,
        },
        ipAddress,
      },
      tx
    );

    return bill;
  });
}

/**
 * Append-only payment recording. Never overwrites billAmount.
 * Updates BillPaymentStatus and ProjectExecution.paymentStatus atomically.
 */
export async function recordPayment(
  input: z.infer<typeof paymentSchema>,
  userId: string,
  ipAddress?: string | null
) {
  const data = paymentSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const bill = await tx.bill.findUniqueOrThrow({
      where: { id: data.billId },
      include: {
        payments: { where: { isValid: true } },
      },
    });

    const alreadyPaid = bill.payments.reduce(
      (sum, p) => sum + Number(p.amountReceived),
      0
    );
    const billAmountNum = Number(bill.billAmount);
    const newTotalPaid = alreadyPaid + data.amountReceived;

    if (newTotalPaid > billAmountNum + 0.01) {
      throw new Error(
        `Payment exceeds outstanding balance. Outstanding: ${(
          billAmountNum - alreadyPaid
        ).toFixed(2)}`
      );
    }

    const payment = await tx.payment.create({
      data: {
        paymentCode: generateSubRecordCode("PAY"),
        billId: bill.id,
        tenderId: bill.tenderId,
        paymentDate: data.paymentDate,
        amountReceived: new Prisma.Decimal(data.amountReceived),
        paymentReference: data.paymentReference ?? null,
        paymentMode: data.paymentMode,
        bankReference: data.bankReference ?? null,
        isValid: true,
        recordedById: userId,
        remarks: data.remarks ?? null,
      },
    });

    const nextBillStatus: BillPaymentStatus =
      newTotalPaid >= billAmountNum - 0.01
        ? BillPaymentStatus.PAID
        : BillPaymentStatus.PARTIAL;

    await tx.bill.update({
      where: { id: bill.id },
      data: { paymentStatus: nextBillStatus, updatedById: userId },
    });

    // Recompute execution payment status across all bills of that execution
    const execBills = await tx.bill.findMany({
      where: { executionId: bill.executionId },
      include: { payments: { where: { isValid: true } } },
    });

    let totalBilled = 0;
    let totalReceived = 0;
    for (const b of execBills) {
      totalBilled += Number(b.billAmount);
      totalReceived += b.payments.reduce((s, p) => s + Number(p.amountReceived), 0);
    }

    const execPaymentStatus: ExecutionPaymentStatus =
      totalReceived <= 0
        ? ExecutionPaymentStatus.UNPAID
        : totalReceived >= totalBilled - 0.01
        ? ExecutionPaymentStatus.PAID
        : ExecutionPaymentStatus.PARTIAL;

    await tx.projectExecution.update({
      where: { id: bill.executionId },
      data: { paymentStatus: execPaymentStatus, updatedById: userId },
    });

    await writeAuditLog(
      {
        userId,
        action: "PAYMENT_RECORDED",
        entityType: "Payment",
        entityId: payment.id,
        tenderId: bill.tenderId,
        newValues: {
          paymentCode: payment.paymentCode,
          billId: bill.id,
          amountReceived: payment.amountReceived.toString(),
          nextBillStatus,
        },
        ipAddress,
      },
      tx
    );

    return payment;
  });
}
