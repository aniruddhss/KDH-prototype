"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Modal } from "@/components/ui/modal";
import { cn, formatDate, formatINR } from "@/lib/utils";
import { updateClosureAction } from "@/server/actions/project.actions";

interface ClosureRow {
  id: string;
  closureCode: string;
  tenderId: string;
  tenderCode: string;
  workName: string;
  executionId: string;
  executionCode: string;
  executionStatus: string;
  progressPercentage: number;
  completionCertStatus: string;
  finalBillStatus: string;
  sdReleaseStatus: string;
  documentCompletionStatus: string;
  outstandingPayment: number;
  status: string;
  closureDate: string | null;
  closedByName: string | null;
}

type ChecklistField =
  | "completionCertStatus"
  | "finalBillStatus"
  | "sdReleaseStatus"
  | "documentCompletionStatus";

const CHECKLIST_ITEMS: {
  key: ChecklistField;
  label: string;
  hint: string;
}[] = [
  {
    key: "completionCertStatus",
    label: "Completion Certificate",
    hint: "Signed completion certificate uploaded & verified",
  },
  {
    key: "finalBillStatus",
    label: "Final Bill Clearance",
    hint: "Final RA/Final bill submitted and settled",
  },
  {
    key: "sdReleaseStatus",
    label: "Security Deposit (SD) Release",
    hint: "Bank Guarantee / FDR / DD released or closed",
  },
  {
    key: "documentCompletionStatus",
    label: "Document Completion",
    hint: "All 3A, WO, and execution files archived",
  },
];

export function ClosureClient({
  closures: initialClosures,
  canPrepare,
  canApprove,
  isPrototype,
}: {
  closures: ClosureRow[];
  canPrepare: boolean;
  canApprove: boolean;
  isPrototype?: boolean;
}) {
  const router = useRouter();
  const [closures, setClosures] = useState(initialClosures);
  const [editing, setEditing] = useState<ClosureRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    completionCertStatus: "PENDING",
    finalBillStatus: "PENDING",
    sdReleaseStatus: "PENDING",
    documentCompletionStatus: "PENDING",
  });

  function openEdit(row: ClosureRow) {
    setError(null);
    setEditing(row);
    setForm({
      completionCertStatus: row.completionCertStatus,
      finalBillStatus: row.finalBillStatus,
      sdReleaseStatus: row.sdReleaseStatus,
      documentCompletionStatus: row.documentCompletionStatus,
    });
  }

  function isChecked(status: string) {
    return status === "VERIFIED" || status === "NOT_APPLICABLE";
  }

  function toggleItem(key: ChecklistField) {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key] === "VERIFIED" ? "PENDING" : "VERIFIED",
    }));
  }

  function toggleNA(key: ChecklistField) {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key] === "NOT_APPLICABLE" ? "PENDING" : "NOT_APPLICABLE",
    }));
  }

  const verifiedCount = CHECKLIST_ITEMS.filter((item) =>
    isChecked(form[item.key])
  ).length;
  const allChecked = verifiedCount === CHECKLIST_ITEMS.length;
  const canCloseProject =
    allChecked && (editing?.outstandingPayment ?? 0) <= 0.01;

  function computeStatus(approve: boolean): string {
    if (approve) return "CLOSED";
    if (allChecked && (editing?.outstandingPayment ?? 0) <= 0.01) {
      return "READY_FOR_CLOSURE";
    }
    if (form.documentCompletionStatus === "PENDING") {
      return "DOCUMENTATION_PENDING";
    }
    if (form.finalBillStatus === "PENDING") {
      return "FINANCIAL_CLEARANCE_PENDING";
    }
    if (form.sdReleaseStatus === "PENDING") {
      return "SD_RELEASE_PENDING";
    }
    return "PENDING";
  }

  async function saveChecklist(approve: boolean) {
    if (!editing) return;
    setError(null);
    const nextStatus = computeStatus(approve);

    if (isPrototype) {
      setClosures((prev) =>
        prev.map((c) =>
          c.id === editing.id
            ? {
                ...c,
                ...form,
                status: nextStatus,
                closureDate: approve ? new Date().toISOString() : null,
                closedByName: approve ? "Prototype Admin" : null,
              }
            : c
        )
      );
      setNotice(
        approve
          ? `Closed ${editing.tenderCode} (Prototype Mode).`
          : `Saved checklist for ${editing.tenderCode} (Prototype Mode).`
      );
      setEditing(null);
      return;
    }

    const res = await updateClosureAction(editing.id, editing.tenderId, {
      executionId: editing.executionId,
      ...form,
      status: nextStatus,
    });
    if (!res.ok) {
      setError(res.error ?? "Failed to update closure");
      return;
    }
    setNotice(
      approve
        ? `Project ${editing.tenderCode} closed.`
        : `Checklist saved for ${editing.tenderCode}.`
    );
    setEditing(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          11. Final Closure
        </h2>
        <p className="text-xs text-slate-500">
          Projects reaching 100% progress do not auto-close. All checklist items and financial clearances must be verified.
        </p>
      </div>

      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Project Closure Checklist Register</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Closure ID</th>
                <th className="px-4 py-2.5">Tender ID</th>
                <th className="px-4 py-2.5">Work Name</th>
                <th className="px-4 py-2.5">Progress</th>
                <th className="px-4 py-2.5">Checklist</th>
                <th className="px-4 py-2.5">Outstanding</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Closed</th>
                <th className="px-4 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {closures.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No projects in closure tracking yet.
                  </td>
                </tr>
              ) : (
                closures.map((c) => {
                  const doneCount = CHECKLIST_ITEMS.filter((it) =>
                    isChecked(c[it.key])
                  ).length;

                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold">{c.closureCode}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                        <Link href={`/tenders/${c.tenderId}`} className="hover:underline">
                          {c.tenderCode}
                        </Link>
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-2.5">
                        {c.workName}
                      </td>
                      <td className="px-4 py-2.5">{c.progressPercentage}%</td>
                      <td className="px-4 py-2.5 font-semibold">
                        {doneCount} / {CHECKLIST_ITEMS.length}
                      </td>
                      <td className="px-4 py-2.5 font-medium">
                        {formatINR(c.outstandingPayment)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-4 py-2.5">
                        {c.closureDate
                          ? `${formatDate(c.closureDate)} (${c.closedByName})`
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        {(canPrepare || canApprove) && c.status !== "CLOSED" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(c)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Checklist
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Closure Checklist — ${editing?.tenderCode ?? ""}`}
        description={`${verifiedCount} of ${CHECKLIST_ITEMS.length} items verified`}
      >
        <div className="space-y-4">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Checklist Items */}
          <div className="space-y-2">
            {CHECKLIST_ITEMS.map((item) => {
              const val = form[item.key];
              const checked = val === "VERIFIED";
              const isNA = val === "NOT_APPLICABLE";

              return (
                <div
                  key={item.key}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-md border p-3 transition-colors",
                    checked && "border-emerald-200 bg-emerald-50/60",
                    isNA && "border-slate-200 bg-slate-50 opacity-75",
                    !checked && !isNA && "border-slate-200 bg-white"
                  )}
                >
                  <label className="flex flex-1 cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(item.key)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0F2544]"
                    />
                    <div>
                      <div
                        className={cn(
                          "text-xs font-semibold",
                          checked
                            ? "text-emerald-900"
                            : isNA
                            ? "text-slate-500 line-through"
                            : "text-slate-900"
                        )}
                      >
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.hint}
                      </div>
                    </div>
                  </label>

                  <button
                    type="button"
                    onClick={() => toggleNA(item.key)}
                    className={cn(
                      "rounded border px-2 py-0.5 text-[10px] font-semibold",
                      isNA
                        ? "border-slate-400 bg-slate-200 text-slate-800"
                        : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                    )}
                  >
                    {isNA ? "N/A ✓" : "Mark N/A"}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Financial Gate Status */}
          <div
            className={cn(
              "rounded-md border px-3 py-2 text-xs",
              (editing?.outstandingPayment ?? 0) > 0.01
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            )}
          >
            {(editing?.outstandingPayment ?? 0) > 0.01 ? (
              <span>
                Outstanding Payment:{" "}
                <strong>{formatINR(editing?.outstandingPayment)}</strong> —
                clear balance before final closure.
              </span>
            ) : (
              <span>Financial Clearance: ₹0.00 outstanding.</span>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => saveChecklist(false)}
            >
              Save Progress
            </Button>
            {canApprove && (
              <Button
                type="button"
                disabled={!canCloseProject}
                onClick={() => saveChecklist(true)}
                title={
                  !canCloseProject
                    ? "Verify all checklist items and clear outstanding balance first"
                    : "Approve Final Closure"
                }
              >
                <Lock className="h-3.5 w-3.5" />
                Approve &amp; Close
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
