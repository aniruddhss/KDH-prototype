"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  createDepartmentAction,
  updateNotificationPreferenceAction,
  updateSystemSettingAction,
} from "@/server/actions/admin.actions";
import type { NotificationEventType } from "@prisma/client";

interface SettingsClientProps {
  departments: { id: string; name: string; code: string | null; isActive: boolean }[];
  settings: { id: string; key: string; value: string; description: string | null }[];
  notificationPreferences: {
    eventType: NotificationEventType;
    inAppEnabled: boolean;
    emailEnabled: boolean;
  }[];
  canManageSettings: boolean;
  canImport: boolean;
}

export function SettingsClient({
  departments,
  settings,
  notificationPreferences,
  canManageSettings,
  canImport,
}: SettingsClientProps) {
  const router = useRouter();
  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  // Excel Import Wizard state
  const [importFile, setImportFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{
    fileName: string;
    sheetNames: string[];
    headers: string[];
    rows: Record<string, unknown>[];
    totalRows: number;
  } | null>(null);
  const [selectedSheet, setSelectedSheet] = useState("");
  const [mapping, setMapping] = useState({
    tenderCode: "",
    department: "",
    workName: "",
    estimatedAmount: "",
    emdAmount: "",
    submissionLastDate: "",
  });
  const [importSummary, setImportSummary] = useState<{
    totalRows: number;
    successRows: number;
    errorRows: number;
    errors: { rowNumber: number; tenderCode: string | null; errorMessage: string }[];
  } | null>(null);

  return (
    <div className="space-y-6">
      {message && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {message}
        </div>
      )}

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Notification Preferences</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Event Type</th>
                <th className="px-4 py-2.5">In-App</th>
                <th className="px-4 py-2.5">Email</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {notificationPreferences.map((pref) => (
                <tr key={pref.eventType}>
                  <td className="px-4 py-2 font-medium">
                    {pref.eventType.replace(/_/g, " ")}
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="checkbox"
                      defaultChecked={pref.inAppEnabled}
                      onChange={async (e) => {
                        await updateNotificationPreferenceAction(
                          pref.eventType,
                          e.target.checked,
                          pref.emailEnabled
                        );
                        router.refresh();
                      }}
                    />
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="checkbox"
                      defaultChecked={pref.emailEnabled}
                      onChange={async (e) => {
                        await updateNotificationPreferenceAction(
                          pref.eventType,
                          pref.inAppEnabled,
                          e.target.checked
                        );
                        router.refresh();
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Admin: Departments & System Settings */}
      {canManageSettings && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Departments / Authorities</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                className="flex gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await createDepartmentAction(deptName, deptCode);
                  if (res.ok) {
                    setDeptName("");
                    setDeptCode("");
                    setMessage("Department added.");
                    router.refresh();
                  }
                }}
              >
                <Input
                  placeholder="Department Name"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                />
                <Input
                  placeholder="Code"
                  className="w-24"
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                />
                <Button type="submit" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </form>
              <div className="divide-y divide-slate-100 text-xs">
                {departments.map((d) => (
                  <div key={d.id} className="flex justify-between py-2">
                    <span className="font-medium">{d.name}</span>
                    <span className="text-slate-400">{d.code || "—"}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>System Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {settings.map((s) => (
                <form
                  key={s.id}
                  className="space-y-1 border-b border-slate-100 pb-3 last:border-b-0"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    await updateSystemSettingAction(
                      s.key,
                      String(fd.get("value") ?? "")
                    );
                    setMessage(`Updated setting: ${s.key}`);
                    router.refresh();
                  }}
                >
                  <Label>{s.key}</Label>
                  {s.description && (
                    <p className="text-[11px] text-slate-400">{s.description}</p>
                  )}
                  <div className="flex gap-2">
                    <Input name="value" defaultValue={s.value} />
                    <Button type="submit" size="sm" variant="outline">
                      Save
                    </Button>
                  </div>
                </form>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Admin: Excel Import Wizard */}
      {canImport && (
        <Card>
          <CardHeader>
            <CardTitle>Excel Workbook Import Wizard (Admin Only)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!importFile) return;
                const fd = new FormData();
                fd.append("file", importFile);
                if (selectedSheet) fd.append("sheetName", selectedSheet);
                const res = await fetch("/api/import/preview", {
                  method: "POST",
                  body: fd,
                });
                if (res.ok) {
                  const data = await res.json();
                  setPreview(data);
                  setSelectedSheet(data.sheetNames[0] ?? "");
                  setImportSummary(null);
                }
              }}
            >
              <div className="space-y-1">
                <Label>1. Upload Excel (.xlsx)</Label>
                <Input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <Button type="submit" size="sm">
                <Upload className="h-3.5 w-3.5" />
                Preview &amp; Detect Columns
              </Button>
            </form>

            {preview && (
              <div className="space-y-4 rounded-md border border-slate-200 p-4">
                <div className="font-semibold text-slate-800">
                  2. Map Columns ({preview.totalRows} rows detected in{" "}
                  {preview.fileName})
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    { key: "tenderCode", label: "Tender ID (Optional)" },
                    { key: "department", label: "Department *" },
                    { key: "workName", label: "Work Name *" },
                    { key: "estimatedAmount", label: "Estimated Amount *" },
                    { key: "emdAmount", label: "EMD Amount" },
                    { key: "submissionLastDate", label: "Submission Date *" },
                  ].map((field) => (
                    <div key={field.key} className="space-y-1">
                      <Label>{field.label}</Label>
                      <Select
                        value={mapping[field.key as keyof typeof mapping]}
                        onChange={(e) =>
                          setMapping({
                            ...mapping,
                            [field.key]: e.target.value,
                          })
                        }
                      >
                        <option value="">-- Select Column --</option>
                        {preview.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ))}
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={async () => {
                    const res = await fetch("/api/import/commit", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        fileName: preview.fileName,
                        sheetName: selectedSheet,
                        rows: preview.rows,
                        mapping,
                      }),
                    });
                    if (res.ok) {
                      const data = await res.json();
                      setImportSummary(data.job);
                      router.refresh();
                    }
                  }}
                >
                  Confirm &amp; Import Rows
                </Button>
              </div>
            )}

            {importSummary && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="font-semibold">
                  Import Complete: {importSummary.successRows} succeeded,{" "}
                  {importSummary.errorRows} failed (out of{" "}
                  {importSummary.totalRows})
                </div>
                {importSummary.errors.length > 0 && (
                  <div className="max-h-40 overflow-y-auto space-y-1 text-red-700">
                    {importSummary.errors.map((err, i) => (
                      <div key={i}>
                        Row {err.rowNumber} ({err.tenderCode ?? "No ID"}):{" "}
                        {err.errorMessage}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
