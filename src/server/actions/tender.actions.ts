"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import {
  archiveTender,
  createTender,
  updateTender,
} from "@/server/services/tender.service";
import {
  createTenderSchema,
  updateTenderSchema,
} from "@/server/validators/schemas";

export async function createTenderAction(input: unknown) {
  try {
    const ctx = await requirePermission(PERMISSIONS.TENDER_CREATE);
    const parsed = createTenderSchema.parse(input);
    const tender = await createTender(parsed, ctx.userId);
    revalidatePath("/tenders");
    revalidatePath("/dashboard");
    revalidatePath("/emd");
    return { ok: true as const, data: tender };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to create tender",
    };
  }
}

export async function updateTenderAction(tenderId: string, input: unknown) {
  try {
    const ctx = await requirePermission(PERMISSIONS.TENDER_EDIT);
    const parsed = updateTenderSchema.parse(input);
    const tender = await updateTender(tenderId, parsed, ctx.userId);
    revalidatePath("/tenders");
    revalidatePath(`/tenders/${tenderId}`);
    revalidatePath("/dashboard");
    revalidatePath("/emd");
    return { ok: true as const, data: tender };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to update tender",
    };
  }
}

export async function archiveTenderAction(tenderId: string) {
  try {
    const ctx = await requirePermission(PERMISSIONS.TENDER_ARCHIVE);
    await archiveTender(tenderId, ctx.userId);
    revalidatePath("/tenders");
    revalidatePath(`/tenders/${tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to archive tender",
    };
  }
}
