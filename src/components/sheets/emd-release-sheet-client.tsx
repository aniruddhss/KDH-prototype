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
import { upsertEMDReleaseAction } from "@/server/actions/emd.actions";

interface EMDReleaseRow {
  id: string;
  releaseCode: string;
  tenderId: string;
  tender: { tenderCode: string; workName: string };
  emdAmount: string;
  instrumentDetails: string | null;
  releaseRequestDate: Date | string | null;
  receivedDate: Date | string | null;
  status: string;
  responsibleUser: { name: string } | null;
}

export function EMDReleaseSheetClient({
  releases: initialReleases,
  tenders,
  users = [],
  canManage,
  isPrototype,
}: {
  releases: EMDReleaseRow[];
  tenders: { id: string; tenderCode: string; workName: string; emdAmount: string }[];
  users?: { id: string; name: string }[];
  canManage: boolean;
  isPrototype?: boolean;
}) {
  const router = useRouter();
  const [releases, setReleases] = useState(initialReleases);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    id: null as string | null,
    tenderId: tenders[0]?.id ?? "",
    emdAmount: tenders[0]?.emdAmount ?? "",
    instrumentDetails: "",
    releaseRequestDate: "",
    followUpDetails: "",
    receivedDate: "",
    receivedAmount: "",
    status: "REQUEST_PENDING",
    responsibleUserId: "",
    remarks: "",
  });

  function openNew() {
    setError(null);
    setForm({
      id: null,
      tenderId: tenders[0]?.id ?? "",
      emdAmount: tenders[0]?.emdAmount ?? "",
      instrumentDetails: "",
      releaseRequestDate: new Date().toISOString().slice(0, 10),
      followUpDetails: "",
      receivedDate: "",
      receivedAmount: "",
      status: "REQUEST_PENDING",
      responsibleUserId: "",
      remarks: "",
    });
    setModalOpen(true);
  }

  function openEdit(r: EMDReleaseRow) {
    setError(null);
    setForm({
      id: r.id,
      tenderId: r.tenderId,
      emdAmount: r.emdAmount,
      instrumentDetails: r.instrumentDetails ?? "",
      releaseRequestDate: r.releaseRequestDate
        ? String(r.releaseRequestDate).slice(0, 10)
        : "",
      followUpDetails: "",
      receivedDate: r.receivedDate ? String(r.receivedDate).slice(0, 10) : "",
      receivedAmount: "",
      status: r.status,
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
      const newRow: EMDReleaseRow = {
        id: form.id ?? `proto-rel-${Date.now()}`,
        releaseCode: `REL-2026-${String(releases.length + 1).padStart(3, "0")}`,
        tenderId: form.tenderId,
        tender: {
          tenderCode: t?.tenderCode ?? "KDH-2026",
          workName: t?.workName ?? "",
        },
        emdAmount: String(form.emdAmount || 0),
        instrumentDetails: form.instrumentDetails || null,
        releaseRequestDate: form.releaseRequestDate || null,
        receivedDate: form.receivedDate || null,
        status: form.status,
        responsibleUser: null,
      };
      setReleases((prev) =>
        form.id
          ? prev.map((r) => (r.id === form.id ? newRow : r))
          : [newRow, ...prev]
      );
      setModalOpen(false);
      setNotice("Saved EMD Release entry (Prototype Mode).");
      return;
    }

    const res = await upsertEMDReleaseAction(form.id, {
      tenderId: form.tenderId,
      emdAmount: Number(form.emdAmount),
      instrumentDetails: form.instrumentDetails || null,
      releaseRequestDate: form.releaseRequestDate || null,
      followUpDetails: form.followUpDetails || null,
      receivedDate: form.receivedDate || null,
      receivedAmount: form.receivedAmount ? Number(form.receivedAmount) : null,
      status: form.status,
      responsibleUserId: form.responsibleUserId || null,
      remarks: form.remarks || null,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModalOpen(false);
    setNotice("EMD Release saved.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            05. EMD Release Tracker (If Not L1)
          </h2>
          <p className="text-xs text-slate-500">
            Follow up and record EMD refunds for Non-L1 tenders directly on this sheet.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/export?type=emd-release">
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </Button>
          </a>
          {canManage && (
            <Button size="sm" onClick={openNew}>
              <Plus className="h-3.5 w-3.5" />
              Add Release Entry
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
          <CardTitle>EMD Release Register</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Release ID</th>
                <th className="px-4 py-2.5">Tender ID</th>
                <th className="px-4 py-2.5">Work Name</th>
                <th className="px-4 py-2.5">EMD Amount</th>
                <th className="px-4 py-2.5">Instrument Details</th>
                <th className="px-4 py-2.5">Request Date</th>
                <th className="px-4 py-2.5">Received Date</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {releases.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No EMD Release records yet.
                  </td>
                </tr>
              ) : (
                releases.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold">{r.releaseCode}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                      <Link href={`/tenders/${r.tenderId}?tab=emd-release`} className="hover:underline">
                        {r.tender.tenderCode}
                      </Link>
                    </td>
                    <td className="max-w-[220px] truncate px-4 py-2.5">
                      {r.tender.workName}
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      {formatINR(r.emdAmount)}
                    </td>
                    <td className="px-4 py-2.5">{r.instrumentDetails || "—"}</td>
                    <td className="px-4 py-2.5">{formatDate(r.releaseRequestDate)}</td>
                    <td className="px-4 py-2.5">{formatDate(r.receivedDate)}</td>
                    <td className="px-4 py-2.5">
                      {canManage ? (
                        <Select
                          className="h-8 w-44 text-xs"
                          value={r.status}
                          onChange={async (e) => {
                            const next = e.target.value;
                            if (isPrototype) {
                              setReleases((prev) =>
                                prev.map((item) =>
                                  item.id === r.id ? { ...item, status: next } : item
                                )
                              );
                              return;
                            }
                            await upsertEMDReleaseAction(r.id, {
                              tenderId: r.tenderId,
                              emdAmount: Number(r.emdAmount),
                              instrumentDetails: r.instrumentDetails,
                              status: next,
                            });
                            router.refresh();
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? "Update EMD Release Entry" : "Add EMD Release Entry"}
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
              onChange={(e) => {
                const t = tenders.find((x) => x.id === e.target.value);
                setForm({
                  ...form,
                  tenderId: e.target.value,
                  emdAmount: t?.emdAmount ?? form.emdAmount,
                });
              }}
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
              <Label>Status</Label>
              <Select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="NOT_REQUESTED">Not Requested</option>
                <option value="REQUEST_PENDING">Request Pending</option>
                <option value="FOLLOW_UP_REQUIRED">Follow-up Required</option>
                <option value="APPLIED">Applied</option>
                <option value="PROCESSING">Processing</option>
                <option value="RECEIVED">Received</option>
                <option value="CLOSED">Closed</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>DD / FDR / BG Details</Label>
              <Input
                value={form.instrumentDetails}
                onChange={(e) =>
                  setForm({ ...form, instrumentDetails: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Release Request Date</Label>
              <Input
                type="date"
                value={form.releaseRequestDate}
                onChange={(e) =>
                  setForm({ ...form, releaseRequestDate: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Received Date</Label>
              <Input
                type="date"
                value={form.receivedDate}
                onChange={(e) =>
                  setForm({ ...form, receivedDate: e.target.value })
                }
              />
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
            <Button type="submit">Save Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
