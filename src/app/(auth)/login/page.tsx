"use client";

import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Briefcase,
  Calculator,
  Crown,
  FileSpreadsheet,
  Hammer,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const PROTOTYPE_ROLES = [
  {
    code: "ADMIN",
    roleLabel: "Admin",
    person: "Anirudh",
    meta: "System & Audit",
    icon: ShieldCheck,
  },
  {
    code: "HEAD",
    roleLabel: "Head",
    person: "Karan",
    meta: "All Access",
    icon: Crown,
  },
  {
    code: "MANAGEMENT",
    roleLabel: "Management",
    person: "Meera",
    meta: "Oversight & Reports",
    icon: Briefcase,
  },
  {
    code: "TENDER_DEPT",
    roleLabel: "Tender Dept",
    person: "Rajesh",
    meta: "Tenders, EMD & Results",
    icon: FileSpreadsheet,
  },
  {
    code: "ACCOUNTS_FINANCE",
    roleLabel: "Accounts",
    person: "Priya",
    meta: "SD, Bills & Payments",
    icon: Calculator,
  },
  {
    code: "PROJECT_EXECUTION",
    roleLabel: "Execution",
    person: "Vikram",
    meta: "WO, 3A & Progress",
    icon: Hammer,
  },
];

function setPrototypeRoleCookie(roleCode: string) {
  document.cookie = `kdh_proto_role=${roleCode}; path=/; max-age=86400; SameSite=Lax`;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (res?.error) {
        setError("Invalid email or password, or account is deactivated.");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Unable to sign in. Please try again.");
      setLoading(false);
    }
  }

  function enterPrototypeRole(roleCode: string) {
    setSelectedRole(roleCode);
    setPrototypeRoleCookie(roleCode);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="bg-dot-grid flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-10">
      <div className="w-full max-w-[460px] animate-[fade-in-up_280ms_ease-out] rounded-3xl border border-zinc-200/90 bg-white p-7 shadow-[0_12px_40px_rgba(0,0,0,0.06)] sm:p-8">
        <div className="mb-7 flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-zinc-950 text-white shadow-sm transition-transform duration-200 hover:scale-105">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-zinc-950">
              KDH PROJECT
            </h1>
            <p className="text-xs text-zinc-500">
              Integrated Tender &amp; Project Management
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="animate-[fade-in-up_150ms_ease-out] rounded-xl border border-zinc-900/20 bg-zinc-100 px-3.5 py-2.5 text-xs font-medium text-zinc-900">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email" required>
              Employee Email
            </Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@kdhproject.local"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" required>
              Password
            </Label>
            <Input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <Button
            type="submit"
            className="group mt-1 h-10 w-full rounded-xl"
            disabled={loading}
          >
            <Lock className="h-4 w-4 transition-transform duration-150 group-hover:scale-105" />
            <span>{loading ? "Signing in..." : "Sign In"}</span>
            {!loading && (
              <ArrowRight className="ml-auto h-4 w-4 opacity-70 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:opacity-100" />
            )}
          </Button>
        </form>

        {/* PROTOTYPE EMPLOYEE VIEW SWITCHER (See PROTOTYPE_DATA.md to remove) */}
        <div className="mt-7 border-t border-zinc-100 pt-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Quick Prototype Preview
            </span>
            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
              Sample Data
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PROTOTYPE_ROLES.map((role) => {
              const Icon = role.icon;
              const isSelected = selectedRole === role.code;
              return (
                <button
                  key={role.code}
                  type="button"
                  disabled={selectedRole !== null}
                  onClick={() => enterPrototypeRole(role.code)}
                  className={cn(
                    "group flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all duration-150 ease-out active:scale-[0.98] disabled:cursor-wait",
                    isSelected
                      ? "border-zinc-950 bg-zinc-950 text-white shadow-md"
                      : "border-zinc-200 bg-zinc-50/50 text-zinc-900 hover:-translate-y-0.5 hover:border-zinc-900 hover:bg-white hover:shadow-md disabled:opacity-50"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-all duration-150",
                      isSelected
                        ? "border-white/20 bg-white/15 text-white"
                        : "border-zinc-200 bg-white text-zinc-700 group-hover:border-zinc-950 group-hover:bg-zinc-950 group-hover:text-white"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold leading-tight">
                      {role.roleLabel} · {role.person}
                    </div>
                    <div
                      className={cn(
                        "truncate text-[10px] transition-colors duration-150",
                        isSelected ? "text-zinc-300" : "text-zinc-500"
                      )}
                    >
                      {isSelected ? "Opening workspace..." : role.meta}
                    </div>
                  </div>
                  <ArrowRight
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 transition-all duration-150",
                      isSelected
                        ? "translate-x-0.5 text-white opacity-100"
                        : "-translate-x-1 text-zinc-400 opacity-0 group-hover:translate-x-0 group-hover:text-zinc-950 group-hover:opacity-100"
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-6 text-center text-[11px] text-zinc-400">
          Authorized KDH PROJECT personnel only. All actions are audited.
        </p>
      </div>
    </div>
  );
}
