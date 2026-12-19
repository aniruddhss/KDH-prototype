import { RoleCode } from "@prisma/client";

export const PERMISSIONS = {
  // Dashboard & Reports
  DASHBOARD_VIEW: "dashboard:view",
  REPORTS_VIEW: "reports:view",
  REPORTS_EXPORT: "reports:export",

  // Tenders
  TENDER_VIEW: "tender:view",
  TENDER_CREATE: "tender:create",
  TENDER_EDIT: "tender:edit",
  TENDER_ARCHIVE: "tender:archive",

  // EMD
  EMD_VIEW: "emd:view",
  EMD_MANAGE: "emd:manage",

  // Results
  RESULT_VIEW: "result:view",
  RESULT_RECORD: "result:record",
  RESULT_MODIFY: "result:modify",

  // EMD Release
  EMD_RELEASE_VIEW: "emd_release:view",
  EMD_RELEASE_MANAGE: "emd_release:manage",

  // Security Deposit
  SD_VIEW: "sd:view",
  SD_MANAGE: "sd:manage",

  // Work Orders
  WORK_ORDER_VIEW: "work_order:view",
  WORK_ORDER_MANAGE: "work_order:manage",

  // 3A
  THREE_A_VIEW: "three_a:view",
  THREE_A_MANAGE: "three_a:manage",
  THREE_A_CONFIGURE: "three_a:configure",

  // Execution
  EXECUTION_VIEW: "execution:view",
  EXECUTION_MANAGE: "execution:manage",

  // Billing & Payments
  BILL_VIEW: "bill:view",
  BILL_MANAGE: "bill:manage",
  PAYMENT_RECORD: "payment:record",

  // Closure
  CLOSURE_VIEW: "closure:view",
  CLOSURE_PREPARE: "closure:prepare",
  CLOSURE_APPROVE: "closure:approve",

  // Documents
  DOCUMENT_VIEW: "document:view",
  DOCUMENT_UPLOAD: "document:upload",
  DOCUMENT_CONFIDENTIAL: "document:confidential",

  // Admin
  USER_MANAGE: "user:manage",
  AUDIT_VIEW: "audit:view",
  SETTINGS_MANAGE: "settings:manage",
  IMPORT_MANAGE: "import:manage",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_PERMISSION_MAP: Record<RoleCode, PermissionCode[]> = {
  ADMIN: Object.values(PERMISSIONS),
  HEAD: Object.values(PERMISSIONS),
  MANAGEMENT: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.REPORTS_EXPORT,
    PERMISSIONS.TENDER_VIEW,
    PERMISSIONS.TENDER_CREATE,
    PERMISSIONS.TENDER_EDIT,
    PERMISSIONS.EMD_VIEW,
    PERMISSIONS.RESULT_VIEW,
    PERMISSIONS.RESULT_MODIFY,
    PERMISSIONS.EMD_RELEASE_VIEW,
    PERMISSIONS.SD_VIEW,
    PERMISSIONS.WORK_ORDER_VIEW,
    PERMISSIONS.THREE_A_VIEW,
    PERMISSIONS.THREE_A_CONFIGURE,
    PERMISSIONS.EXECUTION_VIEW,
    PERMISSIONS.BILL_VIEW,
    PERMISSIONS.CLOSURE_VIEW,
    PERMISSIONS.CLOSURE_APPROVE,
    PERMISSIONS.DOCUMENT_VIEW,
    PERMISSIONS.DOCUMENT_CONFIDENTIAL,
    PERMISSIONS.AUDIT_VIEW,
  ],
  TENDER_DEPT: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.TENDER_VIEW,
    PERMISSIONS.TENDER_CREATE,
    PERMISSIONS.TENDER_EDIT,
    PERMISSIONS.EMD_VIEW,
    PERMISSIONS.EMD_MANAGE,
    PERMISSIONS.RESULT_VIEW,
    PERMISSIONS.RESULT_RECORD,
    PERMISSIONS.DOCUMENT_VIEW,
    PERMISSIONS.DOCUMENT_UPLOAD,
  ],
  ACCOUNTS_FINANCE: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.REPORTS_EXPORT,
    PERMISSIONS.TENDER_VIEW,
    PERMISSIONS.EMD_VIEW,
    PERMISSIONS.EMD_RELEASE_VIEW,
    PERMISSIONS.EMD_RELEASE_MANAGE,
    PERMISSIONS.SD_VIEW,
    PERMISSIONS.SD_MANAGE,
    PERMISSIONS.BILL_VIEW,
    PERMISSIONS.BILL_MANAGE,
    PERMISSIONS.PAYMENT_RECORD,
    PERMISSIONS.CLOSURE_VIEW,
    PERMISSIONS.DOCUMENT_VIEW,
    PERMISSIONS.DOCUMENT_UPLOAD,
    PERMISSIONS.DOCUMENT_CONFIDENTIAL,
  ],
  PROJECT_EXECUTION: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.TENDER_VIEW,
    PERMISSIONS.WORK_ORDER_VIEW,
    PERMISSIONS.WORK_ORDER_MANAGE,
    PERMISSIONS.THREE_A_VIEW,
    PERMISSIONS.THREE_A_MANAGE,
    PERMISSIONS.EXECUTION_VIEW,
    PERMISSIONS.EXECUTION_MANAGE,
    PERMISSIONS.CLOSURE_VIEW,
    PERMISSIONS.CLOSURE_PREPARE,
    PERMISSIONS.DOCUMENT_VIEW,
    PERMISSIONS.DOCUMENT_UPLOAD,
  ],
};

export function computePermissionsForRoles(roles: RoleCode[]): Set<PermissionCode> {
  const perms = new Set<PermissionCode>();
  for (const role of roles) {
    const list = ROLE_PERMISSION_MAP[role] ?? [];
    for (const p of list) {
      perms.add(p);
    }
  }
  return perms;
}

export function computePermissionsForUser(
  roles: RoleCode[],
  overrides: { code: string; granted: boolean }[] = []
): Set<PermissionCode> {
  const perms = computePermissionsForRoles(roles);
  for (const ov of overrides) {
    const code = ov.code as PermissionCode;
    if (ov.granted) {
      perms.add(code);
    } else {
      perms.delete(code);
    }
  }
  return perms;
}

export interface SheetPermissionGroup {
  sheetCode: string;
  sheetName: string;
  description: string;
  viewPermission: PermissionCode;
  managePermissions: PermissionCode[];
}

/**
 * Maps each KDH workflow sheet (from KDH Project Workflow & Roadmap)
 * to its View and Edit/Manage permissions for per-employee allotment.
 */
export const SHEET_PERMISSION_GROUPS: SheetPermissionGroup[] = [
  {
    sheetCode: "00",
    sheetName: "Management Dashboard",
    description: "Live KPIs, financial summary & pending alerts",
    viewPermission: PERMISSIONS.DASHBOARD_VIEW,
    managePermissions: [],
  },
  {
    sheetCode: "01",
    sheetName: "01. To Do Tender List",
    description: "Master tender entry, edit & archive",
    viewPermission: PERMISSIONS.TENDER_VIEW,
    managePermissions: [
      PERMISSIONS.TENDER_CREATE,
      PERMISSIONS.TENDER_EDIT,
      PERMISSIONS.TENDER_ARCHIVE,
    ],
  },
  {
    sheetCode: "02-03",
    sheetName: "02 & 03. EMD List & EMD Pending",
    description: "EMD instruments, validity & computed pending list",
    viewPermission: PERMISSIONS.EMD_VIEW,
    managePermissions: [PERMISSIONS.EMD_MANAGE],
  },
  {
    sheetCode: "04",
    sheetName: "04. L1 Result Sheet",
    description: "Tender opening results & L1/Non-L1 workflow trigger",
    viewPermission: PERMISSIONS.RESULT_VIEW,
    managePermissions: [PERMISSIONS.RESULT_RECORD, PERMISSIONS.RESULT_MODIFY],
  },
  {
    sheetCode: "05",
    sheetName: "05. EMD Release Tracker (Non-L1)",
    description: "EMD refund follow-up & closure for Non-L1 tenders",
    viewPermission: PERMISSIONS.EMD_RELEASE_VIEW,
    managePermissions: [PERMISSIONS.EMD_RELEASE_MANAGE],
  },
  {
    sheetCode: "06",
    sheetName: "06. SD Sheet (If L1)",
    description: "Security Deposit DD/FDR/BG preparation & release",
    viewPermission: PERMISSIONS.SD_VIEW,
    managePermissions: [PERMISSIONS.SD_MANAGE],
  },
  {
    sheetCode: "07",
    sheetName: "07. Work Order Pending Sheet",
    description: "L1 Work Order follow-up & receipt",
    viewPermission: PERMISSIONS.WORK_ORDER_VIEW,
    managePermissions: [PERMISSIONS.WORK_ORDER_MANAGE],
  },
  {
    sheetCode: "08",
    sheetName: "08. 3A Pending Sheet",
    description: "Form 3A documentation & action tracking",
    viewPermission: PERMISSIONS.THREE_A_VIEW,
    managePermissions: [PERMISSIONS.THREE_A_MANAGE, PERMISSIONS.THREE_A_CONFIGURE],
  },
  {
    sheetCode: "09",
    sheetName: "09. Work Done / Execution",
    description: "Site progress, milestones & completion confirmation",
    viewPermission: PERMISSIONS.EXECUTION_VIEW,
    managePermissions: [PERMISSIONS.EXECUTION_MANAGE],
  },
  {
    sheetCode: "10",
    sheetName: "Bills & Payments",
    description: "RA/Final bills & append-only payment receipts",
    viewPermission: PERMISSIONS.BILL_VIEW,
    managePermissions: [PERMISSIONS.BILL_MANAGE, PERMISSIONS.PAYMENT_RECORD],
  },
  {
    sheetCode: "11",
    sheetName: "Final Closure",
    description: "Closure checklist preparation & final approval",
    viewPermission: PERMISSIONS.CLOSURE_VIEW,
    managePermissions: [PERMISSIONS.CLOSURE_PREPARE, PERMISSIONS.CLOSURE_APPROVE],
  },
  {
    sheetCode: "12",
    sheetName: "Documents & Confidential Files",
    description: "Upload, view & access confidential financial files",
    viewPermission: PERMISSIONS.DOCUMENT_VIEW,
    managePermissions: [PERMISSIONS.DOCUMENT_UPLOAD, PERMISSIONS.DOCUMENT_CONFIDENTIAL],
  },
  {
    sheetCode: "13",
    sheetName: "Reports & Excel Export",
    description: "Management reports & Excel workbook exports",
    viewPermission: PERMISSIONS.REPORTS_VIEW,
    managePermissions: [PERMISSIONS.REPORTS_EXPORT],
  },
];
