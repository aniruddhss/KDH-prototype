"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ColumnDef } from "@tanstack/react-table";
import { Plus, Download, Search, Eye, Archive } from "lucide-react";
import { DataTable } from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/ui/status-badge";
import { Modal } from "@/components/ui/modal";
import { formatDate, formatINR } from "@/lib/utils";
import {
  archiveTenderAction,
  createTenderAction,
} from "@/server/actions/tender.actions";

export interface TenderRow {
  id: string;
  tenderCode: string;
  serialNumber: string | null;
  workName: string;
  departmentName: string;
  estimatedAmount: string;
  tenderFee: string;
  emdAmount: string;
  submissionLastDate: string;
  submissionLastTime: string | null;
  status: string;
  currentResult: string | null;
  lifecycleStage?: {
    label: string;
    step: number;
    total: number;
    tone: "red" | "yellow" | "green";
  };
}

interface TendersClientProps {
  tenders: TenderRow[];
  total: number;
  page: number;
  totalPages: number;
  departments: { id: string; name: string }[];
  canCreate: boolean;
  canArchive: boolean;
  isPrototype?: boolean;
  initialFilters: {
    search?: string;
    departmentId?: string;
    status?: string;
  };
}

export function TendersClient({
  tenders: initialTenders,
  total,
  page,
  totalPages,
  departments,
  canCreate,
  canArchive,
  isPrototype,
  initialFilters,
}: TendersClientProps) {
  const router = useRouter();
  const [tenders, setTenders] = useState(initialTenders);
  const [search, setSearch] = useState(initialFilters.search ?? "");
  const [departmentId, setDepartmentId] = useState(
    initialFilters.departmentId ?? ""
  );
  const [status, setStatus] = useState(initialFilters.status ?? "");
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({
    serialNumber: "",
    tenderNoticeNumber: "",
    departmentId: departments[0]?.id ?? "",
    workName: "",
    estimatedAmount: "",
    tenderFee: "0",
    emdAmount: "0",
    submissionLastDate: "",
    submissionLastTime: "15:00",
    physicalSubmissionDate: "",
    courierTrackingId: "",
    consultant: "",
    agency: "",
    threeAApplicable: true,
    remarks: "",
  });

  function applyFilters(nextPage = 1) {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (departmentId) params.set("departmentId", departmentId);
    if (status) params.set("status", status);
    params.set("page", String(nextPage));
    router.push(`/tenders?${params.toString()}`);
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (isPrototype) {
      const dept = departments.find((d) => d.id === form.departmentId);
      const nextNum = String(tenders.length + 1).padStart(4, "0");
      const newRow: TenderRow = {
        id: `proto-tender-${Date.now()}`,
        tenderCode: `KDH-2026-${nextNum}`,
        serialNumber: form.serialNumber || null,
        workName: form.workName,
        departmentName: dept?.name ?? "Department",
        estimatedAmount: String(form.estimatedAmount || 0),
        tenderFee: String(form.tenderFee || 0),
        emdAmount: String(form.emdAmount || 0),
        submissionLastDate: form.submissionLastDate || new Date().toISOString(),
        submissionLastTime: form.submissionLastTime || null,
        status: "ACTIVE",
        currentResult: null,
        lifecycleStage: {
          label: Number(form.emdAmount || 0) > 0 ? "EMD Pending" : "Awaiting Result",
          step: Number(form.emdAmount || 0) > 0 ? 2 : 3,
          total: 8,
          tone: Number(form.emdAmount || 0) > 0 ? "red" : "yellow",
        },
      };
      setTenders((prev) => [newRow, ...prev]);
      setCreateOpen(false);
      return;
    }
    setSubmitting(true);
    const res = await createTenderAction({
      ...form,
      tenderNoticeNumber: form.tenderNoticeNumber || null,
      physicalSubmissionDate: form.physicalSubmissionDate || null,
      courierTrackingId: form.courierTrackingId || null,
      consultant: form.consultant || null,
      agency: form.agency || null,
      estimatedAmount: Number(form.estimatedAmount),
      tenderFee: Number(form.tenderFee || 0),
      emdAmount: Number(form.emdAmount || 0),
    });
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    setCreateOpen(false);
    router.push(`/tenders/${res.data.id}`);
    router.refresh();
  }

  const columns: ColumnDef<TenderRow>[] = [
    {
      accessorKey: "tenderCode",
      header: "Tender ID",
      cell: ({ row }) => (
        <Link
          href={`/tenders/${row.original.id}`}
          className="font-semibold text-[#0F2544] hover:underline whitespace-nowrap"
        >
          {row.original.tenderCode}
        </Link>
      ),
    },
    {
      accessorKey: "departmentName",
      header: "Department",
      cell: ({ row }) => (
        <span className="max-w-[180px] truncate block">
          {row.original.departmentName}
        </span>
      ),
    },
    {
      accessorKey: "workName",
      header: "Work Name",
      cell: ({ row }) => (
        <Link
          href={`/tenders/${row.original.id}`}
          className="max-w-[280px] truncate block font-medium text-slate-800 hover:text-[#0F2544]"
          title={row.original.workName}
        >
          {row.original.workName}
        </Link>
      ),
    },
    {
      accessorKey: "estimatedAmount",
      header: "Est. Amount",
      cell: ({ row }) => (
        <span className="font-medium whitespace-nowrap">
          {formatINR(row.original.estimatedAmount)}
        </span>
      ),
    },
    {
      accessorKey: "emdAmount",
      header: "EMD Amount",
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {formatINR(row.original.emdAmount)}
        </span>
      ),
    },
    {
      accessorKey: "submissionLastDate",
      header: "Last Date",
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {formatDate(row.original.submissionLastDate)}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "lifecycle",
      header: "Lifecycle Stage",
      enableSorting: false,
      cell: ({ row }) => {
        const lc = row.original.lifecycleStage;
        if (!lc) return "—";
        const pct = Math.round((lc.step / lc.total) * 100);
        const barColor =
          lc.tone === "green"
            ? "bg-emerald-600"
            : lc.tone === "red"
            ? "bg-red-600"
            : "bg-amber-500";
        return (
          <Link href={`/tenders/${row.original.id}`} className="block min-w-[140px]">
            <div className="text-[11px] font-semibold text-slate-800">
              {lc.label}
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full ${barColor}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </Link>
        );
      },
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Link href={`/tenders/${row.original.id}`}>
            <Button type="button" variant="outline" size="sm">
              <Eye className="h-3.5 w-3.5" />
              Open
            </Button>
          </Link>
          {canArchive && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={async () => {
                if (!confirm(`Archive ${row.original.tenderCode}?`)) return;
                await archiveTenderAction(row.original.id);
                router.refresh();
              }}
              title="Archive tender"
            >
              <Archive className="h-3.5 w-3.5 text-slate-500" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Tender Register
          </h2>
          <p className="text-xs text-slate-500">
            Central master register. Every tender originates here with a permanent Tender ID.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a href="/api/export?type=tenders">
            <Button type="button" variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </Button>
          </a>
          {canCreate && (
            <Button
              type="button"
              size="sm"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              New Tender
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3.5">
        <div className="min-w-[220px] flex-1">
          <Label>Search</Label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyFilters(1);
              }}
              placeholder="Tender ID, Work Name, Department..."
              className="pl-8"
            />
          </div>
        </div>

        <div className="w-52">
          <Label>Department</Label>
          <Select
            className="mt-1"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="w-44">
          <Label>Status</Label>
          <Select
            className="mt-1"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="ACTIVE">Active</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="UNDER_EVALUATION">Under Evaluation</option>
            <option value="L1">L1</option>
            <option value="NON_L1">Non-L1</option>
            <option value="CANCELLED">Cancelled</option>
          </Select>
        </div>

        <Button type="button" size="sm" onClick={() => applyFilters(1)}>
          Filter
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={tenders}
        page={page}
        totalPages={totalPages}
        totalCount={total}
        onPageChange={(nextPage) => applyFilters(nextPage)}
        emptyMessage="No tenders match your filters."
      />

      {/* Create Tender Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Tender"
        description="A permanent Tender ID (e.g. KDH-2026-0001) will be generated automatically."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label required>Department / Authority</Label>
              <Select
                required
                value={form.departmentId}
                onChange={(e) =>
                  setForm({ ...form, departmentId: e.target.value })
                }
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1">
              <Label>Tender Notice No. (NIT)</Label>
              <Input
                value={form.tenderNoticeNumber}
                onChange={(e) =>
                  setForm({ ...form, tenderNoticeNumber: e.target.value })
                }
                placeholder="e.g. NIT-142/2026"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Physical Submission Date</Label>
              <Input
                type="date"
                value={form.physicalSubmissionDate}
                onChange={(e) =>
                  setForm({ ...form, physicalSubmissionDate: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Courier Tracking ID</Label>
              <Input
                value={form.courierTrackingId}
                onChange={(e) =>
                  setForm({ ...form, courierTrackingId: e.target.value })
                }
                placeholder="AWB / Speed Post No."
              />
            </div>
            <div className="space-y-1">
              <Label>Consultant / Agency</Label>
              <Input
                value={form.agency}
                onChange={(e) => setForm({ ...form, agency: e.target.value })}
                placeholder="Agency / Consultant"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label required>Work Name</Label>
            <Input
              required
              value={form.workName}
              onChange={(e) => setForm({ ...form, workName: e.target.value })}
              placeholder="Enter complete tender work description"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <Label required>Estimated Amount (INR)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.estimatedAmount}
                onChange={(e) =>
                  setForm({ ...form, estimatedAmount: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Tender Fee (INR)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.tenderFee}
                onChange={(e) =>
                  setForm({ ...form, tenderFee: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>EMD Amount (INR)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.emdAmount}
                onChange={(e) =>
                  setForm({ ...form, emdAmount: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label required>Submission Last Date</Label>
              <Input
                type="date"
                required
                value={form.submissionLastDate}
                onChange={(e) =>
                  setForm({ ...form, submissionLastDate: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Submission Last Time</Label>
              <Input
                type="time"
                value={form.submissionLastTime}
                onChange={(e) =>
                  setForm({ ...form, submissionLastTime: e.target.value })
                }
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={form.threeAApplicable}
              onChange={(e) =>
                setForm({ ...form, threeAApplicable: e.target.checked })
              }
            />
            <span>Form 3A documentation tracking applicable for this tender</span>
          </label>

          <div className="space-y-1">
            <Label>Remarks</Label>
            <Textarea
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              placeholder="Optional notes..."
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Creating..." : "Create Tender"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
