"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatINR } from "@/lib/utils";
import { createEMDAction, updateEMDAction } from "@/server/actions/emd.actions";

interface TenderOption {
  id: string;
  tenderCode: string;
  workName: string;
  emdAmount: string;
}

interface EMDPendingRow {
  tenderId: string;
  tenderCode: string;
  workName: string;
  departmentName: string;
  emdAmount: string;
  requiredByDate: Date | string;
  pendingReason: string;
  responsiblePerson: string | null;
  currentStatus: string;
  daysRemaining: number | null;
  urgency: string;
}

interface EMDRecordRow {
  id: string;
  emdCode: string;
  tenderId: string;
  tender: { tenderCode: string; workName: string };
  emdAmount: string;
  emdType: string;
  bankName: string | null;
  instrumentNumber: string | null;
  validityDate: Date | string | null;
  status: string;
}

export function EMDSheetClient({
  activeTab,
  pendingItems,
  emdRecords: initialRecords,
  tenders,
  users,
  canManage,
  isPrototype,
}: {
  activeTab: "pending" | "records";
  pendingItems: EMDPendingRow[];
  emdRecords: EMDRecordRow[];
  tenders: TenderOption[];
  users: { id: string; name: string }[];
  canManage: boolean;
  isPrototype?: boolean;
}) {
  const router = useRouter();
  const [records, setRecords] = useState(initialRecords);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    id: null as string | null,
    tenderId: tenders[0]?.id ?? "",
    emdAmount: tenders[0]?.emdAmount ?? "",
    emdType: "DD",
    bankName: "",
    instrumentNumber: "",
    issueDate: "",
    validityDate: "",
    submissionDate: "",
    emdPaidBy: "KDH",
    deptContactName: "",
    deptContactNumber: "",
    expectedReleaseDays: "",
    status: "PENDING_PREPARATION",
    responsibleUserId: "",
    remarks: "",
  });

  function openNew() {
    setError(null);
    setForm({
      id: null,
      tenderId: tenders[0]?.id ?? "",
      emdAmount: tenders[0]?.emdAmount ?? "",
      emdType: "DD",
      bankName: "",
      instrumentNumber: "",
      issueDate: "",
      validityDate: "",
      submissionDate: "",
      emdPaidBy: "KDH",
      deptContactName: "",
      deptContactNumber: "",
      expectedReleaseDays: "",
      status: "PENDING_PREPARATION",
      responsibleUserId: "",
      remarks: "",
    });
    setModalOpen(true);
  }

  function openEdit(r: EMDRecordRow) {
    setError(null);
    setForm({
      id: r.id,
      tenderId: r.tenderId,
      emdAmount: r.emdAmount,
      emdType: r.emdType,
      bankName: r.bankName ?? "",
      instrumentNumber: r.instrumentNumber ?? "",
      issueDate: "",
      validityDate: r.validityDate ? String(r.validityDate).slice(0, 10) : "",
      submissionDate: "",
      emdPaidBy: "KDH",
      deptContactName: "",
      deptContactNumber: "",
      expectedReleaseDays: "",
      status: r.status,
      responsibleUserId: "",
      remarks: "",
    });
    setModalOpen(true);
  }

  function handleTenderChange(tenderId: string) {
    const t = tenders.find((x) => x.id === tenderId);
    setForm((prev) => ({
      ...prev,
      tenderId,
      emdAmount: t?.emdAmount ?? prev.emdAmount,
    }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isPrototype) {
      const t = tenders.find((x) => x.id === form.tenderId);
      const newRec: EMDRecordRow = {
        id: form.id ?? `proto-emd-${Date.now()}`,
        emdCode: `EMD-2026-${String(records.length + 1).padStart(3, "0")}`,
        tenderId: form.tenderId,
        tender: {
          tenderCode: t?.tenderCode ?? "KDH-2026",
          workName: t?.workName ?? "",
        },
        emdAmount: String(form.emdAmount || 0),
        emdType: form.emdType,
        bankName: form.bankName || null,
        instrumentNumber: form.instrumentNumber || null,
        validityDate: form.validityDate || null,
        status: form.status,
      };
      setRecords((prev) =>
        form.id
          ? prev.map((item) =>
              item.id === form.id ? { ...newRec, emdCode: item.emdCode } : item
            )
          : [newRec, ...prev]
      );
      setModalOpen(false);
      setNotice(`Saved EMD entry (Prototype Mode).`);
      return;
    }

    const res = form.id
      ? await updateEMDAction(form.id, form.tenderId, {
          emdAmount: Number(form.emdAmount),
          emdType: form.emdType,
          bankName: form.bankName || null,
          instrumentNumber: form.instrumentNumber || null,
          issueDate: form.issueDate || null,
          validityDate: form.validityDate || null,
          submissionDate: form.submissionDate || null,
          emdPaidBy: form.emdPaidBy || null,
          deptContactName: form.deptContactName || null,
          deptContactNumber: form.deptContactNumber || null,
          expectedReleaseDays: form.expectedReleaseDays
            ? Number(form.expectedReleaseDays)
            : null,
          status: form.status,
          responsibleUserId: form.responsibleUserId || null,
          remarks: form.remarks || null,
        })
      : await createEMDAction({
      tenderId: form.tenderId,
      emdAmount: Number(form.emdAmount),
      emdType: form.emdType,
      bankName: form.bankName || null,
      instrumentNumber: form.instrumentNumber || null,
      issueDate: form.issueDate || null,
      validityDate: form.validityDate || null,
      submissionDate: form.submissionDate || null,
      emdPaidBy: form.emdPaidBy || null,
      deptContactName: form.deptContactName || null,
      deptContactNumber: form.deptContactNumber || null,
      expectedReleaseDays: form.expectedReleaseDays
        ? Number(form.expectedReleaseDays)
        : null,
      status: form.status,
      responsibleUserId: form.responsibleUserId || null,
      remarks: form.remarks || null,
    });

    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModalOpen(false);
    setNotice("EMD record saved.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            EMD Management &amp; Computed Pending
          </h2>
          <p className="text-xs text-slate-500">
            Enter EMD instruments directly here. Pending list updates automatically from active tenders.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/export?type=emd-pending">
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export Pending
            </Button>
          </a>
          <a href="/api/export?type=emd">
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export All EMDs
            </Button>
          </a>
          {canManage && (
            <Button size="sm" onClick={openNew}>
              <Plus className="h-3.5 w-3.5" />
              Add EMD Entry
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        <Link
          href="/emd?tab=pending"
          className={`border-b-2 px-3 py-2 text-xs font-semibold ${
            activeTab === "pending"
              ? "border-[#0F2544] text-[#0F2544]"
              : "border-transparent text-slate-500"
          }`}
        >
          03. EMD Pending ({pendingItems.length})
        </Link>
        <Link
          href="/emd?tab=records"
          className={`border-b-2 px-3 py-2 text-xs font-semibold ${
            activeTab === "records"
              ? "border-[#0F2544] text-[#0F2544]"
              : "border-transparent text-slate-500"
          }`}
        >
          02. EMD List ({records.length})
        </Link>
      </div>

      {activeTab === "pending" ? (
        <Card>
          <CardHeader>
            <CardTitle>Automatically Calculated EMD Pending List</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Tender ID</th>
                  <th className="px-4 py-2.5">Work Name</th>
                  <th className="px-4 py-2.5">EMD Amount</th>
                  <th className="px-4 py-2.5">Required By</th>
                  <th className="px-4 py-2.5">Days Left</th>
                  <th className="px-4 py-2.5">Pending Reason</th>
                  <th className="px-4 py-2.5">Urgency</th>
                  <th className="px-4 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                      No pending EMD items.
                    </td>
                  </tr>
                ) : (
                  pendingItems.map((item) => (
                    <tr key={item.tenderId} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                        <Link href={`/tenders/${item.tenderId}?tab=emd`} className="hover:underline">
                          {item.tenderCode}
                        </Link>
                      </td>
                      <td className="max-w-[260px] truncate px-4 py-2.5">
                        {item.workName}
                      </td>
                      <td className="px-4 py-2.5 font-medium">
                        {formatINR(item.emdAmount)}
                      </td>
                      <td className="px-4 py-2.5">{formatDate(item.requiredByDate)}</td>
                      <td className="px-4 py-2.5">
                        {item.daysRemaining !== null ? `${item.daysRemaining}d` : "—"}
                      </td>
                      <td className="px-4 py-2.5">{item.pendingReason}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={item.urgency} />
                      </td>
                      <td className="px-4 py-2.5">
                        {canManage && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              handleTenderChange(item.tenderId);
                              setModalOpen(true);
                            }}
                          >
                            Enter EMD
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>EMD Instrument Register</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">EMD Code</th>
                  <th className="px-4 py-2.5">Tender ID</th>
                  <th className="px-4 py-2.5">Work Name</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Amount</th>
                  <th className="px-4 py-2.5">Bank / Instrument</th>
                  <th className="px-4 py-2.5">Validity</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                      No EMD records created yet.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold">{r.emdCode}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                        <Link href={`/tenders/${r.tenderId}?tab=emd`} className="hover:underline">
                          {r.tender.tenderCode}
                        </Link>
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-2.5">
                        {r.tender.workName}
                      </td>
                      <td className="px-4 py-2.5">{r.emdType}</td>
                      <td className="px-4 py-2.5 font-medium">
                        {formatINR(r.emdAmount)}
                      </td>
                      <td className="px-4 py-2.5">
                        {[r.bankName, r.instrumentNumber].filter(Boolean).join(" / ") || "—"}
                      </td>
                      <td className="px-4 py-2.5">{formatDate(r.validityDate)}</td>
                      <td className="px-4 py-2.5">
                        {canManage ? (
                          <Select
                            className="h-8 w-40 text-xs"
                            value={r.status}
                            onChange={async (e) => {
                              const next = e.target.value;
                              if (isPrototype) {
                                setRecords((prev) =>
                                  prev.map((item) =>
                                    item.id === r.id ? { ...item, status: next } : item
                                  )
                                );
                                return;
                              }
                              await updateEMDAction(r.id, r.tenderId, { status: next });
                              router.refresh();
                            }}
                          >
                            <option value="PENDING_PREPARATION">Pending Preparation</option>
                            <option value="PREPARED">Prepared</option>
                            <option value="SUBMITTED">Submitted</option>
                            <option value="ACKNOWLEDGED">Acknowledged</option>
                            <option value="CANCELLED">Cancelled</option>
                          </Select>
                        ) : (
                          <StatusBadge status={r.status} />
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {canManage && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(r)}
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? "Update EMD Entry" : "Add EMD Entry"}
      >
        <form onSubmit={handleCreate} className="space-y-3">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="space-y-1">
            <Label required>Tender ID</Label>
            <Select
              required
              value={form.tenderId}
              onChange={(e) => handleTenderChange(e.target.value)}
            >
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tenderCode} — {t.workName}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label required>EMD Amount (INR)</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={form.emdAmount}
                onChange={(e) => setForm({ ...form, emdAmount: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label required>EMD Type</Label>
              <Select
                value={form.emdType}
                onChange={(e) => setForm({ ...form, emdType: e.target.value })}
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
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Instrument Number</Label>
              <Input
                value={form.instrumentNumber}
                onChange={(e) =>
                  setForm({ ...form, instrumentNumber: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Issue Date</Label>
              <Input
                type="date"
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Validity / Expiry</Label>
              <Input
                type="date"
                value={form.validityDate}
                onChange={(e) =>
                  setForm({ ...form, validityDate: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="PENDING_PREPARATION">Pending Preparation</option>
                <option value="PREPARED">Prepared</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="ACKNOWLEDGED">Acknowledged</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>EMD Paid By</Label>
              <Input
                value={form.emdPaidBy}
                onChange={(e) => setForm({ ...form, emdPaidBy: e.target.value })}
                placeholder="KDH / Sub-Contractor"
              />
            </div>
            <div className="space-y-1">
              <Label>Dept Contact Name</Label>
              <Input
                value={form.deptContactName}
                onChange={(e) =>
                  setForm({ ...form, deptContactName: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Expected Release (Days)</Label>
              <Input
                type="number"
                min={0}
                value={form.expectedReleaseDays}
                onChange={(e) =>
                  setForm({ ...form, expectedReleaseDays: e.target.value })
                }
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Responsible Employee</Label>
            <Select
              value={form.responsibleUserId}
              onChange={(e) =>
                setForm({ ...form, responsibleUserId: e.target.value })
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
          <div className="space-y-1">
            <Label>Remarks</Label>
            <Textarea
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save EMD Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
