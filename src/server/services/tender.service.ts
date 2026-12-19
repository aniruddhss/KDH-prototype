import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/server/services/audit.service";
import { generateTenderCode } from "@/server/services/sequence.service";
import {
  createTenderSchema,
  updateTenderSchema,
} from "@/server/validators/schemas";
import { Prisma, TenderStatus } from "@prisma/client";
import { z } from "zod";

export type CreateTenderInput = z.infer<typeof createTenderSchema>;
export type UpdateTenderInput = z.infer<typeof updateTenderSchema>;

export interface ListTendersParams {
  search?: string;
  departmentId?: string;
  status?: TenderStatus;
  dateFrom?: Date;
  dateTo?: Date;
  includeArchived?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: "tenderCode" | "submissionLastDate" | "estimatedAmount" | "createdAt";
  sortOrder?: "asc" | "desc";
}

export async function createTender(
  input: CreateTenderInput,
  userId: string,
  ipAddress?: string | null
) {
  const data = createTenderSchema.parse(input);
  const year = new Date().getFullYear();

  return prisma.$transaction(async (tx) => {
    const tenderCode = await generateTenderCode(tx, year);

    const tender = await tx.tender.create({
      data: {
        tenderCode,
        serialNumber: data.serialNumber ?? null,
        tenderNoticeNumber: data.tenderNoticeNumber ?? null,
        departmentId: data.departmentId,
        subDepartment: data.subDepartment ?? null,
        typeOfWork: data.typeOfWork ?? null,
        financialYear: data.financialYear ?? null,
        workName: data.workName,
        estimatedAmount: new Prisma.Decimal(data.estimatedAmount),
        tenderFee: new Prisma.Decimal(data.tenderFee),
        emdAmount: new Prisma.Decimal(data.emdAmount),
        submissionLastDate: data.submissionLastDate,
        submissionLastTime: data.submissionLastTime ?? null,
        physicalSubmissionDate: data.physicalSubmissionDate ?? null,
        physicalSubmissionTime: data.physicalSubmissionTime ?? null,
        courierTrackingId: data.courierTrackingId ?? null,
        courierBookedDate: data.courierBookedDate ?? null,
        courierDeliveryDate: data.courierDeliveryDate ?? null,
        consultant: data.consultant ?? null,
        agency: data.agency ?? null,
        agencyContact: data.agencyContact ?? null,
        status: data.status,
        threeAApplicable: data.threeAApplicable,
        remarks: data.remarks ?? null,
        createdById: userId,
        updatedById: userId,
      },
      include: {
        department: true,
      },
    });

    await writeAuditLog(
      {
        userId,
        action: "TENDER_CREATED",
        entityType: "Tender",
        entityId: tender.id,
        tenderId: tender.id,
        newValues: {
          tenderCode: tender.tenderCode,
          workName: tender.workName,
          estimatedAmount: tender.estimatedAmount.toString(),
          emdAmount: tender.emdAmount.toString(),
          status: tender.status,
        },
        ipAddress,
      },
      tx
    );

    return tender;
  });
}

export async function updateTender(
  tenderId: string,
  input: UpdateTenderInput,
  userId: string,
  ipAddress?: string | null
) {
  const data = updateTenderSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.tender.findUniqueOrThrow({
      where: { id: tenderId },
    });

    const updated = await tx.tender.update({
      where: { id: tenderId },
      data: {
        ...(data.serialNumber !== undefined ? { serialNumber: data.serialNumber } : {}),
        ...(data.tenderNoticeNumber !== undefined ? { tenderNoticeNumber: data.tenderNoticeNumber } : {}),
        ...(data.departmentId !== undefined ? { departmentId: data.departmentId } : {}),
        ...(data.subDepartment !== undefined ? { subDepartment: data.subDepartment } : {}),
        ...(data.typeOfWork !== undefined ? { typeOfWork: data.typeOfWork } : {}),
        ...(data.financialYear !== undefined ? { financialYear: data.financialYear } : {}),
        ...(data.workName !== undefined ? { workName: data.workName } : {}),
        ...(data.estimatedAmount !== undefined
          ? { estimatedAmount: new Prisma.Decimal(data.estimatedAmount) }
          : {}),
        ...(data.tenderFee !== undefined
          ? { tenderFee: new Prisma.Decimal(data.tenderFee) }
          : {}),
        ...(data.emdAmount !== undefined
          ? { emdAmount: new Prisma.Decimal(data.emdAmount) }
          : {}),
        ...(data.submissionLastDate !== undefined
          ? { submissionLastDate: data.submissionLastDate }
          : {}),
        ...(data.submissionLastTime !== undefined
          ? { submissionLastTime: data.submissionLastTime }
          : {}),
        ...(data.physicalSubmissionDate !== undefined
          ? { physicalSubmissionDate: data.physicalSubmissionDate }
          : {}),
        ...(data.physicalSubmissionTime !== undefined
          ? { physicalSubmissionTime: data.physicalSubmissionTime }
          : {}),
        ...(data.courierTrackingId !== undefined ? { courierTrackingId: data.courierTrackingId } : {}),
        ...(data.courierBookedDate !== undefined ? { courierBookedDate: data.courierBookedDate } : {}),
        ...(data.courierDeliveryDate !== undefined ? { courierDeliveryDate: data.courierDeliveryDate } : {}),
        ...(data.consultant !== undefined ? { consultant: data.consultant } : {}),
        ...(data.agency !== undefined ? { agency: data.agency } : {}),
        ...(data.agencyContact !== undefined ? { agencyContact: data.agencyContact } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.threeAApplicable !== undefined
          ? { threeAApplicable: data.threeAApplicable }
          : {}),
        ...(data.remarks !== undefined ? { remarks: data.remarks } : {}),
        updatedById: userId,
      },
      include: {
        department: true,
      },
    });

    await writeAuditLog(
      {
        userId,
        action: "TENDER_UPDATED",
        entityType: "Tender",
        entityId: tenderId,
        tenderId,
        previousValues: {
          workName: existing.workName,
          estimatedAmount: existing.estimatedAmount.toString(),
          emdAmount: existing.emdAmount.toString(),
          status: existing.status,
          threeAApplicable: existing.threeAApplicable,
        },
        newValues: {
          workName: updated.workName,
          estimatedAmount: updated.estimatedAmount.toString(),
          emdAmount: updated.emdAmount.toString(),
          status: updated.status,
          threeAApplicable: updated.threeAApplicable,
        },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}

export async function archiveTender(
  tenderId: string,
  userId: string,
  ipAddress?: string | null
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.tender.findUniqueOrThrow({
      where: { id: tenderId },
    });

    const updated = await tx.tender.update({
      where: { id: tenderId },
      data: {
        isArchived: true,
        status: TenderStatus.ARCHIVED,
        updatedById: userId,
      },
    });

    await writeAuditLog(
      {
        userId,
        action: "TENDER_ARCHIVED",
        entityType: "Tender",
        entityId: tenderId,
        tenderId,
        previousValues: { isArchived: existing.isArchived, status: existing.status },
        newValues: { isArchived: true, status: TenderStatus.ARCHIVED },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}

export async function listTenders(params: ListTendersParams) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const skip = (page - 1) * pageSize;

  const where: Prisma.TenderWhereInput = {
    ...(params.includeArchived ? {} : { isArchived: false }),
    ...(params.departmentId ? { departmentId: params.departmentId } : {}),
    ...(params.status ? { status: params.status } : {}),
    ...(params.dateFrom || params.dateTo
      ? {
          submissionLastDate: {
            ...(params.dateFrom ? { gte: params.dateFrom } : {}),
            ...(params.dateTo ? { lte: params.dateTo } : {}),
          },
        }
      : {}),
    ...(params.search
      ? {
          OR: [
            { tenderCode: { contains: params.search, mode: "insensitive" } },
            { workName: { contains: params.search, mode: "insensitive" } },
            { serialNumber: { contains: params.search, mode: "insensitive" } },
            {
              department: {
                name: { contains: params.search, mode: "insensitive" },
              },
            },
          ],
        }
      : {}),
  };

  const sortField = params.sortBy ?? "createdAt";
  const sortOrder = params.sortOrder ?? "desc";

  const [items, total] = await Promise.all([
    prisma.tender.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: { [sortField]: sortOrder },
      include: {
        department: true,
        results: {
          where: { isCurrent: true },
          take: 1,
        },
        emdRecords: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { status: true },
        },
        emdReleases: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { status: true },
        },
        workOrders: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { status: true },
        },
        executions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { status: true, progressPercentage: true },
        },
        closures: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { status: true },
        },
        _count: {
          select: {
            emdRecords: true,
            workOrders: true,
            executions: true,
          },
        },
      },
    }),
    prisma.tender.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getTenderDetail(tenderIdOrCode: string) {
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      tenderIdOrCode
    );

  return prisma.tender.findFirst({
    where: isUuid ? { id: tenderIdOrCode } : { tenderCode: tenderIdOrCode },
    include: {
      department: true,
      createdBy: { select: { id: true, name: true, email: true } },
      updatedBy: { select: { id: true, name: true, email: true } },
      emdRecords: {
        orderBy: { createdAt: "desc" },
        include: {
          responsibleUser: { select: { id: true, name: true } },
          document: true,
        },
      },
      results: {
        orderBy: { createdAt: "desc" },
        include: {
          recordedBy: { select: { id: true, name: true } },
        },
      },
      emdReleases: {
        orderBy: { createdAt: "desc" },
        include: {
          responsibleUser: { select: { id: true, name: true } },
          document: true,
        },
      },
      securityDeposits: {
        orderBy: { createdAt: "desc" },
        include: {
          responsibleUser: { select: { id: true, name: true } },
          document: true,
        },
      },
      workOrders: {
        orderBy: { createdAt: "desc" },
        include: {
          responsibleUser: { select: { id: true, name: true } },
          document: true,
        },
      },
      threeAActivities: {
        orderBy: { createdAt: "desc" },
        include: {
          responsibleUser: { select: { id: true, name: true } },
          document: true,
        },
      },
      executions: {
        orderBy: { createdAt: "desc" },
        include: {
          responsibleUser: { select: { id: true, name: true } },
          milestones: true,
          progressUpdates: {
            orderBy: { createdAt: "desc" },
            include: { updatedBy: { select: { id: true, name: true } } },
          },
          closures: true,
        },
      },
      bills: {
        orderBy: { billDate: "desc" },
        include: {
          responsibleUser: { select: { id: true, name: true } },
          document: true,
          payments: {
            orderBy: { paymentDate: "desc" },
            include: { recordedBy: { select: { id: true, name: true } } },
          },
        },
      },
      documents: {
        orderBy: { uploadedAt: "desc" },
        include: {
          uploadedBy: { select: { id: true, name: true } },
        },
      },
      auditLogs: {
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });
}
