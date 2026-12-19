"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatINR } from "@/lib/utils";
import { recordResultAction } from "@/server/actions/result.actions";

interface ResultRow {
  id: string;
  tenderId: string;
  tender: { tenderCode: string; workName: string };
  ourQuotedAmount: string | null;
  ourRank: string;
  l1BidderName: string | null;
  l1QuotedAmount: string | null;
  resultDate: Date | string;
  finalResult: string;
  requiresAdminReview: boolean;
}

export function ResultsSheetClient({
  results: initialResults,
  tenders,
  canRecord,
  isPrototype,
}: {
  results: ResultRow[];
  tenders: { id: string; tenderCode: string; workName: string }[];
  canRecord: boolean;
  isPrototype?: boolean;
}) {
  const router = useRouter();
  const [results, setResults] = useState(initialResults);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    tenderId: tenders[0]?.id ?? "",
    ourQuotedAmount: "",
    ourRank: "L1",
    l1BidderName: "",
    l1QuotedAmount: "",
    l2Agency: "",
    l2Rate: "",
    l3Rate: "",
    quotedBy: "",
    officerName: "",
    officerNumber: "",
    resultDate: new Date().toISOString().slice(0, 10),
    finalResult: "L1",
    remarks: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isPrototype) {
      const t = tenders.find((x) => x.id === form.tenderId);
      const newRow: ResultRow = {
        id: `proto-res-${Date.now()}`,
        tenderId: form.tenderId,
        tender: {
          tenderCode: t?.tenderCode ?? "KDH-2026",
          workName: t?.workName ?? "",
        },
        ourQuotedAmount: form.ourQuotedAmount || null,
        ourRank: form.ourRank,
        l1BidderName: form.l1BidderName || null,
        l1QuotedAmount: form.l1QuotedAmount || null,
        resultDate: form.resultDate,
        finalResult: form.finalResult,
        requiresAdminReview: false,
      };
      setResults((prev) => [
        newRow,
        ...prev.filter((r) => r.tenderId !== form.tenderId),
      ]);
      setModalOpen(false);
      setNotice(
        `Recorded ${form.finalResult} result for ${newRow.tender.tenderCode} (Prototype Mode).`
      );
      return;
    }

    const res = await recordResultAction({
      tenderId: form.tenderId,
      ourQuotedAmount: form.ourQuotedAmount
        ? Number(form.ourQuotedAmount)
        : null,
      ourRank: form.ourRank,
      l1BidderName: form.l1BidderName || null,
      l1QuotedAmount: form.l1QuotedAmount ? Number(form.l1QuotedAmount) : null,
      l2Agency: form.l2Agency || null,
      l2Rate: form.l2Rate ? Number(form.l2Rate) : null,
      l3Rate: form.l3Rate ? Number(form.l3Rate) : null,
      quotedBy: form.quotedBy || null,
      officerName: form.officerName || null,
      officerNumber: form.officerNumber || null,
      resultDate: form.resultDate,
      finalResult: form.finalResult,
      remarks: form.remarks || null,
    });

    if (!res.ok) {
      setError(res.error);
      return;
    }
    setModalOpen(false);
    setNotice("Tender result recorded and downstream workflow initiated.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            04. L1 Result Sheet
          </h2>
          <p className="text-xs text-slate-500">
            Record tender results directly. L1 initiates SD &amp; Work Order; Non-L1 initiates EMD Release.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/export?type=results">
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </Button>
          </a>
          {canRecord && (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Record Tender Result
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
          <CardTitle>Current Effective Tender Results</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Tender ID</th>
                <th className="px-4 py-2.5">Work Name</th>
                <th className="px-4 py-2.5">Our Quoted</th>
                <th className="px-4 py-2.5">Rank</th>
                <th className="px-4 py-2.5">L1 Bidder</th>
                <th className="px-4 py-2.5">L1 Amount</th>
                <th className="px-4 py-2.5">Result Date</th>
                <th className="px-4 py-2.5">Final Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No tender results recorded yet.
                  </td>
                </tr>
              ) : (
                results.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold text-[#0F2544]">
                      <Link href={`/tenders/${r.tenderId}?tab=results`} className="hover:underline">
                        {r.tender.tenderCode}
                      </Link>
                    </td>
                    <td className="max-w-[240px] truncate px-4 py-2.5">
                      {r.tender.workName}
                    </td>
                    <td className="px-4 py-2.5">{formatINR(r.ourQuotedAmount)}</td>
                    <td className="px-4 py-2.5 font-semibold">{r.ourRank}</td>
                    <td className="px-4 py-2.5">{r.l1BidderName || "—"}</td>
                    <td className="px-4 py-2.5">{formatINR(r.l1QuotedAmount)}</td>
                    <td className="px-4 py-2.5">{formatDate(r.resultDate)}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={r.finalResult} />
                        {r.requiresAdminReview && (
                          <span title="Requires Admin Review">
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                          </span>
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
        title="Record Tender Result"
      >
        <form onSubmit={handleSubmit} className="space-y-3">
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
              <Label required>Our Rank</Label>
              <Select
                value={form.ourRank}
                onChange={(e) => setForm({ ...form, ourRank: e.target.value })}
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
                value={form.finalResult}
                onChange={(e) =>
                  setForm({ ...form, finalResult: e.target.value })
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
              <Label>Our Quoted Amount (INR)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.ourQuotedAmount}
                onChange={(e) =>
                  setForm({ ...form, ourQuotedAmount: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label required>Result Date</Label>
              <Input
                type="date"
                required
                value={form.resultDate}
                onChange={(e) =>
                  setForm({ ...form, resultDate: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>L1 Bidder Name</Label>
              <Input
                value={form.l1BidderName}
                onChange={(e) =>
                  setForm({ ...form, l1BidderName: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>L1 Quoted Amount (INR)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.l1QuotedAmount}
                onChange={(e) =>
                  setForm({ ...form, l1QuotedAmount: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>L2 Agency</Label>
              <Input
                value={form.l2Agency}
                onChange={(e) => setForm({ ...form, l2Agency: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>L2 Rate (INR)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.l2Rate}
                onChange={(e) => setForm({ ...form, l2Rate: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Quoted By</Label>
              <Input
                value={form.quotedBy}
                onChange={(e) => setForm({ ...form, quotedBy: e.target.value })}
              />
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
            <Button type="submit">Save Result</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
