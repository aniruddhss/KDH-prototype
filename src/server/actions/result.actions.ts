"use server";

import { revalidatePath } from "next/cache";
import { requireAnyPermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { recordTenderResult } from "@/server/services/result.service";
import { tenderResultSchema } from "@/server/validators/schemas";

export async function recordResultAction(input: unknown) {
  try {
    const ctx = await requireAnyPermission([
      PERMISSIONS.RESULT_RECORD,
      PERMISSIONS.RESULT_MODIFY,
    ]);
    const parsed = tenderResultSchema.parse(input);
    const outcome = await recordTenderResult(parsed, ctx.userId);
    revalidatePath("/results");
    revalidatePath("/tenders");
    revalidatePath(`/tenders/${parsed.tenderId}`);
    revalidatePath("/emd-release");
    revalidatePath("/security-deposits");
    revalidatePath("/work-orders");
    revalidatePath("/dashboard");
    return { ok: true as const, data: outcome };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to record tender result",
    };
  }
}
