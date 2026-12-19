import { describe, it, expect } from "vitest";
import {
  createTenderSchema,
  paymentSchema,
  tenderResultSchema,
} from "@/server/validators/schemas";

describe("Zod Domain Validators", () => {
  it("validates mandatory tender fields", () => {
    const valid = createTenderSchema.safeParse({
      departmentId: "550e8400-e29b-41d4-a716-446655440000",
      workName: "Construction of Approach Road",
      estimatedAmount: 2500000,
      emdAmount: 50000,
      submissionLastDate: "2026-12-30",
    });
    expect(valid.success).toBe(true);

    const invalid = createTenderSchema.safeParse({
      departmentId: "not-a-uuid",
      workName: "",
      estimatedAmount: -100,
      submissionLastDate: "2026-12-30",
    });
    expect(invalid.success).toBe(false);
  });

  it("rejects non-positive payment amounts", () => {
    const res = paymentSchema.safeParse({
      billId: "550e8400-e29b-41d4-a716-446655440000",
      paymentDate: "2026-12-18",
      amountReceived: 0,
      paymentMode: "NEFT",
    });
    expect(res.success).toBe(false);
  });

  it("validates tender result rank and final result enums", () => {
    const res = tenderResultSchema.safeParse({
      tenderId: "550e8400-e29b-41d4-a716-446655440000",
      ourRank: "L1",
      finalResult: "L1",
      resultDate: "2026-12-18",
    });
    expect(res.success).toBe(true);
  });
});
