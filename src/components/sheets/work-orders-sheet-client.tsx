"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Play, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatINR } from "@/lib/utils";
import {
  initiateExecutionAction,
  upsertWorkOrderAction,
} from "@/server/actions/project.actions";

interface WorkOrderRow {
  id: string;
  woCode: string;
  tenderId: string;
  tender: { tenderCode: string; workName: string };
  workOrderNumber: string | null;
  workOrderAmount: string | null;
  expectedWorkOrderDate: Date | string | null;
  workOrderReceivedDate: Date | string | null;
  status: string;
  executionsCount: number;
}

export function WorkOrdersSheetClient({
  workOrders: initialWos,
  tenders,
  canManage,
  canInitiateExecution,
  isPrototype,
}: {
  workOrders: WorkOrderRow[];
  tenders: { id: string; tenderCode: string; workName: string; estimatedAmount: string }[];
  canManage: boolean;
  canInitiateExecution: boolean;
  isPrototype?: boolean;
}) {
  const router = useRouter();
  const [workOrders, setWorkOrders] = useState(initialWos);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    id: null as string | null,
    tenderId: tenders[0]?.id ?? "",
    workOrderNumber: "",
    workOrderAmount: tenders[0]?.estimatedAmount ?? "",
    expectedWorkOrderDate: "",
    workOrderReceivedDate: "",
    originalStatus: "PENDING",
    photocopyStatus: "PENDING",
    agency: "",
    transferredToAnnexure2: false,
    transferredToSdSheet: false,
    verifiedByAdmin: false,
    status: "AWAITED",
    remarks: "",
  });

  function openNew() {
    setError(null);
    setForm({
      id: null,
      tenderId: tenders[0]?.id ?? "",
      workOrderNumber: "",
      workOrderAmount: tenders[0]?.estimatedAmount ?? "",
      expectedWorkOrderDate: "",
      workOrderReceivedDate: "",
      originalStatus: "PENDING",
      photocopyStatus: "PENDING",
      agency: "",
      transferredToAnnexure2: false,
      transferredToSdSheet: false,
      verifiedByAdmin: false,
      status: "AWAITED",
      remarks: "",
    });
    setModalOpen(true);
  }

  function openEdit(wo: WorkOrderRow) {
    setError(null);
    setForm({
      id: wo.id,
      tenderId: wo.tenderId,
      workOrderNumber: wo.workOrderNumber ?? "",
      workOrderAmount: wo.workOrderAmount ?? "",
      expectedWorkOrderDate: wo.expectedWorkOrderDate
        ? String(wo.expectedWorkOrderDate).slice(0, 10)
        : "",
      workOrderReceivedDate: wo.workOrderReceivedDate
        ? String(wo.workOrderReceivedDate).slice(0, 10)
        : "",
      originalStatus: "PENDING",
      photocopyStatus: "PENDING",
      agency: "",
      transferredToAnnexure2: false,
      transferredToSdSheet: false,
      verifiedByAdmin: false,
      status: wo.status,
      remarks: "",
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isPrototype) {
      const t = tenders.find((x) => x.id === form.tenderId);
      const newRow: WorkOrderRow = {
        id: form.id ?? `proto-wo-${Date.now()}`,
        woCode: `WO-2026-${String(workOrders.length + 1).padStart(3, "0")}`,
        tenderId: form.tenderId,
        tender: {
          tenderCode: t?.tenderCode ?? "KDH-2026",
          workName: t?.workName ?? "",
        },
        workOrderNumber: form.workOrderNumber || null,
        workOrderAmount: form.workOrderAmount || null,
        expectedWorkOrderDate: form.expectedWorkOrderDate || null,
        workOrderReceivedDate: form.workOrderReceivedDate || null,
        status: form.status,
        executionsCount: 0,
      };
      setWorkOrders((prev) =>
        form.id
          ? prev.map((w) => (w.id === form.id ? { ...w, ...newRow, woCode: w.woCode, executionsCount: w.executionsCount } : w))
          : [newRow, ...prev]
      );
      setModalOpen(false);
      setNotice("Saved Work Order entry (Prototype Mode).");
      return;
    }

    const res = await upsertWorkOrderAction(form.id, {
      tenderId: form.tenderId,
      workOrderNumber: form.workOrderNumber || null,
      workOrderAmount: form.workOrderAmount
        ? Number(form.workOrderAmount)
        : null,
      expectedWorkOrderDate: form.expectedWorkOrderDate || null,
      workOrderReceivedDate: form.workOrderReceivedDate || null,
      originalStatus: form.originalStatus,
      photocopyStatus: form.photocopyStatus,
      agency: form.agency || null,
      transferredToAnnexure2: form.transferredToAnnexure2,
      transferredToSdSheet: form.transferredToSdSheet,
      verifiedByAdmin: form.verifiedByAdmin,
      status: form.status,
      remarks: form.remarks || null,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModalOpen(false);
    setNotice("Work Order saved.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            07. Work Order Pending Sheet
          </h2>
          <p className="text-xs text-slate-500">
            Enter Work Order numbers, receipt dates, and initiate project execution directly.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/export?type=work-orders">
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </Button>
          </a>
          {canManage && (
            <Button size="sm" onClick={openNew}>
              <Plus className="h-3.5 w-3.5" />
              Add Work Order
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
          <CardTitle>Work Orders</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">WO Code</th>
                <th className="px-4 py-2.5">Tender ID</th>
                <th className="px-4 py-2.5">Work Name</th>
                <th className="px-4 py-2.5">WO Number</th>
                <th className="px-4 py-2.5">WO Amount</th>
                <th className="px-4 py-2.5">Expected</th>
                <th className="px-4 py-2.5">Received</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {workOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No Work Orders yet.
                  </td>
                </tr>
              ) : (
                workOrders.map((wo) => (
                  <tr key={wo.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold">{wo.woCode}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                      <Link href={`/tenders/${wo.tenderId}?tab=work-orders`} className="hover:underline">
                        {wo.tender.tenderCode}
                      </Link>
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-2.5">
                      {wo.tender.workName}
                    </td>
                    <td className="px-4 py-2.5">{wo.workOrderNumber || "—"}</td>
                    <td className="px-4 py-2.5 font-medium">
                      {formatINR(wo.workOrderAmount)}
                    </td>
                    <td className="px-4 py-2.5">{formatDate(wo.expectedWorkOrderDate)}</td>
                    <td className="px-4 py-2.5">{formatDate(wo.workOrderReceivedDate)}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={wo.status} />
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        {canManage && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(wo)}
                          >
                            Edit
                          </Button>
                        )}
                        {wo.status === "RECEIVED" &&
                          wo.executionsCount === 0 &&
                          canInitiateExecution && (
                            <Button
                              size="sm"
                              onClick={async () => {
                                if (isPrototype) {
                                  setWorkOrders((prev) =>
                                    prev.map((w) =>
                                      w.id === wo.id
                                        ? { ...w, executionsCount: 1 }
                                        : w
                                    )
                                  );
                                  setNotice(
                                    `Initiated Project Execution for ${wo.tender.tenderCode} (Prototype Mode).`
                                  );
                                  return;
                                }
                                await initiateExecutionAction(wo.id, wo.tenderId);
                                router.refresh();
                              }}
                            >
                              <Play className="h-3 w-3" />
                              Start Execution
                            </Button>
                          )}
                      </div>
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
        title={form.id ? "Update Work Order" : "Add Work Order"}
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
              disabled={Boolean(form.id)}
              value={form.tenderId}
              onChange={(e) => {
                const t = tenders.find((x) => x.id === e.target.value);
                setForm({
                  ...form,
                  tenderId: e.target.value,
                  workOrderAmount: t?.estimatedAmount ?? form.workOrderAmount,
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
              <Label>Work Order Number</Label>
              <Input
                value={form.workOrderNumber}
                onChange={(e) =>
                  setForm({ ...form, workOrderNumber: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="AWAITED">Awaited</option>
                <option value="FOLLOW_UP_REQUIRED">Follow-up Required</option>
                <option value="RECEIVED">Received</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="CLOSED">Closed</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>WO Amount (INR)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.workOrderAmount}
                onChange={(e) =>
                  setForm({ ...form, workOrderAmount: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Expected Date</Label>
              <Input
                type="date"
                value={form.expectedWorkOrderDate}
                onChange={(e) =>
                  setForm({ ...form, expectedWorkOrderDate: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Received Date</Label>
              <Input
                type="date"
                value={form.workOrderReceivedDate}
                onChange={(e) =>
                  setForm({ ...form, workOrderReceivedDate: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Original WO</Label>
              <Select
                value={form.originalStatus}
                onChange={(e) =>
                  setForm({ ...form, originalStatus: e.target.value })
                }
              >
                <option value="PENDING">Pending</option>
                <option value="RECEIVED">Received</option>
                <option value="NOT_REQUIRED">Not Required</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Photocopy</Label>
              <Select
                value={form.photocopyStatus}
                onChange={(e) =>
                  setForm({ ...form, photocopyStatus: e.target.value })
                }
              >
                <option value="PENDING">Pending</option>
                <option value="RECEIVED">Received</option>
                <option value="NOT_REQUIRED">Not Required</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Agency</Label>
              <Input
                value={form.agency}
                onChange={(e) => setForm({ ...form, agency: e.target.value })}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.transferredToAnnexure2}
                onChange={(e) =>
                  setForm({
                    ...form,
                    transferredToAnnexure2: e.target.checked,
                  })
                }
              />
              <span>Transferred to Annexure-II</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.transferredToSdSheet}
                onChange={(e) =>
                  setForm({ ...form, transferredToSdSheet: e.target.checked })
                }
              />
              <span>Transferred to SD Sheet</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.verifiedByAdmin}
                onChange={(e) =>
                  setForm({ ...form, verifiedByAdmin: e.target.checked })
                }
              />
              <span>Admin Checked</span>
            </label>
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
            <Button type="submit">Save Work Order</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
