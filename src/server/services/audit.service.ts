import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export interface AuditEntryInput {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  tenderId?: string | null;
  previousValues?: unknown;
  newValues?: unknown;
  ipAddress?: string | null;
}

type DbClient = Prisma.TransactionClient | typeof prisma;

/**
 * Append-only audit log writer. Can participate in an existing DB transaction.
 */
export async function writeAuditLog(
  entry: AuditEntryInput,
  db: DbClient = prisma
): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: entry.userId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      tenderId: entry.tenderId ?? null,
      previousValues:
        entry.previousValues !== undefined
          ? (entry.previousValues as Prisma.InputJsonValue)
          : undefined,
      newValues:
        entry.newValues !== undefined
          ? (entry.newValues as Prisma.InputJsonValue)
          : undefined,
      ipAddress: entry.ipAddress ?? null,
    },
  });
}
