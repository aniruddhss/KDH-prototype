"use client";

import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Building2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
    document.cookie = `kdh_proto_role=${roleCode}; path=/; max-age=86400; SameSite=Lax`;
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#0F2544] text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0F2544]">KDH PROJECT</h1>
            <p className="text-xs text-slate-500">
              Integrated Tender & Project Management System
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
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

          <Button type="submit" className="w-full" disabled={loading}>
            <Lock className="h-4 w-4" />
            {loading ? "Signing in..." : "Sign In"}
          </Button>
        </form>

        {/* PROTOTYPE EMPLOYEE VIEW SWITCHER (See PROTOTYPE_DATA.md to remove) */}
        <div className="mt-6 border-t border-slate-200 pt-5">
          <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Quick Prototype Preview (Sample Data)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-start text-xs"
              onClick={() => enterPrototypeRole("ADMIN")}
            >
              Admin · Anirudh
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-start text-xs"
              onClick={() => enterPrototypeRole("HEAD")}
            >
              Head · Karan (All Access)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-start text-xs"
              onClick={() => enterPrototypeRole("MANAGEMENT")}
            >
              Management · Meera
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-start text-xs"
              onClick={() => enterPrototypeRole("TENDER_DEPT")}
            >
              Tender Dept · Rajesh
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-start text-xs"
              onClick={() => enterPrototypeRole("ACCOUNTS_FINANCE")}
            >
              Accounts · Priya
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-start text-xs"
              onClick={() => enterPrototypeRole("PROJECT_EXECUTION")}
            >
              Project / Execution · Vikram
            </Button>
          </div>
        </div>

        <p className="mt-6 text-center text-[11px] text-slate-400">
          Authorized KDH PROJECT personnel only. All actions are audited.
        </p>
      </div>
    </div>
  );
}
