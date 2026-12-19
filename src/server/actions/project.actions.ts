"use server";

import { revalidatePath } from "next/cache";
import { requireAnyPermission, requirePermission } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { createBill, recordPayment } from "@/server/services/finance.service";
import {
  initiateExecutionFromWorkOrder,
  updateExecutionProgress,
  updateFinalClosure,
  upsertThreeAActivity,
  upsertWorkOrder,
} from "@/server/services/project.service";
import {
  billSchema,
  closureUpdateSchema,
  executionSchema,
  paymentSchema,
  threeAActivitySchema,
  workOrderSchema,
} from "@/server/validators/schemas";

export async function upsertWorkOrderAction(id: string | null, input: unknown) {
  try {
    const ctx = await requirePermission(PERMISSIONS.WORK_ORDER_MANAGE);
    const parsed = workOrderSchema.parse(input);
    const wo = await upsertWorkOrder(id, parsed, ctx.userId);
    revalidatePath("/work-orders");
    revalidatePath(`/tenders/${parsed.tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const, data: wo };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to save Work Order",
    };
  }
}

export async function initiateExecutionAction(
  workOrderId: string,
  tenderId: string
) {
  try {
    const ctx = await requireAnyPermission([
      PERMISSIONS.EXECUTION_MANAGE,
      PERMISSIONS.WORK_ORDER_MANAGE,
    ]);
    const exec = await initiateExecutionFromWorkOrder(workOrderId, ctx.userId);
    revalidatePath("/work-orders");
    revalidatePath("/execution");
    revalidatePath("/closure");
    revalidatePath(`/tenders/${tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const, data: exec };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error ? err.message : "Failed to initiate execution",
    };
  }
}

export async function updateExecutionAction(
  executionId: string,
  tenderId: string,
  input: unknown
) {
  try {
    const ctx = await requirePermission(PERMISSIONS.EXECUTION_MANAGE);
    const parsed = executionSchema.partial().parse(input);
    const progressNote =
      typeof input === "object" &&
      input !== null &&
      "progressNote" in input &&
      typeof (input as { progressNote?: unknown }).progressNote === "string"
        ? (input as { progressNote: string }).progressNote
        : undefined;
    const exec = await updateExecutionProgress(
      executionId,
      { ...parsed, progressNote },
      ctx.userId
    );
    revalidatePath("/execution");
    revalidatePath(`/tenders/${tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const, data: exec };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error ? err.message : "Failed to update execution",
    };
  }
}

export async function upsertThreeAAction(id: string | null, input: unknown) {
  try {
    const ctx = await requirePermission(PERMISSIONS.THREE_A_MANAGE);
    const parsed = threeAActivitySchema.parse(input);
    const record = await upsertThreeAActivity(id, parsed, ctx.userId);
    revalidatePath("/three-a");
    revalidatePath(`/tenders/${parsed.tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const, data: record };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error ? err.message : "Failed to save 3A activity",
    };
  }
}

export async function createBillAction(input: unknown) {
  try {
    const ctx = await requirePermission(PERMISSIONS.BILL_MANAGE);
    const parsed = billSchema.parse(input);
    const bill = await createBill(parsed, ctx.userId);
    revalidatePath("/bills");
    revalidatePath("/execution");
    revalidatePath(`/tenders/${parsed.tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const, data: bill };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to create bill",
    };
  }
}

export async function recordPaymentAction(tenderId: string, input: unknown) {
  try {
    const ctx = await requirePermission(PERMISSIONS.PAYMENT_RECORD);
    const parsed = paymentSchema.parse(input);
    const payment = await recordPayment(parsed, ctx.userId);
    revalidatePath("/bills");
    revalidatePath("/execution");
    revalidatePath("/closure");
    revalidatePath(`/tenders/${tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const, data: payment };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to record payment",
    };
  }
}

export async function updateClosureAction(
  closureId: string,
  tenderId: string,
  input: unknown
) {
  try {
    const ctx = await requireAnyPermission([
      PERMISSIONS.CLOSURE_PREPARE,
      PERMISSIONS.CLOSURE_APPROVE,
    ]);
    const parsed = closureUpdateSchema.parse(input);
    const canApprove = ctx.permissions.has(PERMISSIONS.CLOSURE_APPROVE);
    const closure = await updateFinalClosure(
      closureId,
      parsed,
      ctx.userId,
      canApprove
    );
    revalidatePath("/closure");
    revalidatePath("/execution");
    revalidatePath(`/tenders/${tenderId}`);
    revalidatePath("/dashboard");
    return { ok: true as const, data: closure };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to update closure",
    };
  }
}
