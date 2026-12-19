import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

type DbClient = Prisma.TransactionClient | typeof prisma;

/**
 * Atomically generates a permanent, unique Tender ID in format KDH-YYYY-NNNN.
 * Uses PostgreSQL row-level upsert + atomic increment on TenderSequence.
 */
export async function generateTenderCode(
  db: DbClient,
  year: number = new Date().getFullYear()
): Promise<string> {
  const seq = await db.tenderSequence.upsert({
    where: { year },
    update: {
      lastNumber: {
        increment: 1,
      },
    },
    create: {
      year,
      lastNumber: 1,
    },
  });

  const padded = String(seq.lastNumber).padStart(4, "0");
  return `KDH-${year}-${padded}`;
}

/**
 * Generates a unique human-readable sub-record code (e.g. EMD-2026-A1B2C3).
 */
export function generateSubRecordCode(prefix: string): string {
  const year = new Date().getFullYear();
  const rand = crypto.randomUUID().slice(0, 6).toUpperCase();
  return `${prefix}-${year}-${rand}`;
}
