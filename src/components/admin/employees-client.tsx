"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Shield, UserCheck, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/utils";
import {
  createEmployeeAction,
  updateEmployeeAction,
  updateEmployeeSheetPermissionsAction,
} from "@/server/actions/admin.actions";
import {
  ROLE_PERMISSION_MAP,
  SHEET_PERMISSION_GROUPS,
  type PermissionCode,
} from "@/server/permissions/rbac";
import type { RoleCode } from "@prisma/client";

const ALL_ROLES: { code: RoleCode; label: string }[] = [
  { code: "ADMIN", label: "Admin" },
  { code: "HEAD", label: "Head of Operations" },
  { code: "MANAGEMENT", label: "Management" },
  { code: "TENDER_DEPT", label: "Tender Department" },
  { code: "ACCOUNTS_FINANCE", label: "Accounts / Finance" },
  { code: "PROJECT_EXECUTION", label: "Project / Execution" },
];

type SheetAccessLevel = "NONE" | "VIEW" | "MANAGE";

interface EmployeeRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  designation: string | null;
  isActive: boolean;
  roles: string[];
  effectivePermissions: string[];
  createdAt: string;
}

export function EmployeesClient({
  employees: initialEmployees,
  isPrototype,
}: {
  employees: EmployeeRow[];
  isPrototype?: boolean;
}) {
  const router = useRouter();
  const [employees, setEmployees] = useState(initialEmployees);
  const [createOpen, setCreateOpen] = useState(false);
  const [permTarget, setPermTarget] = useState<EmployeeRow | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<Set<PermissionCode>>(
    new Set()
  );
  const [savingPerms, setSavingPerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    designation: "",
    roles: ["TENDER_DEPT"] as string[],
  });

  function toggleRole(code: string) {
    setForm((prev) => ({
      ...prev,
      roles: prev.roles.includes(code)
        ? prev.roles.filter((r) => r !== code)
        : [...prev.roles, code],
    }));
  }

  function openSheetPermissions(emp: EmployeeRow) {
    setError(null);
    setPermTarget(emp);
    setSelectedPerms(new Set(emp.effectivePermissions as PermissionCode[]));
  }

  function getSheetLevel(sheetCode: string): SheetAccessLevel {
    const group = SHEET_PERMISSION_GROUPS.find((g) => g.sheetCode === sheetCode);
    if (!group) return "NONE";
    const hasManage =
      group.managePermissions.length > 0 &&
      group.managePermissions.some((p) => selectedPerms.has(p));
    if (hasManage) return "MANAGE";
    if (selectedPerms.has(group.viewPermission)) return "VIEW";
    return "NONE";
  }

  function setSheetLevel(sheetCode: string, level: SheetAccessLevel) {
    const group = SHEET_PERMISSION_GROUPS.find((g) => g.sheetCode === sheetCode);
    if (!group) return;

    setSelectedPerms((prev) => {
      const next = new Set(prev);
      if (level === "NONE") {
        next.delete(group.viewPermission);
        for (const p of group.managePermissions) next.delete(p);
      } else if (level === "VIEW") {
        next.add(group.viewPermission);
        for (const p of group.managePermissions) next.delete(p);
      } else {
        next.add(group.viewPermission);
        for (const p of group.managePermissions) next.add(p);
      }
      return next;
    });
  }

  function applyRolePreset(roleCode: RoleCode) {
    const list = ROLE_PERMISSION_MAP[roleCode] ?? [];
    setSelectedPerms(new Set(list));
  }

  async function saveSheetPermissions() {
    if (!permTarget) return;
    setSavingPerms(true);
    setError(null);

    const allSheetPerms = new Set<PermissionCode>();
    for (const g of SHEET_PERMISSION_GROUPS) {
      allSheetPerms.add(g.viewPermission);
      for (const p of g.managePermissions) allSheetPerms.add(p);
    }

    const overrides = Array.from(allSheetPerms).map((code) => ({
      code,
      granted: selectedPerms.has(code),
    }));

    if (isPrototype) {
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === permTarget.id
            ? { ...emp, effectivePermissions: Array.from(selectedPerms) }
            : emp
        )
      );
      setSavingPerms(false);
      setPermTarget(null);
      setNotice(
        `Updated sheet-level permissions for ${permTarget.name} (Prototype Mode).`
      );
      return;
    }

    const res = await updateEmployeeSheetPermissionsAction(
      permTarget.id,
      overrides
    );
    setSavingPerms(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setPermTarget(null);
    setNotice(`Updated sheet-level permissions for ${permTarget.name}.`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Employee Management &amp; Sheet-Based Permissions
          </h2>
          <p className="text-xs text-slate-500">
            Assign preset roles or allot granular View / Edit access per KDH workflow sheet for each employee.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Add Employee
        </Button>
      </div>

      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Employees ({employees.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Name</th>
                <th className="px-4 py-2.5">Email</th>
                <th className="px-4 py-2.5">Designation</th>
                <th className="px-4 py-2.5">Base Role(s)</th>
                <th className="px-4 py-2.5">Sheet Access</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Created</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.map((emp) => {
                const grantedSheets = SHEET_PERMISSION_GROUPS.filter((g) =>
                  emp.effectivePermissions.includes(g.viewPermission)
                ).length;

                return (
                  <tr key={emp.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold text-slate-900">
                      {emp.name}
                    </td>
                    <td className="px-4 py-2.5">{emp.email}</td>
                    <td className="px-4 py-2.5">{emp.designation || "—"}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {emp.roles.map((r) => (
                          <span
                            key={r}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
                          >
                            {r.replace(/_/g, " ")}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {grantedSheets} / {SHEET_PERMISSION_GROUPS.length} sheets
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge
                        status={emp.isActive ? "ACTIVE" : "ARCHIVED"}
                      />
                    </td>
                    <td className="px-4 py-2.5">{formatDate(emp.createdAt)}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openSheetPermissions(emp)}
                        >
                          <Shield className="h-3.5 w-3.5 text-[#0F2544]" />
                          Sheet Access
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            if (isPrototype) {
                              setEmployees((prev) =>
                                prev.map((item) =>
                                  item.id === emp.id
                                    ? { ...item, isActive: !item.isActive }
                                    : item
                                )
                              );
                              return;
                            }
                            await updateEmployeeAction(emp.id, {
                              isActive: !emp.isActive,
                            });
                            router.refresh();
                          }}
                        >
                          {emp.isActive ? (
                            <>
                              <UserX className="h-3.5 w-3.5 text-red-600" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                              Activate
                            </>
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Sheet-Based Permission Allotment Modal */}
      <Modal
        open={Boolean(permTarget)}
        onClose={() => setPermTarget(null)}
        title={`Sheet Permission Allotment — ${permTarget?.name ?? ""}`}
        description="Control exactly which KDH sheets this employee can view or edit."
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-3">
            <span className="text-[11px] font-semibold uppercase text-slate-500">
              Quick Role Preset:
            </span>
            {ALL_ROLES.map((r) => (
              <Button
                key={r.code}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => applyRolePreset(r.code)}
              >
                {r.label}
              </Button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">KDH Sheet / Module</th>
                  <th className="px-3 py-2 text-center">No Access</th>
                  <th className="px-3 py-2 text-center">View Only</th>
                  <th className="px-3 py-2 text-center">View &amp; Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {SHEET_PERMISSION_GROUPS.map((group) => {
                  const level = getSheetLevel(group.sheetCode);
                  const hasManageOption = group.managePermissions.length > 0;

                  return (
                    <tr key={group.sheetCode} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">
                          {group.sheetName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {group.description}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="radio"
                          name={`sheet-${group.sheetCode}`}
                          checked={level === "NONE"}
                          onChange={() => setSheetLevel(group.sheetCode, "NONE")}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="radio"
                          name={`sheet-${group.sheetCode}`}
                          checked={level === "VIEW"}
                          onChange={() => setSheetLevel(group.sheetCode, "VIEW")}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {hasManageOption ? (
                          <input
                            type="radio"
                            name={`sheet-${group.sheetCode}`}
                            checked={level === "MANAGE"}
                            onChange={() =>
                              setSheetLevel(group.sheetCode, "MANAGE")
                            }
                          />
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Read-only
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPermTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={savingPerms}
              onClick={saveSheetPermissions}
            >
              {savingPerms ? "Saving..." : "Save Sheet Permissions"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Employee Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Employee"
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            if (isPrototype) {
              const newEmp: EmployeeRow = {
                id: `proto-${Date.now()}`,
                name: form.name,
                email: form.email,
                phone: form.phone || null,
                designation: form.designation || null,
                isActive: true,
                roles: form.roles,
                effectivePermissions: Array.from(
                  new Set(
                    form.roles.flatMap(
                      (r) => ROLE_PERMISSION_MAP[r as RoleCode] ?? []
                    )
                  )
                ),
                createdAt: new Date().toISOString(),
              };
              setEmployees((prev) => [...prev, newEmp]);
              setCreateOpen(false);
              setNotice(
                `Added ${newEmp.name} (Prototype Mode). Click "Sheet Access" to customize sheets.`
              );
              return;
            }
            const res = await createEmployeeAction({
              ...form,
              phone: form.phone || null,
              designation: form.designation || null,
            });
            if (!res.ok) {
              setError(res.error ?? "Failed to create employee");
              return;
            }
            setCreateOpen(false);
            router.refresh();
          }}
        >
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label required>Full Name</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label required>Email</Label>
              <Input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label required>Initial Password</Label>
              <Input
                type="password"
                minLength={8}
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Designation</Label>
              <Input
                value={form.designation}
                onChange={(e) =>
                  setForm({ ...form, designation: e.target.value })
                }
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label required>Base Role(s)</Label>
            <div className="grid grid-cols-2 gap-2 rounded-md border border-slate-200 p-3">
              {ALL_ROLES.map((role) => (
                <label
                  key={role.code}
                  className="flex items-center gap-2 text-xs text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={form.roles.includes(role.code)}
                    onChange={() => toggleRole(role.code)}
                  />
                  <span>{role.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Create Employee</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
