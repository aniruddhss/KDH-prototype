"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatINR } from "@/lib/utils";
import { updateExecutionAction } from "@/server/actions/project.actions";

interface ExecutionRow {
  id: string;
  executionCode: string;
  tenderId: string;
  tender: { tenderCode: string; workName: string };
  workOrderNumber: string | null;
  workOrderAmount: string;
  targetCompletionDate: Date | string | null;
  progressPercentage: number;
  status: string;
  billStatus: string;
  paymentStatus: string;
  completionConfirmed: boolean;
}

export function ExecutionSheetClient({
  executions: initialExecutions,
  canManage,
  isPrototype,
}: {
  executions: ExecutionRow[];
  canManage: boolean;
  isPrototype?: boolean;
}) {
  const router = useRouter();
  const [executions, setExecutions] = useState(initialExecutions);
  const [editing, setEditing] = useState<ExecutionRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    progressPercentage: 0,
    status: "IN_PROGRESS",
    targetCompletionDate: "",
    actualCompletionDate: "",
    workCompletedAmount: "0",
    multiplyingFactor: "1",
    threeADocType: "",
    woDocType: "",
    completionConfirmed: false,
    progressNote: "",
  });

  function openEdit(ex: ExecutionRow) {
    setError(null);
    setEditing(ex);
    setForm({
      progressPercentage: ex.progressPercentage,
      status: ex.status,
      targetCompletionDate: ex.targetCompletionDate
        ? String(ex.targetCompletionDate).slice(0, 10)
        : "",
      actualCompletionDate: "",
      workCompletedAmount: "0",
      multiplyingFactor: "1",
      threeADocType: "",
      woDocType: "",
      completionConfirmed: ex.completionConfirmed,
      progressNote: "",
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);

    if (form.status === "COMPLETED" && !form.completionConfirmed) {
      setError(
        "Please check the completion confirmation box before marking work Completed."
      );
      return;
    }

    if (isPrototype) {
      setExecutions((prev) =>
        prev.map((item) =>
          item.id === editing.id
            ? {
                ...item,
                progressPercentage: Number(form.progressPercentage),
                status: form.status,
                targetCompletionDate: form.targetCompletionDate || null,
                completionConfirmed: form.completionConfirmed,
              }
            : item
        )
      );
      setEditing(null);
      setNotice(
        `Updated progress for ${editing.tender.tenderCode} (Prototype Mode).`
      );
      return;
    }

    const res = await updateExecutionAction(editing.id, editing.tenderId, {
      progressPercentage: Number(form.progressPercentage),
      status: form.status,
      targetCompletionDate: form.targetCompletionDate || null,
      actualCompletionDate: form.actualCompletionDate || null,
      workCompletedAmount: Number(form.workCompletedAmount || 0),
      multiplyingFactor: Number(form.multiplyingFactor || 1),
      threeADocType: form.threeADocType || null,
      woDocType: form.woDocType || null,
      completionConfirmed: form.completionConfirmed,
      progressNote: form.progressNote || undefined,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setEditing(null);
    setNotice("Work execution updated.");
    router.refresh();
  }

  const now = new Date();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            09. Work Done / Execution Sheet
          </h2>
          <p className="text-xs text-slate-500">
            Update daily/weekly progress percentages, target dates, and work status directly.
          </p>
        </div>
        <a href="/api/export?type=execution">
          <Button variant="outline" size="sm">
            <Download className="h-3.5 w-3.5" />
            Export Excel
          </Button>
        </a>
      </div>

      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Active &amp; Completed Projects</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Exec ID</th>
                <th className="px-4 py-2.5">Tender ID</th>
                <th className="px-4 py-2.5">Work Name</th>
                <th className="px-4 py-2.5">WO Value</th>
                <th className="px-4 py-2.5">Target Date</th>
                <th className="px-4 py-2.5">Progress</th>
                <th className="px-4 py-2.5">Work Status</th>
                <th className="px-4 py-2.5">Bill / Payment</th>
                <th className="px-4 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {executions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No project executions initiated yet.
                  </td>
                </tr>
              ) : (
                executions.map((ex) => {
                  const target = ex.targetCompletionDate
                    ? new Date(ex.targetCompletionDate)
                    : null;
                  const isDelayed =
                    ex.status !== "COMPLETED" &&
                    ex.status !== "CLOSED" &&
                    target !== null &&
                    target < now;

                  return (
                    <tr key={ex.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold">
                        {ex.executionCode}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                        <Link
                          href={`/tenders/${ex.tenderId}?tab=execution`}
                          className="hover:underline"
                        >
                          {ex.tender.tenderCode}
                        </Link>
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-2.5">
                        {ex.tender.workName}
                      </td>
                      <td className="px-4 py-2.5 font-medium">
                        {formatINR(ex.workOrderAmount)}
                      </td>
                      <td className="px-4 py-2.5">
                        {formatDate(ex.targetCompletionDate)}
                        {isDelayed && (
                          <span className="ml-1.5 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                            Delayed
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-semibold">
                        {ex.progressPercentage}%
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={ex.status} />
                      </td>
                      <td className="px-4 py-2.5 space-x-1">
                        <StatusBadge status={ex.billStatus} />
                        <StatusBadge status={ex.paymentStatus} />
                      </td>
                      <td className="px-4 py-2.5">
                        {canManage && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(ex)}
                          >
                            <Pencil className="h-3 w-3" />
                            Update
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
        title={`Update Work Execution — ${editing?.tender.tenderCode ?? ""}`}
      >
        <form onSubmit={handleSave} className="space-y-3">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label required>Progress (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                required
                value={form.progressPercentage}
                onChange={(e) =>
                  setForm({
                    ...form,
                    progressPercentage: Number(e.target.value),
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label required>Work Status</Label>
              <Select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="NOT_STARTED">Not Started</option>
                <option value="MOBILISATION">Mobilisation</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="COMPLETED">Completed</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Target Completion Date</Label>
              <Input
                type="date"
                value={form.targetCompletionDate}
                onChange={(e) =>
                  setForm({ ...form, targetCompletionDate: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Actual Completion Date</Label>
              <Input
                type="date"
                value={form.actualCompletionDate}
                onChange={(e) =>
                  setForm({ ...form, actualCompletionDate: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Work Completed Amount (INR)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.workCompletedAmount}
                onChange={(e) =>
                  setForm({ ...form, workCompletedAmount: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Multiplying Factor (SMC)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.multiplyingFactor}
                onChange={(e) =>
                  setForm({ ...form, multiplyingFactor: e.target.value })
                }
              />
            </div>
          </div>
          <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700">
            Work Completed w/ Factor:{" "}
            <strong>
              {formatINR(
                Number(form.workCompletedAmount || 0) *
                  Number(form.multiplyingFactor || 1)
              )}
            </strong>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>3A Received Type</Label>
              <Select
                value={form.threeADocType}
                onChange={(e) =>
                  setForm({ ...form, threeADocType: e.target.value })
                }
              >
                <option value="">Not Set</option>
                <option value="ATTESTED">Attested</option>
                <option value="WITHOUT_ATTESTED">Without Attested</option>
                <option value="ORIGINAL">Original</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>WO Received Type</Label>
              <Select
                value={form.woDocType}
                onChange={(e) =>
                  setForm({ ...form, woDocType: e.target.value })
                }
              >
                <option value="">Not Set</option>
                <option value="ATTESTED">Attested</option>
                <option value="WITHOUT_ATTESTED">Without Attested</option>
                <option value="ORIGINAL">Original</option>
              </Select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={form.completionConfirmed}
              onChange={(e) =>
                setForm({ ...form, completionConfirmed: e.target.checked })
              }
            />
            <span>
              Confirm physical work completion (required to mark Completed)
            </span>
          </label>
          <div className="space-y-1">
            <Label>Progress Note</Label>
            <Textarea
              value={form.progressNote}
              onChange={(e) =>
                setForm({ ...form, progressNote: e.target.value })
              }
              placeholder="Site update details..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Progress</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
