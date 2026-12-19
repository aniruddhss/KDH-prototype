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
import { daysUntil, formatDate, formatINR } from "@/lib/utils";
import { upsertSDAction } from "@/server/actions/emd.actions";

interface SDRow {
  id: string;
  sdCode: string;
  tenderId: string;
  tender: { tenderCode: string; workName: string };
  sdAmount: string;
  sdType: string;
  bankName: string | null;
  instrumentNumber: string | null;
  validityDate: Date | string | null;
  status: string;
}

export function SDSheetClient({
  sds: initialSds,
  tenders,
  users = [],
  canManage,
  isPrototype,
}: {
  sds: SDRow[];
  tenders: { id: string; tenderCode: string; workName: string }[];
  users?: { id: string; name: string }[];
  canManage: boolean;
  isPrototype?: boolean;
}) {
  const router = useRouter();
  const [sds, setSds] = useState(initialSds);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    id: null as string | null,
    tenderId: tenders[0]?.id ?? "",
    sdAmount: "",
    sdType: "BG",
    bankName: "",
    instrumentNumber: "",
    submissionDate: "",
    validityDate: "",
    zone: "",
    subContractorName: "",
    subContractorAmount: "0",
    stampDetails: "",
    status: "IN_PREPARATION",
    responsibleUserId: "",
    remarks: "",
  });

  function openNew() {
    setError(null);
    setForm({
      id: null,
      tenderId: tenders[0]?.id ?? "",
      sdAmount: "",
      sdType: "BG",
      bankName: "",
      instrumentNumber: "",
      submissionDate: "",
      validityDate: "",
      zone: "",
      subContractorName: "",
      subContractorAmount: "0",
      stampDetails: "",
      status: "IN_PREPARATION",
      responsibleUserId: "",
      remarks: "",
    });
    setModalOpen(true);
  }

  function openEdit(sd: SDRow) {
    setError(null);
    setForm({
      id: sd.id,
      tenderId: sd.tenderId,
      sdAmount: sd.sdAmount,
      sdType: sd.sdType,
      bankName: sd.bankName ?? "",
      instrumentNumber: sd.instrumentNumber ?? "",
      submissionDate: "",
      validityDate: sd.validityDate ? String(sd.validityDate).slice(0, 10) : "",
      zone: "",
      subContractorName: "",
      subContractorAmount: "0",
      stampDetails: "",
      status: sd.status,
      responsibleUserId: "",
      remarks: "",
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isPrototype) {
      const t = tenders.find((x) => x.id === form.tenderId);
      const newRow: SDRow = {
        id: form.id ?? `proto-sd-${Date.now()}`,
        sdCode: `SD-2026-${String(sds.length + 1).padStart(3, "0")}`,
        tenderId: form.tenderId,
        tender: {
          tenderCode: t?.tenderCode ?? "KDH-2026",
          workName: t?.workName ?? "",
        },
        sdAmount: String(form.sdAmount || 0),
        sdType: form.sdType,
        bankName: form.bankName || null,
        instrumentNumber: form.instrumentNumber || null,
        validityDate: form.validityDate || null,
        status: form.status,
      };
      setSds((prev) =>
        form.id
          ? prev.map((s) => (s.id === form.id ? { ...newRow, sdCode: s.sdCode } : s))
          : [newRow, ...prev]
      );
      setModalOpen(false);
      setNotice(`Saved Security Deposit (Prototype Mode).`);
      return;
    }

    const res = await upsertSDAction(form.id, {
      tenderId: form.tenderId,
      sdAmount: Number(form.sdAmount),
      sdType: form.sdType,
      bankName: form.bankName || null,
      instrumentNumber: form.instrumentNumber || null,
      submissionDate: form.submissionDate || null,
      validityDate: form.validityDate || null,
      zone: form.zone || null,
      subContractorName: form.subContractorName || null,
      subContractorAmount: Number(form.subContractorAmount || 0),
      stampDetails: form.stampDetails || null,
      status: form.status,
      responsibleUserId: form.responsibleUserId || null,
      remarks: form.remarks || null,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModalOpen(false);
    setNotice("Security Deposit entry saved.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            06. SD Sheet (If L1)
          </h2>
          <p className="text-xs text-slate-500">
            Enter Security Deposit DD/FDR/BG instruments, expiry dates, and update submission status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/export?type=security-deposits">
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </Button>
          </a>
          {canManage && (
            <Button size="sm" onClick={openNew}>
              <Plus className="h-3.5 w-3.5" />
              Add SD Entry
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Security Deposit Register</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">SD Code</th>
                <th className="px-4 py-2.5">Tender ID</th>
                <th className="px-4 py-2.5">Work Name</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">SD Amount</th>
                <th className="px-4 py-2.5">Bank / Instrument</th>
                <th className="px-4 py-2.5">Validity</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sds.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No Security Deposit records yet.
                  </td>
                </tr>
              ) : (
                sds.map((sd) => {
                  const expDays = daysUntil(sd.validityDate);
                  return (
                    <tr key={sd.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold">{sd.sdCode}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                        <Link href={`/tenders/${sd.tenderId}?tab=security-deposit`} className="hover:underline">
                          {sd.tender.tenderCode}
                        </Link>
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-2.5">
                        {sd.tender.workName}
                      </td>
                      <td className="px-4 py-2.5">{sd.sdType}</td>
                      <td className="px-4 py-2.5 font-medium">
                        {formatINR(sd.sdAmount)}
                      </td>
                      <td className="px-4 py-2.5">
                        {[sd.bankName, sd.instrumentNumber].filter(Boolean).join(" / ") || "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        {formatDate(sd.validityDate)}
                        {expDays !== null && expDays <= 30 && (
                          <span className="ml-1.5 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                            {expDays < 0 ? "Expired" : `${expDays}d left`}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {canManage ? (
                          <Select
                            className="h-8 w-40 text-xs"
                            value={sd.status}
                            onChange={async (e) => {
                              const next = e.target.value;
                              if (isPrototype) {
                                setSds((prev) =>
                                  prev.map((item) =>
                                    item.id === sd.id ? { ...item, status: next } : item
                                  )
                                );
                                return;
                              }
                              await upsertSDAction(sd.id, {
                                tenderId: sd.tenderId,
                                sdAmount: Number(sd.sdAmount),
                                sdType: sd.sdType,
                                status: next,
                              });
                              router.refresh();
                            }}
                          >
                            <option value="PENDING">Pending</option>
                            <option value="IN_PREPARATION">In Preparation</option>
                            <option value="SUBMITTED">Submitted</option>
                            <option value="ACKNOWLEDGED">Acknowledged</option>
                            <option value="RELEASED">Released</option>
                            <option value="CLOSED">Closed</option>
                          </Select>
                        ) : (
                          <StatusBadge status={sd.status} />
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {canManage && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(sd)}
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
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
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? "Update Security Deposit Entry" : "Add Security Deposit Entry"}
      >
        <form onSubmit={handleSave} className="space-y-3">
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
              onChange={(e) => setForm({ ...form, tenderId: e.target.value })}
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
              <Label required>SD Amount (INR)</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={form.sdAmount}
                onChange={(e) => setForm({ ...form, sdAmount: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label required>SD Type</Label>
              <Select
                value={form.sdType}
                onChange={(e) => setForm({ ...form, sdType: e.target.value })}
              >
                <option value="BG">BG</option>
                <option value="FDR">FDR</option>
                <option value="DD">DD</option>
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
              <Label>Submission Date</Label>
              <Input
                type="date"
                value={form.submissionDate}
                onChange={(e) =>
                  setForm({ ...form, submissionDate: e.target.value })
                }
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
                <option value="PENDING">Pending</option>
                <option value="IN_PREPARATION">In Preparation</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="ACKNOWLEDGED">Acknowledged</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Zone</Label>
              <Input
                value={form.zone}
                onChange={(e) => setForm({ ...form, zone: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Sub-Contractor</Label>
              <Input
                value={form.subContractorName}
                onChange={(e) =>
                  setForm({ ...form, subContractorName: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Paid by Sub-Cont. (INR)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.subContractorAmount}
                onChange={(e) =>
                  setForm({ ...form, subContractorAmount: e.target.value })
                }
              />
            </div>
          </div>
          <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700">
            Investment Done by KDH:{" "}
            <strong>
              {formatINR(
                Math.max(
                  0,
                  Number(form.sdAmount || 0) -
                    Number(form.subContractorAmount || 0)
                )
              )}
            </strong>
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
            <Button type="submit">Save SD Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
