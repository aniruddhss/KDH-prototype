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
import { NavigationProgress } from "@/components/layout/navigation-progress";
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
    <div className="flex h-full flex-col bg-zinc-950 text-zinc-100">
      <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-zinc-950 shadow-xs">
          <Building2 className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-tight text-white">
            KDH PROJECT
          </div>
          <div className="text-[10px] uppercase tracking-wider text-zinc-400">
            Tender & Project Ops
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        <div>
          <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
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
                      "group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-all duration-150",
                      isActive
                        ? "bg-white text-zinc-950 shadow-sm"
                        : "text-zinc-400 hover:translate-x-0.5 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-transform duration-150",
                        !isActive && "group-hover:scale-105"
                      )}
                    />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {visibleAdmin.length > 0 && (
          <div>
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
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
                        "group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-all duration-150",
                        isActive
                          ? "bg-white text-zinc-950 shadow-sm"
                          : "text-zinc-400 hover:translate-x-0.5 hover:bg-white/10 hover:text-white"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-transform duration-150",
                          !isActive && "group-hover:scale-105"
                        )}
                      />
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
        <div className="mb-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
          <div className="truncate text-xs font-semibold text-white">
            {user.name}
          </div>
          <div className="truncate text-[11px] text-zinc-400">
            {user.roles.join(", ").replace(/_/g, " ")}
          </div>
        </div>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition-all duration-150 hover:bg-white/10 hover:text-white active:scale-[0.98]"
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
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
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
    <div className="flex min-h-screen bg-zinc-50 text-zinc-950">
      <NavigationProgress />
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
          <div className="w-64 max-w-[82vw] shrink-0 shadow-2xl">
            <SidebarPanel
              visiblePrimary={visiblePrimary}
              visibleAdmin={visibleAdmin}
              pathname={pathname}
              user={user}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
          <div
            className="flex-1 bg-zinc-950/50 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur-sm">
          <div className="flex h-14 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="shrink-0 rounded-xl p-1.5 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
            <div className="truncate text-xs font-medium text-zinc-500">
              <span className="hidden sm:inline">KDH PROJECT </span>
              <span className="hidden sm:inline text-zinc-300">/</span>{" "}
              <span className="font-semibold text-zinc-950">
                {activeNav?.label ?? "Operations"}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
              className="rounded-xl border border-zinc-200 p-2 text-zinc-700 transition-all duration-150 hover:border-zinc-400 hover:bg-zinc-50 active:scale-95 sm:hidden"
              aria-label="Toggle search"
            >
              {mobileSearchOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Search className="h-4 w-4" />
              )}
            </button>

            {/* Desktop Global Search */}
            <div ref={searchRef} className="relative hidden sm:block w-60 md:w-72 lg:w-80">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (searchResults.length > 0) setSearchOpen(true);
                }}
                placeholder="Search Tender ID, Work, WO, Bill..."
                className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-xs text-zinc-950 placeholder:text-zinc-400 transition-all duration-150 hover:border-zinc-300 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
              />
              {searchOpen && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-10 z-50 max-h-80 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-1 shadow-xl animate-[fade-in-up_120ms_ease-out]">
                  {searchResults.map((hit) => (
                    <button
                      key={`${hit.type}-${hit.id}`}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery("");
                        router.push(hit.href);
                      }}
                      className="flex w-full cursor-pointer flex-col rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-zinc-100"
                    >
                      <span className="text-xs font-semibold text-zinc-950">
                        {hit.title}
                      </span>
                      <span className="text-[11px] text-zinc-500">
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
                className="relative cursor-pointer rounded-xl border border-zinc-200 p-2 text-zinc-700 transition-all duration-150 hover:border-zinc-400 hover:bg-zinc-50 active:scale-95"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-950 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-11 z-50 w-[min(20rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl animate-[fade-in-up_120ms_ease-out]">
                  <div className="flex items-center justify-between border-b border-zinc-100 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-zinc-950">
                      Notifications
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {unreadCount} unread
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-3 py-6 text-center text-xs text-zinc-400">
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
                            "cursor-pointer border-b border-zinc-100 px-3.5 py-2.5 transition-colors duration-150 hover:bg-zinc-50 last:border-b-0",
                            !n.isRead && "bg-zinc-100/70"
                          )}
                        >
                          <div className="text-xs font-semibold text-zinc-900">
                            {n.title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-zinc-600">
                            {n.message}
                          </div>
                          <div className="mt-1 text-[10px] text-zinc-400">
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
          </div>

          {/* Mobile Search Drawer */}
          {mobileSearchOpen && (
            <div className="border-t border-zinc-100 px-3 py-2.5 sm:hidden">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Tender ID, Work, WO, Bill..."
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
                />
              </div>
              {searchResults.length > 0 && (
                <div className="mt-2 max-h-60 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-1 shadow-lg">
                  {searchResults.map((hit) => (
                    <button
                      key={`mob-${hit.type}-${hit.id}`}
                      type="button"
                      onClick={() => {
                        setMobileSearchOpen(false);
                        setSearchOpen(false);
                        setSearchQuery("");
                        router.push(hit.href);
                      }}
                      className="flex w-full cursor-pointer flex-col rounded-xl px-3 py-2 text-left transition-colors hover:bg-zinc-100"
                    >
                      <span className="text-xs font-semibold text-zinc-950">
                        {hit.title}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {hit.subtitle}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </header>

        {isPrototype && (
          <div className="flex flex-wrap items-center justify-center gap-2 border-b border-zinc-200 bg-zinc-100 px-3 py-1.5 text-center text-[11px] font-medium text-zinc-800 sm:px-4 sm:text-xs">
            <span>
              Prototype Mode ({user.roles.join(", ").replace(/_/g, " ")}) — Sample Data Active
            </span>
            <Link
              href="/login"
              className="rounded-full border border-zinc-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-zinc-900 transition-all duration-150 hover:border-zinc-900 hover:bg-zinc-950 hover:text-white active:scale-95"
            >
              Switch Employee View
            </Link>
          </div>
        )}
        <main
          key={pathname}
          className="flex-1 animate-[fade-in-up_180ms_ease-out] p-3 sm:p-4 lg:p-6"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
