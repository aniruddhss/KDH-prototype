"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import {
  createEMDRecord,
  updateEMDRecord,
} from "@/server/services/emd.service";
import {
  upsertEMDRelease,
  upsertSecurityDeposit,
} from "@/server/services/finance.service";
import {
  emdRecordSchema,
  emdReleaseSchema,
  securityDepositSchema,
} from "@/server/validators/schemas";

export async function createEMDAction(input: unknown) {
  try {
    const ctx = await requirePermission(PERMISSIONS.EMD_MANAGE);
    const parsed = emdRecordSchema.parse(input);
    const record = await createEMDRecord(parsed, ctx.userId);
    revalidatePath("/emd");
    revalidatePath(`/tenders/${parsed.tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const, data: record };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to create EMD record",
    };
  }
}

export async function updateEMDAction(
  emdId: string,
  tenderId: string,
  input: unknown
) {
  try {
    const ctx = await requirePermission(PERMISSIONS.EMD_MANAGE);
    const parsed = emdRecordSchema.partial().parse(input);
    const record = await updateEMDRecord(emdId, parsed, ctx.userId);
    revalidatePath("/emd");
    revalidatePath(`/tenders/${tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const, data: record };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to update EMD record",
    };
  }
}

export async function upsertEMDReleaseAction(id: string | null, input: unknown) {
  try {
    const ctx = await requirePermission(PERMISSIONS.EMD_RELEASE_MANAGE);
    const parsed = emdReleaseSchema.parse(input);
    const record = await upsertEMDRelease(id, parsed, ctx.userId);
    revalidatePath("/emd-release");
    revalidatePath(`/tenders/${parsed.tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const, data: record };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to save EMD release",
    };
  }
}

export async function upsertSDAction(id: string | null, input: unknown) {
  try {
    const ctx = await requirePermission(PERMISSIONS.SD_MANAGE);
    const parsed = securityDepositSchema.parse(input);
    const record = await upsertSecurityDeposit(id, parsed, ctx.userId);
    revalidatePath("/security-deposits");
    revalidatePath(`/tenders/${parsed.tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const, data: record };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to save Security Deposit",
    };
  }
}
