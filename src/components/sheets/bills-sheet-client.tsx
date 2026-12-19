"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Plus, IndianRupee } from "lucide-react";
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
  createBillAction,
  recordPaymentAction,
} from "@/server/actions/project.actions";

interface BillRow {
  id: string;
  billCode: string;
  tenderId: string;
  tender: { tenderCode: string };
  billNumber: string;
  billDate: Date | string;
  billType: string;
  billAmount: string;
  dueDate: Date | string | null;
  paymentStatus: string;
  payments: {
    id: string;
    paymentCode: string;
    paymentDate: Date | string;
    amountReceived: string;
    paymentMode: string;
    paymentReference: string | null;
  }[];
}

interface ExecutionOption {
  id: string;
  executionCode: string;
  tenderId: string;
  tenderCode: string;
  workName: string;
}

export function BillsSheetClient({
  bills: initialBills,
  executions,
  canManageBills,
  canRecordPayments,
  isPrototype,
}: {
  bills: BillRow[];
  executions: ExecutionOption[];
  canManageBills: boolean;
  canRecordPayments: boolean;
  isPrototype?: boolean;
}) {
  const router = useRouter();
  const [bills, setBills] = useState(initialBills);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [paymentBill, setPaymentBill] = useState<BillRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [billForm, setBillForm] = useState({
    executionId: executions[0]?.id ?? "",
    billNumber: "",
    billDate: new Date().toISOString().slice(0, 10),
    billType: "RUNNING_ACCOUNT",
    billAmount: "",
    dueDate: "",
    remarks: "",
  });

  const [payForm, setPayForm] = useState({
    paymentDate: new Date().toISOString().slice(0, 10),
    amountReceived: "",
    paymentMode: "NEFT",
    paymentReference: "",
    remarks: "",
  });

  async function handleCreateBill(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const exec = executions.find((x) => x.id === billForm.executionId);
    if (!exec) {
      setError("Select an active project execution.");
      return;
    }

    if (isPrototype) {
      const newBill: BillRow = {
        id: `proto-bill-${Date.now()}`,
        billCode: `BILL-2026-${String(bills.length + 1).padStart(3, "0")}`,
        tenderId: exec.tenderId,
        tender: { tenderCode: exec.tenderCode },
        billNumber: billForm.billNumber,
        billDate: billForm.billDate,
        billType: billForm.billType,
        billAmount: String(billForm.billAmount),
        dueDate: billForm.dueDate || null,
        paymentStatus: "UNPAID",
        payments: [],
      };
      setBills((prev) => [newBill, ...prev]);
      setBillModalOpen(false);
      setNotice(`Created ${newBill.billCode} (Prototype Mode).`);
      return;
    }

    const res = await createBillAction({
      tenderId: exec.tenderId,
      executionId: exec.id,
      billNumber: billForm.billNumber,
      billDate: billForm.billDate,
      billType: billForm.billType,
      billAmount: Number(billForm.billAmount),
      dueDate: billForm.dueDate || null,
      remarks: billForm.remarks || null,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setBillModalOpen(false);
    setNotice("Bill created.");
    router.refresh();
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentBill) return;
    setError(null);

    const received = Number(payForm.amountReceived);
    const alreadyPaid = paymentBill.payments.reduce(
      (s, p) => s + Number(p.amountReceived),
      0
    );
    const billAmt = Number(paymentBill.billAmount);
    if (alreadyPaid + received > billAmt + 0.01) {
      setError(
        `Payment exceeds outstanding balance (${formatINR(
          billAmt - alreadyPaid
        )}).`
      );
      return;
    }

    if (isPrototype) {
      const nextPaid = alreadyPaid + received;
      const nextStatus = nextPaid >= billAmt - 0.01 ? "PAID" : "PARTIAL";
      const newPayment = {
        id: `proto-pay-${Date.now()}`,
        paymentCode: `PAY-2026-${Date.now().toString().slice(-3)}`,
        paymentDate: payForm.paymentDate,
        amountReceived: String(received),
        paymentMode: payForm.paymentMode,
        paymentReference: payForm.paymentReference || null,
      };
      setBills((prev) =>
        prev.map((b) =>
          b.id === paymentBill.id
            ? {
                ...b,
                paymentStatus: nextStatus,
                payments: [newPayment, ...b.payments],
              }
            : b
        )
      );
      setPaymentBill(null);
      setNotice(
        `Recorded payment of ${formatINR(received)} on ${paymentBill.billNumber} (Prototype Mode).`
      );
      return;
    }

    const res = await recordPaymentAction(paymentBill.tenderId, {
      billId: paymentBill.id,
      paymentDate: payForm.paymentDate,
      amountReceived: received,
      paymentMode: payForm.paymentMode,
      paymentReference: payForm.paymentReference || null,
      remarks: payForm.remarks || null,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setPaymentBill(null);
    setNotice("Payment recorded.");
    router.refresh();
  }

  const now = new Date();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Bills &amp; Payments
          </h2>
          <p className="text-xs text-slate-500">
            Add RA / Final bills and record partial or full payments directly.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/export?type=bills">
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </Button>
          </a>
          {canManageBills && executions.length > 0 && (
            <Button
              size="sm"
              onClick={() => {
                setError(null);
                setBillModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Bill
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
          <CardTitle>Bills Register</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Bill Code</th>
                <th className="px-4 py-2.5">Tender ID</th>
                <th className="px-4 py-2.5">Bill Number</th>
                <th className="px-4 py-2.5">Bill Date</th>
                <th className="px-4 py-2.5">Due Date</th>
                <th className="px-4 py-2.5">Bill Amount</th>
                <th className="px-4 py-2.5">Paid</th>
                <th className="px-4 py-2.5">Outstanding</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bills.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                    No bills recorded yet.
                  </td>
                </tr>
              ) : (
                bills.map((b) => {
                  const paid = b.payments.reduce(
                    (s, p) => s + Number(p.amountReceived),
                    0
                  );
                  const outstanding = Math.max(0, Number(b.billAmount) - paid);
                  const due = b.dueDate ? new Date(b.dueDate) : null;
                  const isOverdue =
                    b.paymentStatus !== "PAID" && due !== null && due < now;

                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold">{b.billCode}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                        <Link
                          href={`/tenders/${b.tenderId}?tab=bills`}
                          className="hover:underline"
                        >
                          {b.tender.tenderCode}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">{b.billNumber}</td>
                      <td className="px-4 py-2.5">{formatDate(b.billDate)}</td>
                      <td className="px-4 py-2.5">
                        {formatDate(b.dueDate)}
                        {isOverdue && (
                          <span className="ml-1.5 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                            Overdue
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-medium">
                        {formatINR(b.billAmount)}
                      </td>
                      <td className="px-4 py-2.5 text-emerald-700">
                        {formatINR(paid)}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-red-700">
                        {formatINR(outstanding)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={b.paymentStatus} />
                      </td>
                      <td className="px-4 py-2.5">
                        {outstanding > 0 && canRecordPayments && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setError(null);
                              setPaymentBill(b);
                              setPayForm({
                                paymentDate: new Date().toISOString().slice(0, 10),
                                amountReceived: String(outstanding),
                                paymentMode: "NEFT",
                                paymentReference: "",
                                remarks: "",
                              });
                            }}
                          >
                            <IndianRupee className="h-3 w-3" />
                            Pay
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

      {/* Add Bill Modal */}
      <Modal
        open={billModalOpen}
        onClose={() => setBillModalOpen(false)}
        title="Add Bill"
      >
        <form onSubmit={handleCreateBill} className="space-y-3">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="space-y-1">
            <Label required>Project Execution / Tender ID</Label>
            <Select
              required
              value={billForm.executionId}
              onChange={(e) =>
                setBillForm({ ...billForm, executionId: e.target.value })
              }
            >
              {executions.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.tenderCode} ({ex.executionCode}) — {ex.workName}
                </option>
              ))}
            </Select>
          </div>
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
          <div className="grid grid-cols-3 gap-3">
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
          </div>
          <div className="space-y-1">
            <Label>Remarks</Label>
            <Textarea
              value={billForm.remarks}
              onChange={(e) =>
                setBillForm({ ...billForm, remarks: e.target.value })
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

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(paymentBill)}
        onClose={() => setPaymentBill(null)}
        title={`Record Payment — ${paymentBill?.billNumber ?? ""}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-3">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label required>Amount Received (INR)</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={payForm.amountReceived}
                onChange={(e) =>
                  setPayForm({ ...payForm, amountReceived: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label required>Payment Date</Label>
              <Input
                type="date"
                required
                value={payForm.paymentDate}
                onChange={(e) =>
                  setPayForm({ ...payForm, paymentDate: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Payment Mode</Label>
              <Select
                value={payForm.paymentMode}
                onChange={(e) =>
                  setPayForm({ ...payForm, paymentMode: e.target.value })
                }
              >
                <option value="NEFT">NEFT</option>
                <option value="RTGS">RTGS</option>
                <option value="IMPS">IMPS</option>
                <option value="CHEQUE">Cheque</option>
                <option value="DD">DD</option>
                <option value="CASH">Cash</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Reference / UTR</Label>
              <Input
                value={payForm.paymentReference}
                onChange={(e) =>
                  setPayForm({ ...payForm, paymentReference: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPaymentBill(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Record Payment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
