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
import { daysUntil, formatDate } from "@/lib/utils";
import { upsertThreeAAction } from "@/server/actions/project.actions";

interface ThreeARow {
  id: string;
  activityCode: string;
  tenderId: string;
  tender: { tenderCode: string; workName: string };
  requiredAction: string;
  dueDate: Date | string | null;
  pendingWith: string | null;
  status: string;
  responsibleUser: { name: string } | null;
}

export function ThreeASheetClient({
  activities: initialActivities,
  tenders,
  users,
  canManage,
  isPrototype,
}: {
  activities: ThreeARow[];
  tenders: { id: string; tenderCode: string; workName: string }[];
  users: { id: string; name: string }[];
  canManage: boolean;
  isPrototype?: boolean;
}) {
  const router = useRouter();
  const [activities, setActivities] = useState(initialActivities);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    id: null as string | null,
    tenderId: tenders[0]?.id ?? "",
    requiredAction: "",
    threeAAmount: "",
    stage: "",
    contactPersonName: "",
    contactPersonPhone: "",
    dueDate: "",
    pendingWith: "",
    status: "PENDING",
    responsibleUserId: "",
    remarks: "",
  });

  function openNew() {
    setError(null);
    setForm({
      id: null,
      tenderId: tenders[0]?.id ?? "",
      requiredAction: "",
      threeAAmount: "",
      stage: "",
      contactPersonName: "",
      contactPersonPhone: "",
      dueDate: "",
      pendingWith: "",
      status: "PENDING",
      responsibleUserId: "",
      remarks: "",
    });
    setModalOpen(true);
  }

  function openEdit(a: ThreeARow) {
    setError(null);
    setForm({
      id: a.id,
      tenderId: a.tenderId,
      requiredAction: a.requiredAction,
      threeAAmount: "",
      stage: "",
      contactPersonName: "",
      contactPersonPhone: "",
      dueDate: a.dueDate ? String(a.dueDate).slice(0, 10) : "",
      pendingWith: a.pendingWith ?? "",
      status: a.status,
      responsibleUserId: "",
      remarks: "",
    });
    setModalOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isPrototype) {
      const t = tenders.find((x) => x.id === form.tenderId);
      const u = users.find((x) => x.id === form.responsibleUserId);
      const newRow: ThreeARow = {
        id: form.id ?? `proto-3a-${Date.now()}`,
        activityCode: `3A-2026-${String(activities.length + 1).padStart(3, "0")}`,
        tenderId: form.tenderId,
        tender: {
          tenderCode: t?.tenderCode ?? "KDH-2026",
          workName: t?.workName ?? "",
        },
        requiredAction: form.requiredAction,
        dueDate: form.dueDate || null,
        pendingWith: form.pendingWith || null,
        status: form.status,
        responsibleUser: u ? { name: u.name } : null,
      };
      setActivities((prev) =>
        form.id
          ? prev.map((item) =>
              item.id === form.id ? { ...newRow, activityCode: item.activityCode } : item
            )
          : [newRow, ...prev]
      );
      setModalOpen(false);
      setNotice(`Saved 3A entry (Prototype Mode).`);
      return;
    }

    const res = await upsertThreeAAction(form.id, {
      tenderId: form.tenderId,
      requiredAction: form.requiredAction,
      threeAAmount: form.threeAAmount ? Number(form.threeAAmount) : null,
      stage: form.stage || null,
      contactPersonName: form.contactPersonName || null,
      contactPersonPhone: form.contactPersonPhone || null,
      dueDate: form.dueDate || null,
      pendingWith: form.pendingWith || null,
      status: form.status,
      responsibleUserId: form.responsibleUserId || null,
      remarks: form.remarks || null,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModalOpen(false);
    setNotice("3A activity saved.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            08. 3A Pending Sheet
          </h2>
          <p className="text-xs text-slate-500">
            Add Form 3A documentation items, assign deadlines, and update completion status directly.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/export?type=three-a">
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </Button>
          </a>
          {canManage && (
            <Button size="sm" onClick={openNew}>
              <Plus className="h-3.5 w-3.5" />
              Add 3A Entry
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
          <CardTitle>3A Activities</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">3A Code</th>
                <th className="px-4 py-2.5">Tender ID</th>
                <th className="px-4 py-2.5">Required Action</th>
                <th className="px-4 py-2.5">Due Date</th>
                <th className="px-4 py-2.5">Pending With</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Responsible</th>
                <th className="px-4 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activities.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No 3A activities recorded yet.
                  </td>
                </tr>
              ) : (
                activities.map((a) => {
                  const d = daysUntil(a.dueDate);
                  const isOverdue =
                    d !== null &&
                    d < 0 &&
                    a.status !== "COMPLETED" &&
                    a.status !== "NOT_APPLICABLE";
                  return (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold">{a.activityCode}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                        <Link href={`/tenders/${a.tenderId}?tab=three-a`} className="hover:underline">
                          {a.tender.tenderCode}
                        </Link>
                      </td>
                      <td className="max-w-[260px] truncate px-4 py-2.5">
                        {a.requiredAction}
                      </td>
                      <td className="px-4 py-2.5">
                        {formatDate(a.dueDate)}
                        {isOverdue && (
                          <span className="ml-1.5 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                            Overdue
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">{a.pendingWith || "—"}</td>
                      <td className="px-4 py-2.5">
                        {canManage ? (
                          <Select
                            className="h-8 w-44 text-xs"
                            value={a.status}
                            onChange={async (e) => {
                              const next = e.target.value;
                              if (isPrototype) {
                                setActivities((prev) =>
                                  prev.map((item) =>
                                    item.id === a.id ? { ...item, status: next } : item
                                  )
                                );
                                return;
                              }
                              await upsertThreeAAction(a.id, {
                                tenderId: a.tenderId,
                                requiredAction: a.requiredAction,
                                status: next,
                              });
                              router.refresh();
                            }}
                          >
                            <option value="PENDING">Pending</option>
                            <option value="IN_PREPARATION">In Preparation</option>
                            <option value="AWAITING_INFORMATION">Awaiting Info</option>
                            <option value="SUBMITTED">Submitted</option>
                            <option value="COMPLETED">Completed</option>
                            <option value="NOT_APPLICABLE">Not Applicable</option>
                          </Select>
                        ) : (
                          <StatusBadge status={a.status} />
                        )}
                      </td>
                      <td className="px-4 py-2.5">{a.responsibleUser?.name ?? "—"}</td>
                      <td className="px-4 py-2.5">
                        {canManage && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(a)}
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
        title={form.id ? "Update 3A Activity" : "Add 3A Activity"}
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
              onChange={(e) => setForm({ ...form, tenderId: e.target.value })}
            >
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tenderCode} — {t.workName}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label required>Required Document / Action</Label>
            <Input
              required
              value={form.requiredAction}
              onChange={(e) =>
                setForm({ ...form, requiredAction: e.target.value })
              }
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>3A Amount (INR)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.threeAAmount}
                onChange={(e) =>
                  setForm({ ...form, threeAAmount: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Stage</Label>
              <Input
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Contact Person &amp; Phone</Label>
              <Input
                value={form.contactPersonName}
                onChange={(e) =>
                  setForm({ ...form, contactPersonName: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Due Date</Label>
              <Input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Pending With</Label>
              <Input
                value={form.pendingWith}
                onChange={(e) =>
                  setForm({ ...form, pendingWith: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Status</Label>
              <Select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="PENDING">Pending</option>
                <option value="IN_PREPARATION">In Preparation</option>
                <option value="AWAITING_INFORMATION">Awaiting Info</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="COMPLETED">Completed</option>
              </Select>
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
            <Button type="submit">Save 3A Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
