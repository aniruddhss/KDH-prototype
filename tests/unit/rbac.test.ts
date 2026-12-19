import { describe, it, expect } from "vitest";
import {
  computePermissionsForRoles,
  computePermissionsForUser,
  PERMISSIONS,
  SHEET_PERMISSION_GROUPS,
} from "@/server/permissions/rbac";

describe("RBAC Permission Matrix", () => {
  it("grants full permissions to ADMIN and HEAD", () => {
    for (const role of ["ADMIN", "HEAD"] as const) {
      const perms = computePermissionsForRoles([role]);
      for (const p of Object.values(PERMISSIONS)) {
        expect(perms.has(p)).toBe(true);
      }
    }
  });

  it("restricts TENDER_DEPT from recording payments or managing users", () => {
    const perms = computePermissionsForRoles(["TENDER_DEPT"]);
    expect(perms.has(PERMISSIONS.TENDER_CREATE)).toBe(true);
    expect(perms.has(PERMISSIONS.EMD_MANAGE)).toBe(true);
    expect(perms.has(PERMISSIONS.RESULT_RECORD)).toBe(true);
    expect(perms.has(PERMISSIONS.PAYMENT_RECORD)).toBe(false);
    expect(perms.has(PERMISSIONS.USER_MANAGE)).toBe(false);
    expect(perms.has(PERMISSIONS.CLOSURE_APPROVE)).toBe(false);
  });

  it("grants ACCOUNTS_FINANCE billing and payment permissions without tender creation", () => {
    const perms = computePermissionsForRoles(["ACCOUNTS_FINANCE"]);
    expect(perms.has(PERMISSIONS.PAYMENT_RECORD)).toBe(true);
    expect(perms.has(PERMISSIONS.SD_MANAGE)).toBe(true);
    expect(perms.has(PERMISSIONS.EMD_RELEASE_MANAGE)).toBe(true);
    expect(perms.has(PERMISSIONS.TENDER_CREATE)).toBe(false);
    expect(perms.has(PERMISSIONS.USER_MANAGE)).toBe(false);
  });

  it("grants PROJECT_EXECUTION work order and execution permissions without financial edits", () => {
    const perms = computePermissionsForRoles(["PROJECT_EXECUTION"]);
    expect(perms.has(PERMISSIONS.WORK_ORDER_MANAGE)).toBe(true);
    expect(perms.has(PERMISSIONS.THREE_A_MANAGE)).toBe(true);
    expect(perms.has(PERMISSIONS.EXECUTION_MANAGE)).toBe(true);
    expect(perms.has(PERMISSIONS.PAYMENT_RECORD)).toBe(false);
    expect(perms.has(PERMISSIONS.CLOSURE_APPROVE)).toBe(false);
  });

  it("allows MANAGEMENT to approve closure and view confidential docs", () => {
    const perms = computePermissionsForRoles(["MANAGEMENT"]);
    expect(perms.has(PERMISSIONS.CLOSURE_APPROVE)).toBe(true);
    expect(perms.has(PERMISSIONS.DOCUMENT_CONFIDENTIAL)).toBe(true);
    expect(perms.has(PERMISSIONS.USER_MANAGE)).toBe(false);
  });

  it("supports per-employee sheet permission overrides on top of base roles", () => {
    const perms = computePermissionsForUser(
      ["TENDER_DEPT"],
      [
        { code: PERMISSIONS.WORK_ORDER_VIEW, granted: true },
        { code: PERMISSIONS.TENDER_EDIT, granted: false },
      ]
    );
    expect(perms.has(PERMISSIONS.TENDER_CREATE)).toBe(true);
    expect(perms.has(PERMISSIONS.WORK_ORDER_VIEW)).toBe(true);
    expect(perms.has(PERMISSIONS.TENDER_EDIT)).toBe(false);
    expect(SHEET_PERMISSION_GROUPS.length).toBeGreaterThanOrEqual(13);
  });
});
