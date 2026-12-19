"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Upload,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { TenderLifecycleStepper } from "@/components/tenders/tender-lifecycle-stepper";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDate, formatDateTime, formatINR } from "@/lib/utils";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { updateTenderAction } from "@/server/actions/tender.actions";
import {
  createEMDAction,
  updateEMDAction,
  upsertEMDReleaseAction,
  upsertSDAction,
} from "@/server/actions/emd.actions";
import { recordResultAction } from "@/server/actions/result.actions";
import {
  createBillAction,
  initiateExecutionAction,
  recordPaymentAction,
  updateExecutionAction,
  upsertThreeAAction,
  upsertWorkOrderAction,
} from "@/server/actions/project.actions";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "emd", label: "EMD" },
  { id: "results", label: "Results" },
  { id: "emd-release", label: "EMD Release" },
  { id: "security-deposit", label: "Security Deposit" },
  { id: "work-orders", label: "Work Orders" },
  { id: "three-a", label: "3A" },
  { id: "execution", label: "Execution" },
  { id: "bills", label: "Bills & Payments" },
  { id: "documents", label: "Documents" },
  { id: "history", label: "Activity History" },
];

interface TenderDetailClientProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tender: any;
  users: { id: string; name: string }[];
  departments: { id: string; name: string }[];
  permissions: string[];
  initialTab: string;
}

export function TenderDetailClient({
  tender,
  users,
  departments,
  permissions,
  initialTab,
}: TenderDetailClientProps) {
  const router = useRouter();
  const permSet = new Set(permissions);
  const [rawActiveTab, setActiveTab] = useState(initialTab);
  const [busy, setBusy] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Modal states
  const [editTenderOpen, setEditTenderOpen] = useState(false);
  const [emdModalOpen, setEmdModalOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [woModalOpen, setWoModalOpen] = useState(false);
  const [threeAModalOpen, setThreeAModalOpen] = useState(false);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [paymentModalBillId, setPaymentModalBillId] = useState<string | null>(
    null
  );
  const [uploadOpen, setUploadOpen] = useState(false);

  // Forms
  const [tenderForm, setTenderForm] = useState({
    departmentId: tender.departmentId,
    workName: tender.workName,
    estimatedAmount: String(tender.estimatedAmount),
    tenderFee: String(tender.tenderFee),
    emdAmount: String(tender.emdAmount),
    submissionLastDate: String(tender.submissionLastDate).slice(0, 10),
    submissionLastTime: tender.submissionLastTime ?? "",
    status: tender.status,
    threeAApplicable: Boolean(tender.threeAApplicable),
    remarks: tender.remarks ?? "",
  });

  const [emdForm, setEmdForm] = useState({
    emdAmount: String(tender.emdAmount || ""),
    emdType: "DD",
    bankName: "",
    instrumentNumber: "",
    issueDate: "",
    validityDate: "",
    submissionDate: "",
    status: "PENDING_PREPARATION",
    responsibleUserId: "",
    remarks: "",
  });

  const [resultForm, setResultForm] = useState({
    ourQuotedAmount: "",
    ourRank: "L1",
    l1BidderName: "",
    l1QuotedAmount: "",
    resultDate: new Date().toISOString().slice(0, 10),
    finalResult: "L1",
    remarks: "",
  });

  const [woForm, setWoForm] = useState({
    id: tender.workOrders?.[0]?.id ?? null,
    workOrderNumber: tender.workOrders?.[0]?.workOrderNumber ?? "",
    expectedWorkOrderDate: tender.workOrders?.[0]?.expectedWorkOrderDate
      ? String(tender.workOrders[0].expectedWorkOrderDate).slice(0, 10)
      : "",
    workOrderReceivedDate: tender.workOrders?.[0]?.workOrderReceivedDate
      ? String(tender.workOrders[0].workOrderReceivedDate).slice(0, 10)
      : "",
    workOrderAmount: String(
      tender.workOrders?.[0]?.workOrderAmount ?? tender.estimatedAmount ?? ""
    ),
    status: tender.workOrders?.[0]?.status ?? "AWAITED",
    responsibleUserId: tender.workOrders?.[0]?.responsibleUserId ?? "",
    remarks: tender.workOrders?.[0]?.remarks ?? "",
  });

  const [threeAForm, setThreeAForm] = useState({
    requiredAction: "",
    dueDate: "",
    pendingWith: "",
    status: "PENDING",
    responsibleUserId: "",
    remarks: "",
  });

  const [billForm, setBillForm] = useState({
    executionId: tender.executions?.[0]?.id ?? "",
    billNumber: "",
    billDate: new Date().toISOString().slice(0, 10),
    billType: "RUNNING_ACCOUNT",
    billAmount: "",
    submissionDate: "",
    dueDate: "",
    remarks: "",
  });

  const [paymentForm, setPaymentForm] = useState({
    paymentDate: new Date().toISOString().slice(0, 10),
    amountReceived: "",
    paymentMode: "NEFT",
    paymentReference: "",
    bankReference: "",
    remarks: "",
  });

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadCategory, setUploadCategory] = useState("TENDER_DOCUMENT");
  const [uploadConfidential, setUploadConfidential] = useState(false);

  const currentResult = tender.results?.find(
    (r: { isCurrent: boolean }) => r.isCurrent
  );
  const currentWo = tender.workOrders?.[0];
  const isL1 = currentResult?.finalResult === "L1";
  const isNonL1 =
    currentResult &&
    ["L2", "L3", "UNSUCCESSFUL"].includes(currentResult.finalResult);

  const visibleTabs = TABS.filter((t) => {
    if (isL1 && t.id === "emd-release") return false;
    if (
      isNonL1 &&
      ["security-deposit", "work-orders", "three-a", "execution", "bills"].includes(
        t.id
      )
    ) {
      return false;
    }
    if (!tender.threeAApplicable && t.id === "three-a") return false;
    return true;
  });
  const activeTab = visibleTabs.some((t) => t.id === rawActiveTab)
    ? rawActiveTab
    : "overview";

  function notifyResult(res: { ok: boolean; error?: string }, msg: string) {
    if (!res.ok) {
      setBannerError(res.error ?? "Operation failed");
      setBannerSuccess(null);
      return false;
    }
    setBannerError(null);
    setBannerSuccess(msg);
    router.refresh();
    return true;
  }

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/tenders">
            <Button type="button" variant="outline" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-[#0F2544]">
                {tender.tenderCode}
              </span>
              <StatusBadge status={tender.status} />
              {currentResult?.requiresAdminReview && (
                <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  <AlertTriangle className="h-3 w-3" />
                  Admin Review Required
                </span>
              )}
            </div>
            <p className="text-sm font-medium text-slate-800">
              {tender.workName}
            </p>
            <p className="text-xs text-slate-500">
              {tender.department?.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {permSet.has(PERMISSIONS.DOCUMENT_UPLOAD) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setUploadOpen(true)}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Document
            </Button>
          )}
          {permSet.has(PERMISSIONS.TENDER_EDIT) && (
            <Button
              type="button"
              size="sm"
              onClick={() => setEditTenderOpen(true)}
            >
              Edit Tender
            </Button>
          )}
        </div>
      </div>

      {bannerError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {bannerError}
        </div>
      )}
      {bannerSuccess && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
          {bannerSuccess}
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3 lg:grid-cols-6">
        <div>
          <div className="text-[11px] font-semibold uppercase text-slate-400">
            Estimated Amount
          </div>
          <div className="mt-1 text-sm font-bold text-slate-900">
            {formatINR(tender.estimatedAmount)}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase text-slate-400">
            EMD Amount
          </div>
          <div className="mt-1 text-sm font-bold text-slate-900">
            {formatINR(tender.emdAmount)}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase text-slate-400">
            Tender Fee
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-800">
            {formatINR(tender.tenderFee)}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase text-slate-400">
            Submission Deadline
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-800">
            {formatDate(tender.submissionLastDate)}{" "}
            {tender.submissionLastTime ?? ""}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase text-slate-400">
            Tender Result
          </div>
          <div className="mt-1">
            {currentResult ? (
              <StatusBadge status={currentResult.finalResult} />
            ) : (
              <span className="text-xs text-slate-400">Awaited</span>
            )}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase text-slate-400">
            Work Order
          </div>
          <div className="mt-1">
            {currentWo ? (
              <StatusBadge status={currentWo.status} />
            ) : (
              <span className="text-xs text-slate-400">Not Initiated</span>
            )}
          </div>
        </div>
      </div>

      {/* Visual Lifecycle Pipeline */}
      <TenderLifecycleStepper tender={tender} onSelectTab={setActiveTab} />

      {/* Lifecycle Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200 pb-px">
        {visibleTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={cn(
              "whitespace-nowrap border-b-2 px-3.5 py-2 text-xs font-medium transition-colors",
              activeTab === t.id
                ? "border-[#0F2544] text-[#0F2544] font-semibold"
                : "border-transparent text-slate-500 hover:text-slate-800"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {activeTab === "overview" && (
        <Card>
          <CardHeader>
            <CardTitle>Tender Master Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-xs sm:grid-cols-2">
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Tender ID</span>
              <span className="font-semibold">{tender.tenderCode}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Serial Number</span>
              <span>{tender.serialNumber || "—"}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">Department</span>
              <span>{tender.department?.name}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="text-slate-500">3A Tracking Applicable</span>
              <span>{tender.threeAApplicable ? "Yes" : "No"}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5 sm:col-span-2">
              <span className="text-slate-500">Created By</span>
              <span>
                {tender.createdBy?.name} on {formatDateTime(tender.createdAt)}
              </span>
            </div>
            <div className="pt-1 sm:col-span-2">
              <span className="block text-slate-500">Remarks</span>
              <p className="mt-1 text-slate-800">{tender.remarks || "—"}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB: EMD */}
      {activeTab === "emd" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>EMD Records</CardTitle>
            {permSet.has(PERMISSIONS.EMD_MANAGE) && (
              <Button size="sm" onClick={() => setEmdModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add EMD Record
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {tender.emdRecords.length === 0 ? (
              <p className="text-xs text-slate-400">
                No EMD records created for this tender yet.
              </p>
            ) : (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              tender.emdRecords.map((emd: any) => (
                <div
                  key={emd.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#0F2544]">
                      {emd.emdCode} · {emd.emdType} · {formatINR(emd.emdAmount)}
                    </div>
                    <div className="text-slate-500">
                      Bank: {emd.bankName || "—"} | Instrument:{" "}
                      {emd.instrumentNumber || "—"} | Validity:{" "}
                      {formatDate(emd.validityDate)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={emd.status} />
                    {permSet.has(PERMISSIONS.EMD_MANAGE) && (
                      <Select
                        className="h-8 w-44 text-xs"
                        value={emd.status}
                        onChange={async (e) => {
                          const res = await updateEMDAction(
                            emd.id,
                            tender.id,
                            { status: e.target.value }
                          );
                          notifyResult(res, "EMD status updated.");
                        }}
                      >
                        <option value="PENDING_PREPARATION">Pending Preparation</option>
                        <option value="PREPARED">Prepared</option>
                        <option value="SUBMITTED">Submitted</option>
                        <option value="ACKNOWLEDGED">Acknowledged</option>
                        <option value="CANCELLED">Cancelled</option>
                      </Select>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB: RESULTS */}
      {activeTab === "results" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Tender Results & Workflow Trigger</CardTitle>
            {(permSet.has(PERMISSIONS.RESULT_RECORD) ||
              permSet.has(PERMISSIONS.RESULT_MODIFY)) && (
              <Button size="sm" onClick={() => setResultModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Record / Update Result
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {tender.results.length === 0 ? (
              <p className="text-xs text-slate-400">
                No tender result recorded yet. Recording L1 automatically initiates Security Deposit & Work Order tracking; Non-L1 automatically initiates EMD Release.
              </p>
            ) : (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              tender.results.map((r: any) => (
                <div
                  key={r.id}
                  className="rounded-md border border-slate-200 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={r.finalResult} />
                      <span className="font-semibold">Rank: {r.ourRank}</span>
                      {r.isCurrent && (
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                          CURRENT
                        </span>
                      )}
                    </div>
                    <span className="text-slate-500">
                      Result Date: {formatDate(r.resultDate)}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-slate-600 sm:grid-cols-3">
                    <div>Our Quoted: {formatINR(r.ourQuotedAmount)}</div>
                    <div>L1 Bidder: {r.l1BidderName || "—"}</div>
                    <div>L1 Quoted: {formatINR(r.l1QuotedAmount)}</div>
                  </div>
                  {r.remarks && (
                    <div className="mt-1.5 text-slate-500">{r.remarks}</div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB: EMD RELEASE */}
      {activeTab === "emd-release" && (
        <Card>
          <CardHeader>
            <CardTitle>EMD Release (Non-L1)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {tender.emdReleases.length === 0 ? (
              <p className="text-xs text-slate-400">
                No EMD Release records. Automatically initiated when a Non-L1 result is recorded.
              </p>
            ) : (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              tender.emdReleases.map((rel: any) => (
                <div
                  key={rel.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#0F2544]">
                      {rel.releaseCode} · {formatINR(rel.emdAmount)}
                    </div>
                    <div className="text-slate-500">
                      Instrument: {rel.instrumentDetails || "—"} | Requested:{" "}
                      {formatDate(rel.releaseRequestDate)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={rel.status} />
                    {permSet.has(PERMISSIONS.EMD_RELEASE_MANAGE) && (
                      <Select
                        className="h-8 w-44 text-xs"
                        value={rel.status}
                        onChange={async (e) => {
                          const res = await upsertEMDReleaseAction(rel.id, {
                            tenderId: tender.id,
                            emdAmount: Number(rel.emdAmount),
                            instrumentDetails: rel.instrumentDetails,
                            status: e.target.value,
                          });
                          notifyResult(res, "EMD Release status updated.");
                        }}
                      >
                        <option value="NOT_REQUESTED">Not Requested</option>
                        <option value="REQUEST_PENDING">Request Pending</option>
                        <option value="FOLLOW_UP_REQUIRED">Follow-up Required</option>
                        <option value="APPLIED">Applied</option>
                        <option value="PROCESSING">Processing</option>
                        <option value="RECEIVED">Received</option>
                        <option value="CLOSED">Closed</option>
                      </Select>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB: SECURITY DEPOSIT */}
      {activeTab === "security-deposit" && (
        <Card>
          <CardHeader>
            <CardTitle>Security Deposits (L1)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {tender.securityDeposits.length === 0 ? (
              <p className="text-xs text-slate-400">
                No Security Deposit records. Automatically initiated when an L1 result is recorded.
              </p>
            ) : (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              tender.securityDeposits.map((sd: any) => (
                <div
                  key={sd.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#0F2544]">
                      {sd.sdCode} · {sd.sdType} · {formatINR(sd.sdAmount)}
                    </div>
                    <div className="text-slate-500">
                      Bank: {sd.bankName || "—"} | Instrument:{" "}
                      {sd.instrumentNumber || "—"} | Validity:{" "}
                      {formatDate(sd.validityDate)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={sd.status} />
                    {permSet.has(PERMISSIONS.SD_MANAGE) && (
                      <Select
                        className="h-8 w-40 text-xs"
                        value={sd.status}
                        onChange={async (e) => {
                          const res = await upsertSDAction(sd.id, {
                            tenderId: tender.id,
                            sdAmount: Number(sd.sdAmount),
                            sdType: sd.sdType,
                            status: e.target.value,
                          });
                          notifyResult(res, "Security Deposit status updated.");
                        }}
                      >
                        <option value="PENDING">Pending</option>
                        <option value="IN_PREPARATION">In Preparation</option>
                        <option value="SUBMITTED">Submitted</option>
                        <option value="ACKNOWLEDGED">Acknowledged</option>
                        <option value="RELEASED">Released</option>
                        <option value="CLOSED">Closed</option>
                      </Select>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB: WORK ORDERS */}
      {activeTab === "work-orders" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Work Orders</CardTitle>
            {permSet.has(PERMISSIONS.WORK_ORDER_MANAGE) && (
              <Button size="sm" onClick={() => setWoModalOpen(true)}>
                {currentWo ? "Update Work Order" : "Add Work Order"}
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {tender.workOrders.length === 0 ? (
              <p className="text-xs text-slate-400">
                No Work Order records yet.
              </p>
            ) : (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              tender.workOrders.map((wo: any) => (
                <div
                  key={wo.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#0F2544]">
                      {wo.woCode} · WO No: {wo.workOrderNumber || "Pending"}
                    </div>
                    <div className="text-slate-500">
                      Amount: {formatINR(wo.workOrderAmount)} | Expected:{" "}
                      {formatDate(wo.expectedWorkOrderDate)} | Received:{" "}
                      {formatDate(wo.workOrderReceivedDate)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={wo.status} />
                    {wo.status === "RECEIVED" &&
                      tender.executions.length === 0 &&
                      permSet.has(PERMISSIONS.EXECUTION_MANAGE) && (
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            const res = await initiateExecutionAction(
                              wo.id,
                              tender.id
                            );
                            setBusy(false);
                            notifyResult(res, "Project Execution initiated.");
                          }}
                        >
                          Initiate Execution
                        </Button>
                      )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB: 3A */}
      {activeTab === "three-a" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>3A Documentation & Activities</CardTitle>
            {permSet.has(PERMISSIONS.THREE_A_MANAGE) && (
              <Button size="sm" onClick={() => setThreeAModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add 3A Activity
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {!tender.threeAApplicable && (
              <div className="rounded bg-slate-100 p-2.5 text-xs text-slate-600">
                3A tracking is currently marked Not Applicable for this tender.
              </div>
            )}
            {tender.threeAActivities.length === 0 ? (
              <p className="text-xs text-slate-400">
                No 3A activities recorded.
              </p>
            ) : (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              tender.threeAActivities.map((act: any) => (
                <div
                  key={act.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#0F2544]">
                      {act.activityCode} · {act.requiredAction}
                    </div>
                    <div className="text-slate-500">
                      Due: {formatDate(act.dueDate)} | Pending With:{" "}
                      {act.pendingWith || "—"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={act.status} />
                    {permSet.has(PERMISSIONS.THREE_A_MANAGE) && (
                      <Select
                        className="h-8 w-44 text-xs"
                        value={act.status}
                        onChange={async (e) => {
                          const res = await upsertThreeAAction(act.id, {
                            tenderId: tender.id,
                            requiredAction: act.requiredAction,
                            status: e.target.value,
                          });
                          notifyResult(res, "3A status updated.");
                        }}
                      >
                        <option value="PENDING">Pending</option>
                        <option value="IN_PREPARATION">In Preparation</option>
                        <option value="AWAITING_INFORMATION">Awaiting Info</option>
                        <option value="SUBMITTED">Submitted</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="NOT_APPLICABLE">Not Applicable</option>
                      </Select>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB: EXECUTION */}
      {activeTab === "execution" && (
        <Card>
          <CardHeader>
            <CardTitle>Work Execution</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {tender.executions.length === 0 ? (
              <p className="text-xs text-slate-400">
                Project execution has not been initiated. Mark the Work Order as RECEIVED and click &quot;Initiate Execution&quot;.
              </p>
            ) : (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              tender.executions.map((ex: any) => (
                <div
                  key={ex.id}
                  className="space-y-3 rounded-md border border-slate-200 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#0F2544]">
                        {ex.executionCode} · WO: {ex.workOrderNumber || "—"}
                      </div>
                      <div className="text-slate-500">
                        WO Value: {formatINR(ex.workOrderAmount)} | Target
                        Completion: {formatDate(ex.targetCompletionDate)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={ex.status} />
                      <StatusBadge status={ex.billStatus} />
                      <StatusBadge status={ex.paymentStatus} />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium">Progress</span>
                      <span className="font-bold">{ex.progressPercentage}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-[#0F2544]"
                        style={{ width: `${ex.progressPercentage}%` }}
                      />
                    </div>
                  </div>

                  {permSet.has(PERMISSIONS.EXECUTION_MANAGE) && (
                    <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const next = Math.min(100, ex.progressPercentage + 25);
                          const res = await updateExecutionAction(
                            ex.id,
                            tender.id,
                            {
                              progressPercentage: next,
                              status: "IN_PROGRESS",
                              progressNote: `Progress updated to ${next}%`,
                            }
                          );
                          notifyResult(res, `Progress updated to ${next}%.`);
                        }}
                      >
                        +25% Progress
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          if (
                            !confirm(
                              "Confirm physical work completion? (Note: Final closure still requires financial & SD verification.)"
                            )
                          )
                            return;
                          const res = await updateExecutionAction(
                            ex.id,
                            tender.id,
                            {
                              progressPercentage: 100,
                              status: "COMPLETED",
                              completionConfirmed: true,
                              actualCompletionDate: new Date().toISOString(),
                            }
                          );
                          notifyResult(res, "Execution marked Completed.");
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirm Completion
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB: BILLS & PAYMENTS */}
      {activeTab === "bills" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Bills & Payments</CardTitle>
            {permSet.has(PERMISSIONS.BILL_MANAGE) &&
              tender.executions.length > 0 && (
                <Button size="sm" onClick={() => setBillModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Bill
                </Button>
              )}
          </CardHeader>
          <CardContent className="space-y-3">
            {tender.bills.length === 0 ? (
              <p className="text-xs text-slate-400">
                No bills recorded yet.
              </p>
            ) : (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              tender.bills.map((bill: any) => {
                const paid = (bill.payments ?? []).reduce(
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  (s: number, p: any) => s + Number(p.amountReceived),
                  0
                );
                const outstanding = Math.max(0, Number(bill.billAmount) - paid);

                return (
                  <div
                    key={bill.id}
                    className="space-y-2 rounded-md border border-slate-200 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#0F2544]">
                          {bill.billCode} · Bill #{bill.billNumber} (
                          {bill.billType.replace(/_/g, " ")})
                        </div>
                        <div className="text-slate-500">
                          Date: {formatDate(bill.billDate)} | Amount:{" "}
                          {formatINR(bill.billAmount)} | Paid: {formatINR(paid)}{" "}
                          |{" "}
                          <span className="font-semibold text-red-700">
                            Outstanding: {formatINR(outstanding)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={bill.paymentStatus} />
                        {outstanding > 0 &&
                          permSet.has(PERMISSIONS.PAYMENT_RECORD) && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setPaymentModalBillId(bill.id)}
                            >
                              Record Payment
                            </Button>
                          )}
                      </div>
                    </div>

                    {bill.payments?.length > 0 && (
                      <div className="rounded bg-slate-50 p-2 space-y-1">
                        <div className="text-[11px] font-semibold text-slate-500">
                          Payment History
                        </div>
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {bill.payments.map((p: any) => (
                          <div
                            key={p.id}
                            className="flex justify-between text-[11px]"
                          >
                            <span>
                              {p.paymentCode} · {formatDate(p.paymentDate)} ·{" "}
                              {p.paymentMode} ({p.paymentReference || "—"})
                            </span>
                            <span className="font-semibold text-emerald-700">
                              {formatINR(p.amountReceived)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB: DOCUMENTS */}
      {activeTab === "documents" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Tender Documents</CardTitle>
            {permSet.has(PERMISSIONS.DOCUMENT_UPLOAD) && (
              <Button size="sm" onClick={() => setUploadOpen(true)}>
                <Upload className="h-3.5 w-3.5" />
                Upload File
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {tender.documents.length === 0 ? (
              <p className="text-xs text-slate-400">
                No documents uploaded for this tender yet.
              </p>
            ) : (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              tender.documents.map((doc: any) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-md border border-slate-200 p-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-[#0F2544]" />
                    <div>
                      <div className="font-semibold text-slate-800">
                        {doc.originalName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {doc.category.replace(/_/g, " ")} · Uploaded by{" "}
                        {doc.uploadedBy?.name} on {formatDateTime(doc.uploadedAt)}
                      </div>
                    </div>
                  </div>
                  <a
                    href={`/api/documents/${doc.id}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button type="button" variant="outline" size="sm">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open
                    </Button>
                  </a>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB: ACTIVITY HISTORY */}
      {activeTab === "history" && (
        <Card>
          <CardHeader>
            <CardTitle>Audit & Activity History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {tender.auditLogs.length === 0 ? (
              <p className="text-xs text-slate-400">No activity logs yet.</p>
            ) : (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              tender.auditLogs.map((log: any) => (
                <div
                  key={log.id}
                  className="rounded-md border border-slate-100 bg-slate-50/70 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0F2544]">
                      {log.action} ({log.entityType})
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600">
                    Actor: {log.user?.name || "System"}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* MODALS */}
      <Modal
        open={editTenderOpen}
        onClose={() => setEditTenderOpen(false)}
        title="Edit Tender"
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await updateTenderAction(tender.id, {
              ...tenderForm,
              estimatedAmount: Number(tenderForm.estimatedAmount),
              tenderFee: Number(tenderForm.tenderFee),
              emdAmount: Number(tenderForm.emdAmount),
            });
            if (notifyResult(res, "Tender updated.")) setEditTenderOpen(false);
          }}
        >
          <div className="space-y-1">
            <Label required>Department</Label>
            <Select
              value={tenderForm.departmentId}
              onChange={(e) =>
                setTenderForm({ ...tenderForm, departmentId: e.target.value })
              }
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label required>Work Name</Label>
            <Input
              required
              value={tenderForm.workName}
              onChange={(e) =>
                setTenderForm({ ...tenderForm, workName: e.target.value })
              }
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Est. Amount</Label>
              <Input
                type="number"
                step="0.01"
                value={tenderForm.estimatedAmount}
                onChange={(e) =>
                  setTenderForm({
                    ...tenderForm,
                    estimatedAmount: e.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Tender Fee</Label>
              <Input
                type="number"
                step="0.01"
                value={tenderForm.tenderFee}
                onChange={(e) =>
                  setTenderForm({ ...tenderForm, tenderFee: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>EMD Amount</Label>
              <Input
                type="number"
                step="0.01"
                value={tenderForm.emdAmount}
                onChange={(e) =>
                  setTenderForm({ ...tenderForm, emdAmount: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Status</Label>
              <Select
                value={tenderForm.status}
                onChange={(e) =>
                  setTenderForm({ ...tenderForm, status: e.target.value })
                }
              >
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="UNDER_EVALUATION">Under Evaluation</option>
                <option value="L1">L1</option>
                <option value="NON_L1">Non-L1</option>
                <option value="CANCELLED">Cancelled</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Submission Date</Label>
              <Input
                type="date"
                value={tenderForm.submissionLastDate}
                onChange={(e) =>
                  setTenderForm({
                    ...tenderForm,
                    submissionLastDate: e.target.value,
                  })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditTenderOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={emdModalOpen}
        onClose={() => setEmdModalOpen(false)}
        title="Add EMD Record"
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await createEMDAction({
              tenderId: tender.id,
              emdAmount: Number(emdForm.emdAmount),
              emdType: emdForm.emdType,
              bankName: emdForm.bankName || null,
              instrumentNumber: emdForm.instrumentNumber || null,
              issueDate: emdForm.issueDate || null,
              validityDate: emdForm.validityDate || null,
              submissionDate: emdForm.submissionDate || null,
              status: emdForm.status,
              responsibleUserId: emdForm.responsibleUserId || null,
              remarks: emdForm.remarks || null,
            });
            if (notifyResult(res, "EMD record added.")) setEmdModalOpen(false);
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label required>EMD Amount</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={emdForm.emdAmount}
                onChange={(e) =>
                  setEmdForm({ ...emdForm, emdAmount: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label required>EMD Type</Label>
              <Select
                value={emdForm.emdType}
                onChange={(e) =>
                  setEmdForm({ ...emdForm, emdType: e.target.value })
                }
              >
                <option value="DD">DD</option>
                <option value="FDR">FDR</option>
                <option value="BG">BG</option>
                <option value="ONLINE">Online</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Bank Name</Label>
              <Input
                value={emdForm.bankName}
                onChange={(e) =>
                  setEmdForm({ ...emdForm, bankName: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Instrument Number</Label>
              <Input
                value={emdForm.instrumentNumber}
                onChange={(e) =>
                  setEmdForm({ ...emdForm, instrumentNumber: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Validity / Expiry</Label>
              <Input
                type="date"
                value={emdForm.validityDate}
                onChange={(e) =>
                  setEmdForm({ ...emdForm, validityDate: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Responsible Employee</Label>
              <Select
                value={emdForm.responsibleUserId}
                onChange={(e) =>
                  setEmdForm({ ...emdForm, responsibleUserId: e.target.value })
                }
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEmdModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save EMD</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={resultModalOpen}
        onClose={() => setResultModalOpen(false)}
        title="Record Tender Result"
        description="Automatically triggers L1 (SD + Work Order) or Non-L1 (EMD Release) workflow."
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await recordResultAction({
              tenderId: tender.id,
              ourQuotedAmount: resultForm.ourQuotedAmount
                ? Number(resultForm.ourQuotedAmount)
                : null,
              ourRank: resultForm.ourRank,
              l1BidderName: resultForm.l1BidderName || null,
              l1QuotedAmount: resultForm.l1QuotedAmount
                ? Number(resultForm.l1QuotedAmount)
                : null,
              resultDate: resultForm.resultDate,
              finalResult: resultForm.finalResult,
              remarks: resultForm.remarks || null,
            });
            if (notifyResult(res, "Tender result recorded and workflow updated.")) {
              setResultModalOpen(false);
            }
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label required>Our Rank</Label>
              <Select
                value={resultForm.ourRank}
                onChange={(e) =>
                  setResultForm({ ...resultForm, ourRank: e.target.value })
                }
              >
                <option value="L1">L1</option>
                <option value="L2">L2</option>
                <option value="L3">L3</option>
                <option value="OTHER">Other</option>
                <option value="NOT_SELECTED">Not Selected</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label required>Final Result</Label>
              <Select
                value={resultForm.finalResult}
                onChange={(e) =>
                  setResultForm({ ...resultForm, finalResult: e.target.value })
                }
              >
                <option value="L1">L1</option>
                <option value="L2">L2</option>
                <option value="L3">L3</option>
                <option value="UNSUCCESSFUL">Unsuccessful</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="AWAITED">Awaited</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Our Quoted Amount</Label>
              <Input
                type="number"
                step="0.01"
                value={resultForm.ourQuotedAmount}
                onChange={(e) =>
                  setResultForm({
                    ...resultForm,
                    ourQuotedAmount: e.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label required>Result Date</Label>
              <Input
                type="date"
                required
                value={resultForm.resultDate}
                onChange={(e) =>
                  setResultForm({ ...resultForm, resultDate: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>L1 Bidder Name</Label>
              <Input
                value={resultForm.l1BidderName}
                onChange={(e) =>
                  setResultForm({ ...resultForm, l1BidderName: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>L1 Quoted Amount</Label>
              <Input
                type="number"
                step="0.01"
                value={resultForm.l1QuotedAmount}
                onChange={(e) =>
                  setResultForm({
                    ...resultForm,
                    l1QuotedAmount: e.target.value,
                  })
                }
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Remarks</Label>
            <Textarea
              value={resultForm.remarks}
              onChange={(e) =>
                setResultForm({ ...resultForm, remarks: e.target.value })
              }
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setResultModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Result</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={woModalOpen}
        onClose={() => setWoModalOpen(false)}
        title="Work Order Details"
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await upsertWorkOrderAction(woForm.id, {
              tenderId: tender.id,
              workOrderNumber: woForm.workOrderNumber || null,
              expectedWorkOrderDate: woForm.expectedWorkOrderDate || null,
              workOrderReceivedDate: woForm.workOrderReceivedDate || null,
              workOrderAmount: woForm.workOrderAmount
                ? Number(woForm.workOrderAmount)
                : null,
              status: woForm.status,
              responsibleUserId: woForm.responsibleUserId || null,
              remarks: woForm.remarks || null,
            });
            if (notifyResult(res, "Work Order saved.")) setWoModalOpen(false);
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Work Order Number</Label>
              <Input
                value={woForm.workOrderNumber}
                onChange={(e) =>
                  setWoForm({ ...woForm, workOrderNumber: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select
                value={woForm.status}
                onChange={(e) =>
                  setWoForm({ ...woForm, status: e.target.value })
                }
              >
                <option value="AWAITED">Awaited</option>
                <option value="FOLLOW_UP_REQUIRED">Follow-up Required</option>
                <option value="RECEIVED">Received</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="CLOSED">Closed</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Expected WO Date</Label>
              <Input
                type="date"
                value={woForm.expectedWorkOrderDate}
                onChange={(e) =>
                  setWoForm({
                    ...woForm,
                    expectedWorkOrderDate: e.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Received Date</Label>
              <Input
                type="date"
                value={woForm.workOrderReceivedDate}
                onChange={(e) =>
                  setWoForm({
                    ...woForm,
                    workOrderReceivedDate: e.target.value,
                  })
                }
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Work Order Amount (INR)</Label>
            <Input
              type="number"
              step="0.01"
              value={woForm.workOrderAmount}
              onChange={(e) =>
                setWoForm({ ...woForm, workOrderAmount: e.target.value })
              }
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWoModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Work Order</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={threeAModalOpen}
        onClose={() => setThreeAModalOpen(false)}
        title="Add 3A Activity"
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await upsertThreeAAction(null, {
              tenderId: tender.id,
              requiredAction: threeAForm.requiredAction,
              dueDate: threeAForm.dueDate || null,
              pendingWith: threeAForm.pendingWith || null,
              status: threeAForm.status,
              responsibleUserId: threeAForm.responsibleUserId || null,
              remarks: threeAForm.remarks || null,
            });
            if (notifyResult(res, "3A activity added.")) {
              setThreeAModalOpen(false);
            }
          }}
        >
          <div className="space-y-1">
            <Label required>Required Document / Action</Label>
            <Input
              required
              value={threeAForm.requiredAction}
              onChange={(e) =>
                setThreeAForm({ ...threeAForm, requiredAction: e.target.value })
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Due Date</Label>
              <Input
                type="date"
                value={threeAForm.dueDate}
                onChange={(e) =>
                  setThreeAForm({ ...threeAForm, dueDate: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Pending With</Label>
              <Input
                value={threeAForm.pendingWith}
                onChange={(e) =>
                  setThreeAForm({ ...threeAForm, pendingWith: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setThreeAModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save 3A Activity</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={billModalOpen}
        onClose={() => setBillModalOpen(false)}
        title="Add Bill"
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await createBillAction({
              tenderId: tender.id,
              executionId: billForm.executionId || tender.executions[0]?.id,
              billNumber: billForm.billNumber,
              billDate: billForm.billDate,
              billType: billForm.billType,
              billAmount: Number(billForm.billAmount),
              submissionDate: billForm.submissionDate || null,
              dueDate: billForm.dueDate || null,
              remarks: billForm.remarks || null,
            });
            if (notifyResult(res, "Bill created.")) setBillModalOpen(false);
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label required>Bill Number</Label>
              <Input
                required
                value={billForm.billNumber}
                onChange={(e) =>
                  setBillForm({ ...billForm, billNumber: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label required>Bill Type</Label>
              <Select
                value={billForm.billType}
                onChange={(e) =>
                  setBillForm({ ...billForm, billType: e.target.value })
                }
              >
                <option value="RUNNING_ACCOUNT">Running Account Bill</option>
                <option value="FINAL_BILL">Final Bill</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label required>Bill Amount (INR)</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={billForm.billAmount}
                onChange={(e) =>
                  setBillForm({ ...billForm, billAmount: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label required>Bill Date</Label>
              <Input
                type="date"
                required
                value={billForm.billDate}
                onChange={(e) =>
                  setBillForm({ ...billForm, billDate: e.target.value })
                }
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Due Date</Label>
            <Input
              type="date"
              value={billForm.dueDate}
              onChange={(e) =>
                setBillForm({ ...billForm, dueDate: e.target.value })
              }
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setBillModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Create Bill</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(paymentModalBillId)}
        onClose={() => setPaymentModalBillId(null)}
        title="Record Payment"
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!paymentModalBillId) return;
            const res = await recordPaymentAction(tender.id, {
              billId: paymentModalBillId,
              paymentDate: paymentForm.paymentDate,
              amountReceived: Number(paymentForm.amountReceived),
              paymentMode: paymentForm.paymentMode,
              paymentReference: paymentForm.paymentReference || null,
              bankReference: paymentForm.bankReference || null,
              remarks: paymentForm.remarks || null,
            });
            if (notifyResult(res, "Payment recorded.")) {
              setPaymentModalBillId(null);
            }
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label required>Amount Received (INR)</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={paymentForm.amountReceived}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    amountReceived: e.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label required>Payment Date</Label>
              <Input
                type="date"
                required
                value={paymentForm.paymentDate}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    paymentDate: e.target.value,
                  })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Payment Mode</Label>
              <Select
                value={paymentForm.paymentMode}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    paymentMode: e.target.value,
                  })
                }
              >
                <option value="NEFT">NEFT</option>
                <option value="RTGS">RTGS</option>
                <option value="IMPS">IMPS</option>
                <option value="CHEQUE">Cheque</option>
                <option value="DD">DD</option>
                <option value="CASH">Cash</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Reference / UTR</Label>
              <Input
                value={paymentForm.paymentReference}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    paymentReference: e.target.value,
                  })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPaymentModalBillId(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Record Payment</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Document"
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!uploadFile) return;
            const fd = new FormData();
            fd.append("file", uploadFile);
            fd.append("tenderId", tender.id);
            fd.append("category", uploadCategory);
            fd.append("isConfidential", String(uploadConfidential));
            const res = await fetch("/api/documents/upload", {
              method: "POST",
              body: fd,
            });
            if (res.ok) {
              setUploadOpen(false);
              setBannerSuccess("Document uploaded.");
              setBannerError(null);
              router.refresh();
            } else {
              const data = await res.json();
              setBannerError(data.error ?? "Upload failed");
            }
          }}
        >
          <div className="space-y-1">
            <Label required>Category</Label>
            <Select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
            >
              <option value="TENDER_DOCUMENT">Tender Document</option>
              <option value="EMD_INSTRUMENT">EMD Instrument</option>
              <option value="RESULT_COPY">Result Copy</option>
              <option value="EMD_RELEASE_PROOF">EMD Release Proof</option>
              <option value="SD_INSTRUMENT">SD Instrument</option>
              <option value="WORK_ORDER_COPY">Work Order Copy</option>
              <option value="THREE_A_DOCUMENT">3A Document</option>
              <option value="EXECUTION_DOCUMENT">Execution Document</option>
              <option value="BILL_COPY">Bill Copy</option>
              <option value="COMPLETION_CERTIFICATE">Completion Certificate</option>
            </Select>
          </div>
          <div className="space-y-1">
            <Label required>File (PDF, Image, Excel, Word — max 15 MB)</Label>
            <Input
              type="file"
              required
              onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={uploadConfidential}
              onChange={(e) => setUploadConfidential(e.target.checked)}
            />
            <span>Mark as confidential financial document</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setUploadOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Upload</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
