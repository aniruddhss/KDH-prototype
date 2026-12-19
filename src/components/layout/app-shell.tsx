"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  FileText,
  Wallet,
  Award,
  RotateCcw,
  ShieldCheck,
  ClipboardList,
  FileCheck2,
  Hammer,
  Receipt,
  CheckCircle2,
  FolderOpen,
  BarChart3,
  Users,
  History,
  Settings,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  Building2,
} from "lucide-react";
import { cn, formatDateTime } from "@/lib/utils";
import { PERMISSIONS, type PermissionCode } from "@/server/permissions/rbac";
import { markNotificationReadAction } from "@/server/actions/admin.actions";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: PermissionCode;
  section: "PRIMARY" | "ADMIN";
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    permission: PERMISSIONS.DASHBOARD_VIEW,
    section: "PRIMARY",
  },
  {
    label: "01. Tenders",
    href: "/tenders",
    icon: FileText,
    permission: PERMISSIONS.TENDER_VIEW,
    section: "PRIMARY",
  },
  {
    label: "02-03. EMD & Pending",
    href: "/emd",
    icon: Wallet,
    permission: PERMISSIONS.EMD_VIEW,
    section: "PRIMARY",
  },
  {
    label: "04. Tender Results",
    href: "/results",
    icon: Award,
    permission: PERMISSIONS.RESULT_VIEW,
    section: "PRIMARY",
  },
  {
    label: "05. EMD Release",
    href: "/emd-release",
    icon: RotateCcw,
    permission: PERMISSIONS.EMD_RELEASE_VIEW,
    section: "PRIMARY",
  },
  {
    label: "06. Security Deposits",
    href: "/security-deposits",
    icon: ShieldCheck,
    permission: PERMISSIONS.SD_VIEW,
    section: "PRIMARY",
  },
  {
    label: "07. Work Orders",
    href: "/work-orders",
    icon: ClipboardList,
    permission: PERMISSIONS.WORK_ORDER_VIEW,
    section: "PRIMARY",
  },
  {
    label: "08. 3A Pending",
    href: "/three-a",
    icon: FileCheck2,
    permission: PERMISSIONS.THREE_A_VIEW,
    section: "PRIMARY",
  },
  {
    label: "09. Work Execution",
    href: "/execution",
    icon: Hammer,
    permission: PERMISSIONS.EXECUTION_VIEW,
    section: "PRIMARY",
  },
  {
    label: "10. Bills & Payments",
    href: "/bills",
    icon: Receipt,
    permission: PERMISSIONS.BILL_VIEW,
    section: "PRIMARY",
  },
  {
    label: "11. Final Closure",
    href: "/closure",
    icon: CheckCircle2,
    permission: PERMISSIONS.CLOSURE_VIEW,
    section: "PRIMARY",
  },
  {
    label: "Documents",
    href: "/documents",
    icon: FolderOpen,
    permission: PERMISSIONS.DOCUMENT_VIEW,
    section: "PRIMARY",
  },
  {
    label: "Reports",
    href: "/reports",
    icon: BarChart3,
    permission: PERMISSIONS.REPORTS_VIEW,
    section: "PRIMARY",
  },
  {
    label: "Employees",
    href: "/employees",
    icon: Users,
    permission: PERMISSIONS.USER_MANAGE,
    section: "ADMIN",
  },
  {
    label: "Activity Logs",
    href: "/activity-logs",
    icon: History,
    permission: PERMISSIONS.AUDIT_VIEW,
    section: "ADMIN",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    permission: PERMISSIONS.DASHBOARD_VIEW,
    section: "ADMIN",
  },
];

interface AppShellProps {
  user: {
    id: string;
    name: string;
    email: string;
    roles: string[];
    permissions: string[];
  };
  notifications: {
    id: string;
    title: string;
    message: string;
    link: string | null;
    isRead: boolean;
    createdAt: string;
  }[];
  isPrototype?: boolean;
  children: React.ReactNode;
}

interface SearchHit {
  type: string;
  id: string;
  tenderId: string;
  tenderCode: string;
  title: string;
  subtitle: string;
  href: string;
}

function SidebarPanel({
  visiblePrimary,
  visibleAdmin,
  pathname,
  user,
  onNavigate,
}: {
  visiblePrimary: NavItem[];
  visibleAdmin: NavItem[];
  pathname: string;
  user: { name: string; roles: string[] };
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-[#0F2544] text-slate-100">
      <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-white/10">
          <Building2 className="h-4 w-4 text-white" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-wide text-white">
            KDH PROJECT
          </div>
          <div className="text-[10px] uppercase tracking-wider text-slate-300">
            Tender & Project Ops
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        <div>
          <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Operations
          </div>
          <ul className="space-y-0.5">
            {visiblePrimary.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors",
                      isActive
                        ? "bg-white/15 text-white"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {visibleAdmin.length > 0 && (
          <div>
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Administration
            </div>
            <ul className="space-y-0.5">
              {visibleAdmin.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors",
                        isActive
                          ? "bg-white/15 text-white"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="mb-2 rounded-md bg-white/5 px-3 py-2">
          <div className="truncate text-xs font-semibold text-white">
            {user.name}
          </div>
          <div className="truncate text-[11px] text-slate-300">
            {user.roles.join(", ").replace(/_/g, " ")}
          </div>
        </div>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}

export function AppShell({ user, notifications, isPrototype, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const permSet = new Set(user.permissions);
  const visiblePrimary = NAV_ITEMS.filter(
    (item) => item.section === "PRIMARY" && permSet.has(item.permission)
  );
  const visibleAdmin = NAV_ITEMS.filter(
    (item) => item.section === "ADMIN" && permSet.has(item.permission)
  );

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const activeNav = NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults([]);
        return;
      }
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(searchQuery.trim())}`
        );
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.results ?? []);
          setSearchOpen(true);
        }
      } catch {
        // ignore transient search errors
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarPanel
            visiblePrimary={visiblePrimary}
            visibleAdmin={visibleAdmin}
            pathname={pathname}
            user={user}
          />
        </div>
      </aside>

      {/* Mobile Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">
            <SidebarPanel
              visiblePrimary={visiblePrimary}
              visibleAdmin={visibleAdmin}
              pathname={pathname}
              user={user}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
            <div className="text-xs font-medium text-slate-500">
              KDH PROJECT <span className="text-slate-300">/</span>{" "}
              <span className="font-semibold text-slate-900">
                {activeNav?.label ?? "Operations"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Global Search */}
            <div ref={searchRef} className="relative hidden sm:block w-72 lg:w-80">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (searchResults.length > 0) setSearchOpen(true);
                }}
                placeholder="Search Tender ID, Work, WO, Bill..."
                className="h-9 w-full rounded-md border border-slate-300 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2544] focus:bg-white focus:outline-none"
              />
              {searchOpen && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-10 z-50 max-h-80 overflow-y-auto rounded-md border border-slate-200 bg-white shadow-lg">
                  {searchResults.map((hit) => (
                    <button
                      key={`${hit.type}-${hit.id}`}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery("");
                        router.push(hit.href);
                      }}
                      className="flex w-full flex-col border-b border-slate-100 px-3 py-2 text-left hover:bg-slate-50 last:border-b-0"
                    >
                      <span className="text-xs font-semibold text-[#0F2544]">
                        {hit.title}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {hit.subtitle}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-11 z-50 w-80 rounded-md border border-slate-200 bg-white shadow-lg">
                  <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
                    <span className="text-xs font-semibold text-slate-800">
                      Notifications
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {unreadCount} unread
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-3 py-6 text-center text-xs text-slate-400">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={async () => {
                            if (!n.isRead) {
                              await markNotificationReadAction(n.id);
                            }
                            setNotifOpen(false);
                            if (n.link) router.push(n.link);
                          }}
                          className={cn(
                            "cursor-pointer border-b border-slate-100 px-3 py-2.5 hover:bg-slate-50 last:border-b-0",
                            !n.isRead && "bg-blue-50/40"
                          )}
                        >
                          <div className="text-xs font-semibold text-slate-800">
                            {n.title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-600">
                            {n.message}
                          </div>
                          <div className="mt-1 text-[10px] text-slate-400">
                            {formatDateTime(n.createdAt)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {isPrototype && (
          <div className="flex flex-wrap items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-900">
            <span>
              Prototype Mode ({user.roles.join(", ").replace(/_/g, " ")}) — Sample Data Active
            </span>
            <Link
              href="/login"
              className="rounded border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
            >
              Switch Employee View
            </Link>
          </div>
        )}
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
