/**
 * PROTOTYPE SAMPLE DATA (REMOVE BEFORE PRODUCTION)
 * ------------------------------------------------
 * This file provides hardcoded sample data so the UI functions as a working
 * prototype without a live PostgreSQL database.
 * See PROTOTYPE_DATA.md for exact removal instructions.
 */

import { NotificationEventType, type RoleCode } from "@prisma/client";
import {
  computePermissionsForRoles,
  computePermissionsForUser,
} from "@/server/permissions/rbac";
import type {
  AssignedTaskItem,
  EmployeeWorkloadRow,
} from "@/server/services/accountability.service";

export function isPrototypeModeEnabled(): boolean {
  return process.env.PROTOTYPE_MODE !== "false";
}

export async function withPrototypeFallback<T, F = T>(
  fn: () => Promise<T>,
  fallback: () => F
): Promise<{ data: T | F; isPrototype: boolean }> {
  if (
    process.env.PROTOTYPE_MODE === "true" ||
    (!process.env.DATABASE_URL && isPrototypeModeEnabled())
  ) {
    return { data: fallback(), isPrototype: true };
  }
  try {
    const data = await fn();
    return { data, isPrototype: false };
  } catch {
    if (isPrototypeModeEnabled()) {
      return { data: fallback(), isPrototype: true };
    }
    throw new Error("Database unavailable and PROTOTYPE_MODE is disabled.");
  }
}

export const PROTO_AUTH_CONTEXT = {
  userId: "00000000-0000-0000-0000-000000000001",
  name: "Anirudh (Prototype Admin)",
  email: "admin@kdhproject.local",
  roles: ["ADMIN"] as RoleCode[],
  permissions: computePermissionsForRoles(["ADMIN"]),
  isPrototype: true,
};

export const PROTO_DEPARTMENTS = [
  { id: "dept-pwd", name: "Public Works Department (PWD)", code: "PWD", isActive: true },
  { id: "dept-mc", name: "Municipal Corporation", code: "MC", isActive: true },
  { id: "dept-iwr", name: "Irrigation & Water Resources", code: "IWR", isActive: true },
  { id: "dept-rb", name: "Roads & Buildings", code: "R&B", isActive: true },
];

export const PROTO_EMPLOYEES = [
  {
    id: "00000000-0000-0000-0000-000000000001",
    name: "Anirudh Sharma",
    email: "admin@kdhproject.local",
    phone: "+91 98200 11223",
    designation: "Managing Director",
    isActive: true,
    roles: ["ADMIN"],
    effectivePermissions: Array.from(computePermissionsForUser(["ADMIN"])),
    createdAt: "2026-01-05T09:00:00.000Z",
  },
  {
    id: "00000000-0000-0000-0000-000000000002",
    name: "Rajesh Verma",
    email: "rajesh.tenders@kdhproject.local",
    phone: "+91 98200 22334",
    designation: "Senior Tender Manager",
    isActive: true,
    roles: ["TENDER_DEPT"],
    effectivePermissions: Array.from(computePermissionsForUser(["TENDER_DEPT"])),
    createdAt: "2026-01-10T09:00:00.000Z",
  },
  {
    id: "00000000-0000-0000-0000-000000000003",
    name: "Priya Nair",
    email: "priya.accounts@kdhproject.local",
    phone: "+91 98200 33445",
    designation: "Finance & Accounts Lead",
    isActive: true,
    roles: ["ACCOUNTS_FINANCE"],
    effectivePermissions: Array.from(computePermissionsForUser(["ACCOUNTS_FINANCE"])),
    createdAt: "2026-01-12T09:00:00.000Z",
  },
  {
    id: "00000000-0000-0000-0000-000000000004",
    name: "Vikram Patel",
    email: "vikram.projects@kdhproject.local",
    phone: "+91 98200 44556",
    designation: "Project Execution Engineer",
    isActive: true,
    roles: ["PROJECT_EXECUTION"],
    effectivePermissions: Array.from(computePermissionsForUser(["PROJECT_EXECUTION"])),
    createdAt: "2026-01-15T09:00:00.000Z",
  },
  {
    id: "00000000-0000-0000-0000-000000000005",
    name: "Meera Deshmukh",
    email: "meera.mgmt@kdhproject.local",
    phone: "+91 98200 55667",
    designation: "Operations Director",
    isActive: true,
    roles: ["MANAGEMENT"],
    effectivePermissions: Array.from(computePermissionsForUser(["MANAGEMENT"])),
    createdAt: "2026-01-18T09:00:00.000Z",
  },
  {
    id: "00000000-0000-0000-0000-000000000006",
    name: "Karan Mehta",
    email: "head@kdhproject.local",
    phone: "+91 98200 66778",
    designation: "Head of Operations",
    isActive: true,
    roles: ["HEAD"],
    effectivePermissions: Array.from(computePermissionsForUser(["ADMIN"])),
    createdAt: "2026-01-03T09:00:00.000Z",
  },
];

export const PROTO_TENDERS = [
  {
    id: "tender-1",
    tenderCode: "KDH-2026-0001",
    serialNumber: "PWD/NIT-2026/041",
    departmentId: "dept-pwd",
    departmentName: "Public Works Department (PWD)",
    workName: "Widening & Strengthening of State Highway-14 (Km 12.0 to 24.5)",
    estimatedAmount: "48500000",
    tenderFee: "15000",
    emdAmount: "485000",
    submissionLastDate: "2026-09-15T00:00:00.000Z",
    submissionLastTime: "15:00",
    status: "L1",
    currentResult: "L1",
    threeAApplicable: true,
    remarks: "Key highway package; Work Order received and execution at 65%.",
  },
  {
    id: "tender-2",
    tenderCode: "KDH-2026-0002",
    serialNumber: "MC/TEN-2026/109",
    departmentId: "dept-mc",
    departmentName: "Municipal Corporation",
    workName: "Construction of Storm Water Drainage Network in Zone-4",
    estimatedAmount: "19200000",
    tenderFee: "10000",
    emdAmount: "192000",
    submissionLastDate: "2026-10-05T00:00:00.000Z",
    submissionLastTime: "17:00",
    status: "NON_L1",
    currentResult: "L2",
    threeAApplicable: false,
    remarks: "Ranked L2; EMD release follow-up initiated with Municipal Accounts.",
  },
  {
    id: "tender-3",
    tenderCode: "KDH-2026-0003",
    serialNumber: "IWR/2026/088",
    departmentId: "dept-iwr",
    departmentName: "Irrigation & Water Resources",
    workName: "Desilting & Lining of Minor Distributary Canal-7",
    estimatedAmount: "12800000",
    tenderFee: "5000",
    emdAmount: "128000",
    submissionLastDate: "2026-12-20T00:00:00.000Z",
    submissionLastTime: "15:00",
    status: "ACTIVE",
    currentResult: null,
    threeAApplicable: true,
    remarks: "EMD DD prepared by Accounts; awaiting physical submission.",
  },
  {
    id: "tender-4",
    tenderCode: "KDH-2026-0004",
    serialNumber: "RB/2026/214",
    departmentId: "dept-rb",
    departmentName: "Roads & Buildings",
    workName: "Construction of Primary Health Centre Building at Taluka North",
    estimatedAmount: "26400000",
    tenderFee: "12000",
    emdAmount: "264000",
    submissionLastDate: "2026-12-22T00:00:00.000Z",
    submissionLastTime: "14:00",
    status: "ACTIVE",
    currentResult: null,
    threeAApplicable: true,
    remarks: "Urgent: EMD instrument not yet initiated.",
  },
  {
    id: "tender-5",
    tenderCode: "KDH-2026-0005",
    serialNumber: "PWD/NIT-2026/177",
    departmentId: "dept-pwd",
    departmentName: "Public Works Department (PWD)",
    workName: "Box Culvert & Approach Road at Village Crossing Km 4.2",
    estimatedAmount: "8900000",
    tenderFee: "5000",
    emdAmount: "89000",
    submissionLastDate: "2026-11-12T00:00:00.000Z",
    submissionLastTime: "15:00",
    status: "L1",
    currentResult: "L1",
    threeAApplicable: true,
    remarks: "L1 declared; Security Deposit BG in preparation, Work Order awaited.",
  },
  {
    id: "tender-6",
    tenderCode: "KDH-2026-0006",
    serialNumber: "MC/TEN-2026/018",
    departmentId: "dept-mc",
    departmentName: "Municipal Corporation",
    workName: "Asphalt Resurfacing of Industrial Estate Arterial Roads",
    estimatedAmount: "15600000",
    tenderFee: "8000",
    emdAmount: "156000",
    submissionLastDate: "2026-06-20T00:00:00.000Z",
    submissionLastTime: "16:00",
    status: "L1",
    currentResult: "L1",
    threeAApplicable: false,
    remarks: "100% physical completion confirmed; awaiting final closure sign-off.",
  },
];

export const PROTO_EMD_RECORDS = [
  {
    id: "emd-1",
    emdCode: "EMD-2026-A101",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001", workName: PROTO_TENDERS[0].workName },
    emdAmount: "485000",
    emdType: "BG",
    bankName: "State Bank of India",
    instrumentNumber: "BG-9910442",
    issueDate: "2026-09-10T00:00:00.000Z",
    validityDate: "2027-03-10T00:00:00.000Z",
    submissionDate: "2026-09-14T00:00:00.000Z",
    status: "ACKNOWLEDGED",
    responsibleUser: { name: "Rajesh Verma" },
    remarks: "Acknowledged by PWD division.",
  },
  {
    id: "emd-2",
    emdCode: "EMD-2026-B204",
    tenderId: "tender-2",
    tender: { tenderCode: "KDH-2026-0002", workName: PROTO_TENDERS[1].workName },
    emdAmount: "192000",
    emdType: "FDR",
    bankName: "HDFC Bank",
    instrumentNumber: "FDR-448210",
    issueDate: "2026-10-01T00:00:00.000Z",
    validityDate: "2027-04-01T00:00:00.000Z",
    submissionDate: "2026-10-04T00:00:00.000Z",
    status: "ACKNOWLEDGED",
    responsibleUser: { name: "Priya Nair" },
    remarks: "Submitted; eligible for release after L2 result.",
  },
  {
    id: "emd-3",
    emdCode: "EMD-2026-C309",
    tenderId: "tender-3",
    tender: { tenderCode: "KDH-2026-0003", workName: PROTO_TENDERS[2].workName },
    emdAmount: "128000",
    emdType: "DD",
    bankName: "ICICI Bank",
    instrumentNumber: "DD-773109",
    issueDate: "2026-12-17T00:00:00.000Z",
    validityDate: "2027-03-17T00:00:00.000Z",
    submissionDate: null,
    status: "PREPARED",
    responsibleUser: { name: "Rajesh Verma" },
    remarks: "Prepared; courier dispatch scheduled.",
  },
];

export const PROTO_EMD_PENDING = [
  {
    tenderId: "tender-3",
    tenderCode: "KDH-2026-0003",
    workName: PROTO_TENDERS[2].workName,
    departmentName: "Irrigation & Water Resources",
    emdAmount: "128000",
    requiredByDate: new Date("2026-12-20T00:00:00.000Z"),
    pendingReason: "EMD prepared but not submitted",
    responsiblePerson: "Rajesh Verma",
    currentStatus: "PREPARED",
    daysRemaining: 2,
    urgency: "DUE_SOON" as const,
    remarks: "DD-773109 ready for dispatch.",
  },
  {
    tenderId: "tender-4",
    tenderCode: "KDH-2026-0004",
    workName: PROTO_TENDERS[3].workName,
    departmentName: "Roads & Buildings",
    emdAmount: "264000",
    requiredByDate: new Date("2026-12-22T00:00:00.000Z"),
    pendingReason: "No EMD record created",
    responsiblePerson: null,
    currentStatus: "NOT_INITIATED",
    daysRemaining: 4,
    urgency: "IN_PROGRESS" as const,
    remarks: "Initiate DD/BG immediately.",
  },
];

export const PROTO_RESULTS = [
  {
    id: "res-1",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001", workName: PROTO_TENDERS[0].workName },
    ourQuotedAmount: "46950000",
    ourRank: "L1",
    l1BidderName: "KDH PROJECT",
    l1QuotedAmount: "46950000",
    resultDate: "2026-09-28T00:00:00.000Z",
    finalResult: "L1",
    isCurrent: true,
    requiresAdminReview: false,
    remarks: "Lowest bidder by 3.2% below estimate.",
  },
  {
    id: "res-2",
    tenderId: "tender-2",
    tender: { tenderCode: "KDH-2026-0002", workName: PROTO_TENDERS[1].workName },
    ourQuotedAmount: "18950000",
    ourRank: "L2",
    l1BidderName: "Apex Infra Builders",
    l1QuotedAmount: "18400000",
    resultDate: "2026-10-18T00:00:00.000Z",
    finalResult: "L2",
    isCurrent: true,
    requiresAdminReview: false,
    remarks: "Non-L1; EMD Release workflow initiated.",
  },
  {
    id: "res-3",
    tenderId: "tender-5",
    tender: { tenderCode: "KDH-2026-0005", workName: PROTO_TENDERS[4].workName },
    ourQuotedAmount: "8650000",
    ourRank: "L1",
    l1BidderName: "KDH PROJECT",
    l1QuotedAmount: "8650000",
    resultDate: "2026-11-25T00:00:00.000Z",
    finalResult: "L1",
    isCurrent: true,
    requiresAdminReview: false,
    remarks: "L1 confirmed; SD and WO tracking active.",
  },
];

export const PROTO_EMD_RELEASES = [
  {
    id: "rel-1",
    releaseCode: "REL-2026-901A",
    tenderId: "tender-2",
    tender: { tenderCode: "KDH-2026-0002", workName: PROTO_TENDERS[1].workName },
    emdAmount: "192000",
    instrumentDetails: "FDR - HDFC Bank - FDR-448210",
    releaseRequestDate: "2026-10-22T00:00:00.000Z",
    receivedDate: null,
    status: "FOLLOW_UP_REQUIRED",
    responsibleUser: { name: "Priya Nair" },
    remarks: "Follow up with Municipal Accounts Officer.",
  },
];

export const PROTO_SECURITY_DEPOSITS = [
  {
    id: "sd-1",
    sdCode: "SD-2026-110A",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001", workName: PROTO_TENDERS[0].workName },
    sdAmount: "2347500",
    sdType: "BG",
    bankName: "State Bank of India",
    instrumentNumber: "BG-SD-88210",
    submissionDate: "2026-10-08T00:00:00.000Z",
    validityDate: "2027-10-08T00:00:00.000Z",
    status: "ACKNOWLEDGED",
    responsibleUser: { name: "Priya Nair" },
    remarks: "5% Performance Security BG submitted.",
  },
  {
    id: "sd-2",
    sdCode: "SD-2026-220B",
    tenderId: "tender-5",
    tender: { tenderCode: "KDH-2026-0005", workName: PROTO_TENDERS[4].workName },
    sdAmount: "432500",
    sdType: "BG",
    bankName: "HDFC Bank",
    instrumentNumber: null,
    submissionDate: null,
    validityDate: null,
    status: "IN_PREPARATION",
    responsibleUser: { name: "Priya Nair" },
    remarks: "Bank guarantee application under process.",
  },
];

export const PROTO_WORK_ORDERS = [
  {
    id: "wo-1",
    woCode: "WO-2026-001X",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001", workName: PROTO_TENDERS[0].workName },
    workOrderNumber: "PWD/WO/2026/781",
    workOrderAmount: "46950000",
    expectedWorkOrderDate: "2026-10-12T00:00:00.000Z",
    workOrderReceivedDate: "2026-10-11T00:00:00.000Z",
    status: "RECEIVED",
    responsibleUser: { name: "Vikram Patel" },
    executions: [{ id: "exe-1" }],
    remarks: "Execution initiated.",
  },
  {
    id: "wo-2",
    woCode: "WO-2026-005Y",
    tenderId: "tender-5",
    tender: { tenderCode: "KDH-2026-0005", workName: PROTO_TENDERS[4].workName },
    workOrderNumber: null,
    workOrderAmount: "8650000",
    expectedWorkOrderDate: "2026-12-10T00:00:00.000Z",
    workOrderReceivedDate: null,
    status: "FOLLOW_UP_REQUIRED",
    responsibleUser: { name: "Vikram Patel" },
    executions: [],
    remarks: "Expected date exceeded; following up with PWD.",
  },
];

export const PROTO_THREE_A = [
  {
    id: "3a-1",
    activityCode: "3A-2026-011",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001", workName: PROTO_TENDERS[0].workName },
    requiredAction: "Form 3A Site Handover & Utility Shifting Clearance",
    dueDate: "2026-11-15T00:00:00.000Z",
    pendingWith: "PWD Sub-Division Engineer",
    status: "COMPLETED",
    responsibleUser: { name: "Vikram Patel" },
  },
  {
    id: "3a-2",
    activityCode: "3A-2026-019",
    tenderId: "tender-5",
    tender: { tenderCode: "KDH-2026-0005", workName: PROTO_TENDERS[4].workName },
    requiredAction: "Form 3A Environmental & Borrow Area Approval",
    dueDate: "2026-12-12T00:00:00.000Z",
    pendingWith: "District Mining Office",
    status: "AWAITING_INFORMATION",
    responsibleUser: { name: "Vikram Patel" },
  },
];

export const PROTO_EXECUTIONS = [
  {
    id: "exe-1",
    executionCode: "EXE-2026-001",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001", workName: PROTO_TENDERS[0].workName },
    workOrderNumber: "PWD/WO/2026/781",
    workOrderAmount: "46950000",
    targetCompletionDate: "2027-04-30T00:00:00.000Z",
    progressPercentage: 65,
    status: "IN_PROGRESS",
    billStatus: "PARTIALLY_BILLED",
    paymentStatus: "PARTIAL",
    completionConfirmed: false,
  },
  {
    id: "exe-2",
    executionCode: "EXE-2026-006",
    tenderId: "tender-6",
    tender: { tenderCode: "KDH-2026-0006", workName: PROTO_TENDERS[5].workName },
    workOrderNumber: "MC/WO/2026/112",
    workOrderAmount: "15200000",
    targetCompletionDate: "2026-11-30T00:00:00.000Z",
    progressPercentage: 100,
    status: "COMPLETED",
    billStatus: "FINAL_BILLED",
    paymentStatus: "PAID",
    completionConfirmed: true,
  },
];

export const PROTO_BILLS = [
  {
    id: "bill-1",
    billCode: "BILL-2026-101",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001" },
    billNumber: "RA-01/SH14",
    billDate: "2026-11-05T00:00:00.000Z",
    billType: "RUNNING_ACCOUNT",
    billAmount: "14500000",
    dueDate: "2026-12-05T00:00:00.000Z",
    paymentStatus: "PAID",
    payments: [
      {
        id: "pay-1",
        paymentCode: "PAY-2026-001",
        paymentDate: "2026-11-28T00:00:00.000Z",
        amountReceived: "14500000",
        paymentMode: "RTGS",
        paymentReference: "UTR-SBIN26331001",
      },
    ],
  },
  {
    id: "bill-2",
    billCode: "BILL-2026-102",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001" },
    billNumber: "RA-02/SH14",
    billDate: "2026-12-01T00:00:00.000Z",
    billType: "RUNNING_ACCOUNT",
    billAmount: "12000000",
    dueDate: "2026-12-15T00:00:00.000Z",
    paymentStatus: "PARTIAL",
    payments: [
      {
        id: "pay-2",
        paymentCode: "PAY-2026-002",
        paymentDate: "2026-12-12T00:00:00.000Z",
        amountReceived: "7500000",
        paymentMode: "NEFT",
        paymentReference: "UTR-SBIN26346009",
      },
    ],
  },
  {
    id: "bill-3",
    billCode: "BILL-2026-089",
    tenderId: "tender-6",
    tender: { tenderCode: "KDH-2026-0006" },
    billNumber: "FINAL-01/IND",
    billDate: "2026-11-20T00:00:00.000Z",
    billType: "FINAL_BILL",
    billAmount: "15200000",
    dueDate: "2026-12-10T00:00:00.000Z",
    paymentStatus: "PAID",
    payments: [
      {
        id: "pay-3",
        paymentCode: "PAY-2026-003",
        paymentDate: "2026-12-08T00:00:00.000Z",
        amountReceived: "15200000",
        paymentMode: "RTGS",
        paymentReference: "UTR-HDFC26342014",
      },
    ],
  },
];

export const PROTO_CLOSURES = [
  {
    id: "cls-1",
    closureCode: "CLS-2026-001",
    tenderId: "tender-1",
    tenderCode: "KDH-2026-0001",
    workName: PROTO_TENDERS[0].workName,
    executionId: "exe-1",
    executionCode: "EXE-2026-001",
    executionStatus: "IN_PROGRESS",
    progressPercentage: 65,
    completionCertStatus: "PENDING",
    finalBillStatus: "IN_PROGRESS",
    sdReleaseStatus: "PENDING",
    documentCompletionStatus: "IN_PROGRESS",
    outstandingPayment: 4500000,
    status: "PENDING",
    closureDate: null,
    closedByName: null,
  },
  {
    id: "cls-2",
    closureCode: "CLS-2026-006",
    tenderId: "tender-6",
    tenderCode: "KDH-2026-0006",
    workName: PROTO_TENDERS[5].workName,
    executionId: "exe-2",
    executionCode: "EXE-2026-006",
    executionStatus: "COMPLETED",
    progressPercentage: 100,
    completionCertStatus: "VERIFIED",
    finalBillStatus: "VERIFIED",
    sdReleaseStatus: "VERIFIED",
    documentCompletionStatus: "VERIFIED",
    outstandingPayment: 0,
    status: "READY_FOR_CLOSURE",
    closureDate: null,
    closedByName: null,
  },
];

export const PROTO_DOCUMENTS = [
  {
    id: "doc-1",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001", workName: PROTO_TENDERS[0].workName },
    originalName: "PWD_SH14_NIT_Document.pdf",
    category: "TENDER_DOCUMENT",
    fileSize: 2457600,
    uploadedBy: { name: "Rajesh Verma" },
    uploadedAt: "2026-09-05T10:30:00.000Z",
    isConfidential: false,
  },
  {
    id: "doc-2",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001", workName: PROTO_TENDERS[0].workName },
    originalName: "SBI_Performance_BG_88210.pdf",
    category: "SD_INSTRUMENT",
    fileSize: 842100,
    uploadedBy: { name: "Priya Nair" },
    uploadedAt: "2026-10-08T14:15:00.000Z",
    isConfidential: true,
  },
  {
    id: "doc-3",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001", workName: PROTO_TENDERS[0].workName },
    originalName: "Work_Order_PWD_781.pdf",
    category: "WORK_ORDER_COPY",
    fileSize: 1120400,
    uploadedBy: { name: "Vikram Patel" },
    uploadedAt: "2026-10-11T11:45:00.000Z",
    isConfidential: false,
  },
];

export const PROTO_AUDIT_LOGS = [
  {
    id: "aud-1",
    createdAt: "2026-12-12T15:20:00.000Z",
    user: { name: "Priya Nair", email: "priya.accounts@kdhproject.local" },
    action: "PAYMENT_RECORDED",
    entityType: "Payment",
    tenderId: "tender-1",
    tender: { tenderCode: "KDH-2026-0001" },
    newValues: { paymentCode: "PAY-2026-002", amountReceived: "7500000", nextBillStatus: "PARTIAL" },
  },
  {
    id: "aud-2",
    createdAt: "2026-11-25T11:10:00.000Z",
    user: { name: "Rajesh Verma", email: "rajesh.tenders@kdhproject.local" },
    action: "RESULT_RECORDED",
    entityType: "TenderResult",
    tenderId: "tender-5",
    tender: { tenderCode: "KDH-2026-0005" },
    newValues: { finalResult: "L1", initiatedWorkflows: ["SECURITY_DEPOSIT", "WORK_ORDER"] },
  },
  {
    id: "aud-3",
    createdAt: "2026-10-18T16:40:00.000Z",
    user: { name: "Rajesh Verma", email: "rajesh.tenders@kdhproject.local" },
    action: "RESULT_RECORDED",
    entityType: "TenderResult",
    tenderId: "tender-2",
    tender: { tenderCode: "KDH-2026-0002" },
    newValues: { finalResult: "L2", initiatedWorkflows: ["EMD_RELEASE"] },
  },
];

export const PROTO_NOTIFICATIONS = [
  {
    id: "notif-1",
    title: "Tender Deadline in 2 day(s): KDH-2026-0003",
    message: "Desilting & Lining of Minor Distributary Canal-7 EMD is prepared but not submitted.",
    link: "/tenders/tender-3?tab=emd",
    isRead: false,
    createdAt: "2026-12-18T08:00:00.000Z",
  },
  {
    id: "notif-2",
    title: "Bill Overdue: RA-02/SH14 (KDH-2026-0001)",
    message: "Remaining balance ₹45,00,000 is overdue since 15 Dec 2026.",
    link: "/tenders/tender-1?tab=bills",
    isRead: false,
    createdAt: "2026-12-18T08:05:00.000Z",
  },
  {
    id: "notif-3",
    title: "Project Ready for Closure: KDH-2026-0006",
    message: "All checklist items verified. Awaiting Management closure approval.",
    link: "/closure",
    isRead: true,
    createdAt: "2026-12-17T17:30:00.000Z",
  },
];

export const PROTO_DASHBOARD_DATA = {
  generatedAt: new Date().toISOString(),
  kpis: {
    totalTenders: 6,
    upcomingDeadlines: 2,
    emdPending: 2,
    emdPendingValue: 392000,
    l1Tenders: 3,
    nonL1Tenders: 1,
    emdReleasePending: 1,
    emdReleaseValue: 192000,
    sdPending: 1,
    sdActiveValue: 2347500,
    workOrdersPending: 1,
    totalWorkOrderValue: 62150000,
    threeAPending: 1,
    ongoingWorks: 1,
    completedWorks: 1,
    delayedProjects: 0,
    awaitingClosure: 2,
    billsPending: 1,
    overdueBills: 1,
    totalBilled: 41700000,
    totalReceived: 37200000,
    outstandingPayments: 4500000,
    resultsAwaited: 0,
  },
  tenderDistributionByStatus: [
    { status: "ACTIVE", count: 2 },
    { status: "L1", count: 3 },
    { status: "NON_L1", count: 1 },
  ],
  tenderDistributionByDepartment: [
    { departmentId: "dept-pwd", departmentName: "Public Works Department (PWD)", count: 2 },
    { departmentId: "dept-mc", departmentName: "Municipal Corporation", count: 2 },
    { departmentId: "dept-iwr", departmentName: "Irrigation & Water Resources", count: 1 },
    { departmentId: "dept-rb", departmentName: "Roads & Buildings", count: 1 },
  ],
  recentTenders: PROTO_TENDERS.slice(0, 5).map((t) => ({
    id: t.id,
    tenderCode: t.tenderCode,
    workName: t.workName,
    status: t.status,
    department: { name: t.departmentName },
  })),
  upcomingDeadlinesList: PROTO_TENDERS.filter((t) => t.status === "ACTIVE").map((t) => ({
    id: t.id,
    tenderCode: t.tenderCode,
    workName: t.workName,
    submissionLastDate: new Date(t.submissionLastDate),
    submissionLastTime: t.submissionLastTime,
  })),
};

export const PROTO_REPORTS = {
  tenderSummary: {
    total: 6,
    byMonth: [
      { month: "2026-06", count: 1 },
      { month: "2026-09", count: 1 },
      { month: "2026-10", count: 1 },
      { month: "2026-11", count: 1 },
      { month: "2026-12", count: 2 },
    ],
    byDepartment: [
      { department: "Public Works Department (PWD)", count: 2 },
      { department: "Municipal Corporation", count: 2 },
      { department: "Irrigation & Water Resources", count: 1 },
      { department: "Roads & Buildings", count: 1 },
    ],
    l1Count: 3,
    nonL1Count: 1,
    unsuccessfulCount: 0,
    upcomingCount: 2,
  },
  financialSummary: {
    emdPendingCount: 2,
    emdPendingValue: 392000,
    emdReleasePendingCount: 1,
    emdReleasePendingValue: 192000,
    activeSDCount: 1,
    activeSDValue: 2347500,
    totalWorkOrderValue: 62150000,
    totalBilled: 41700000,
    totalReceived: 37200000,
    outstandingPayments: 4500000,
    overdueBillsCount: 1,
  },
  projectSummary: {
    ongoingCount: 1,
    delayedCount: 0,
    completedCount: 1,
    threeAPendingCount: 1,
    closurePendingCount: 2,
  },
};

export function getProtoTenderDetail(idOrCode: string) {
  const base = PROTO_TENDERS.find(
    (t) => t.id === idOrCode || t.tenderCode === idOrCode
  );
  if (!base) return null;

  return {
    ...base,
    createdAt: "2026-09-01T09:00:00.000Z",
    department: { id: base.departmentId, name: base.departmentName },
    createdBy: { id: "00000000-0000-0000-0000-000000000002", name: "Rajesh Verma", email: "rajesh.tenders@kdhproject.local" },
    updatedBy: { id: "00000000-0000-0000-0000-000000000001", name: "Anirudh Sharma", email: "admin@kdhproject.local" },
    emdRecords: PROTO_EMD_RECORDS.filter((e) => e.tenderId === base.id),
    results: PROTO_RESULTS.filter((r) => r.tenderId === base.id),
    emdReleases: PROTO_EMD_RELEASES.filter((r) => r.tenderId === base.id),
    securityDeposits: PROTO_SECURITY_DEPOSITS.filter((s) => s.tenderId === base.id),
    workOrders: PROTO_WORK_ORDERS.filter((w) => w.tenderId === base.id),
    threeAActivities: PROTO_THREE_A.filter((a) => a.tenderId === base.id),
    executions: PROTO_EXECUTIONS.filter((e) => e.tenderId === base.id),
    bills: PROTO_BILLS.filter((b) => b.tenderId === base.id),
    documents: PROTO_DOCUMENTS.filter((d) => d.tenderId === base.id),
    auditLogs: PROTO_AUDIT_LOGS.filter((l) => l.tenderId === base.id),
  };
}

export const PROTO_NOTIFICATION_PREFERENCES = Object.values(
  NotificationEventType
).map((eventType) => ({
  eventType,
  inAppEnabled: true,
  emailEnabled: true,
}));

export const PROTO_SYSTEM_SETTINGS = [
  {
    id: "set-1",
    key: "three_a_default_applicable",
    value: "true",
    description: "Whether Form 3A tracking is enabled by default for new L1 tenders.",
  },
  {
    id: "set-2",
    key: "reminder_thresholds_days",
    value: "7,3,1,0",
    description: "Comma-separated days before due date to trigger deadline reminders.",
  },
  {
    id: "set-3",
    key: "sd_expiry_alert_days",
    value: "30,15,7",
    description: "Days before Security Deposit expiry to send alerts.",
  },
];

export function getProtoMyTasks(userId: string): AssignedTaskItem[] {
  const all: (AssignedTaskItem & { ownerId: string })[] = [
    {
      id: "task-emd-3",
      ownerId: "00000000-0000-0000-0000-000000000002",
      module: "02. EMD",
      tenderId: "tender-3",
      tenderCode: "KDH-2026-0003",
      workName: PROTO_TENDERS[2].workName,
      title: "EMD-2026-C309 (DD) — Prepared, submit to dept",
      dueDate: "2026-12-20T00:00:00.000Z",
      status: "PREPARED",
      isOverdue: false,
      href: "/tenders/tender-3?tab=emd",
    },
    {
      id: "task-rel-1",
      ownerId: "00000000-0000-0000-0000-000000000003",
      module: "05. EMD Release",
      tenderId: "tender-2",
      tenderCode: "KDH-2026-0002",
      workName: PROTO_TENDERS[1].workName,
      title: "REL-2026-901A refund follow-up",
      dueDate: "2026-10-22T00:00:00.000Z",
      status: "FOLLOW_UP_REQUIRED",
      isOverdue: true,
      href: "/tenders/tender-2?tab=emd-release",
    },
    {
      id: "task-sd-2",
      ownerId: "00000000-0000-0000-0000-000000000003",
      module: "06. Security Deposit",
      tenderId: "tender-5",
      tenderCode: "KDH-2026-0005",
      workName: PROTO_TENDERS[4].workName,
      title: "SD-2026-220B (BG) — In Preparation",
      dueDate: null,
      status: "IN_PREPARATION",
      isOverdue: false,
      href: "/tenders/tender-5?tab=security-deposit",
    },
    {
      id: "task-bill-2",
      ownerId: "00000000-0000-0000-0000-000000000003",
      module: "Bills & Payments",
      tenderId: "tender-1",
      tenderCode: "KDH-2026-0001",
      workName: PROTO_TENDERS[0].workName,
      title: "Bill #RA-02/SH14 — ₹45,00,000 balance due",
      dueDate: "2026-12-15T00:00:00.000Z",
      status: "PARTIAL",
      isOverdue: true,
      href: "/tenders/tender-1?tab=bills",
    },
    {
      id: "task-wo-2",
      ownerId: "00000000-0000-0000-0000-000000000004",
      module: "07. Work Order",
      tenderId: "tender-5",
      tenderCode: "KDH-2026-0005",
      workName: PROTO_TENDERS[4].workName,
      title: "WO-2026-005Y receipt follow-up",
      dueDate: "2026-12-10T00:00:00.000Z",
      status: "FOLLOW_UP_REQUIRED",
      isOverdue: true,
      href: "/tenders/tender-5?tab=work-orders",
    },
    {
      id: "task-3a-2",
      ownerId: "00000000-0000-0000-0000-000000000004",
      module: "08. 3A Docs",
      tenderId: "tender-5",
      tenderCode: "KDH-2026-0005",
      workName: PROTO_TENDERS[4].workName,
      title: "Form 3A Environmental & Borrow Area Approval",
      dueDate: "2026-12-12T00:00:00.000Z",
      status: "AWAITING_INFORMATION",
      isOverdue: true,
      href: "/tenders/tender-5?tab=three-a",
    },
    {
      id: "task-exe-1",
      ownerId: "00000000-0000-0000-0000-000000000004",
      module: "09. Execution",
      tenderId: "tender-1",
      tenderCode: "KDH-2026-0001",
      workName: PROTO_TENDERS[0].workName,
      title: "EXE-2026-001 (65% complete)",
      dueDate: "2027-04-30T00:00:00.000Z",
      status: "IN_PROGRESS",
      isOverdue: false,
      href: "/tenders/tender-1?tab=execution",
    },
  ];

  // Admin / Head / Management see all active tasks in prototype preview; specific employees see theirs
  if (
    userId === "00000000-0000-0000-0000-000000000001" ||
    userId === "00000000-0000-0000-0000-000000000005" ||
    userId === "00000000-0000-0000-0000-000000000006"
  ) {
    return all;
  }
  return all.filter((t) => t.ownerId === userId);
}

export const PROTO_EMPLOYEE_WORKLOAD: {
  employees: EmployeeWorkloadRow[];
  unassignedCount: number;
} = {
  unassignedCount: 1,
  employees: [
    {
      userId: "00000000-0000-0000-0000-000000000006",
      name: "Karan Mehta",
      designation: "Head of Operations",
      roles: ["HEAD"],
      openTasks: 0,
      overdueTasks: 0,
      actionsLast7Days: 11,
      actionsLast30Days: 38,
      onTimeRate: 100,
      lastActiveAt: "2026-12-18T12:15:00.000Z",
    },
    {
      userId: "00000000-0000-0000-0000-000000000002",
      name: "Rajesh Verma",
      designation: "Senior Tender Manager",
      roles: ["TENDER_DEPT"],
      openTasks: 1,
      overdueTasks: 0,
      actionsLast7Days: 6,
      actionsLast30Days: 24,
      onTimeRate: 100,
      lastActiveAt: "2026-12-18T10:15:00.000Z",
    },
    {
      userId: "00000000-0000-0000-0000-000000000003",
      name: "Priya Nair",
      designation: "Finance & Accounts Lead",
      roles: ["ACCOUNTS_FINANCE"],
      openTasks: 3,
      overdueTasks: 2,
      actionsLast7Days: 9,
      actionsLast30Days: 31,
      onTimeRate: 33,
      lastActiveAt: "2026-12-18T11:40:00.000Z",
    },
    {
      userId: "00000000-0000-0000-0000-000000000004",
      name: "Vikram Patel",
      designation: "Project Execution Engineer",
      roles: ["PROJECT_EXECUTION"],
      openTasks: 3,
      overdueTasks: 2,
      actionsLast7Days: 4,
      actionsLast30Days: 14,
      onTimeRate: 33,
      lastActiveAt: "2026-12-14T16:20:00.000Z",
    },
    {
      userId: "00000000-0000-0000-0000-000000000005",
      name: "Meera Deshmukh",
      designation: "Operations Director",
      roles: ["MANAGEMENT"],
      openTasks: 0,
      overdueTasks: 0,
      actionsLast7Days: 3,
      actionsLast30Days: 12,
      onTimeRate: 100,
      lastActiveAt: "2026-12-18T09:05:00.000Z",
    },
    {
      userId: "00000000-0000-0000-0000-000000000001",
      name: "Anirudh Sharma",
      designation: "Managing Director",
      roles: ["ADMIN"],
      openTasks: 0,
      overdueTasks: 0,
      actionsLast7Days: 5,
      actionsLast30Days: 19,
      onTimeRate: 100,
      lastActiveAt: "2026-12-18T12:00:00.000Z",
    },
  ],
};
