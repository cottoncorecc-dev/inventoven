"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FiBell,
  FiChevronDown,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiExternalLink,
  FiLogOut,
  FiMenu,
  FiUser,
  FiX,
} from "react-icons/fi";
import { SidebarIcon } from "@/components/ui/SidebarIcons";
import { useToast } from "@/components/ui/ToastProvider";
import type { SidebarNavGroup } from "@/types";

interface PortalShellProps {
  portalType: "saas_admin" | "business";
  brandTitle: string;
  brandSubtitle: string;
  navGroups: SidebarNavGroup[];
  userName: string;
  userEmail: string;
  userRoleLabel: string;
  trialNotice?: {
    status: string;
    isTrial: boolean;
    isExpired: boolean;
    daysRemaining: number;
  };
  children: React.ReactNode;
}

export function PortalShell({
  portalType,
  brandTitle,
  brandSubtitle,
  navGroups,
  userName,
  userEmail,
  userRoleLabel,
  trialNotice,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { addToast } = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const activeGroupIds = useMemo(() => {
    const matched = new Set<string>();
    for (const group of navGroups) {
      if (group.items.some((item) => item.href === pathname)) {
        matched.add(group.id);
      }
    }
    if (matched.size === 0 && navGroups[0]) {
      matched.add(navGroups[0].id);
    }
    return matched;
  }, [navGroups, pathname]);

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const isGroupExpanded = (groupId: string) => {
    if (expandedGroups[groupId] !== undefined) {
      return expandedGroups[groupId];
    }
    return activeGroupIds.has(groupId);
  };

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !isGroupExpanded(groupId),
    }));
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "X-Requested-With": "INVENTOVEN" },
      });
      addToast({
        type: "success",
        title: "Signed out",
        message: "Your session has been ended safely.",
      });
      router.push(portalType === "saas_admin" ? "/saas-admin/login" : "/login");
      router.refresh();
    } catch {
      addToast({
        type: "error",
        title: "Sign out failed",
        message: "Please try again.",
      });
    } finally {
      setSigningOut(false);
    }
  };

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-[#0F294A] text-slate-100">
      <div className="flex h-16 items-center justify-between border-b border-slate-700/70 px-4">
        {!collapsed || isMobile ? (
          <div className="min-w-0">
            <p className="font-display text-base font-bold tracking-tight text-white truncate">
              {brandTitle}
            </p>
            <p className="text-[11px] text-slate-300 truncate">{brandSubtitle}</p>
          </div>
        ) : (
          <span className="mx-auto font-display text-base font-bold text-white">
            IN
          </span>
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation drawer"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <FiX className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:flex rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            {collapsed ? (
              <FiChevronRight className="h-4 w-4" />
            ) : (
              <FiChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <nav
        aria-label={
          portalType === "saas_admin"
            ? "SaaS Super Admin navigation"
            : "Business Application navigation"
        }
        className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1"
      >
        {navGroups.map((group) => {
          const open = isGroupExpanded(group.id);
          const groupHasActive = group.items.some((i) => i.href === pathname);

          if (collapsed && !isMobile) {
            const firstHref = group.items[0]?.href ?? "/";
            return (
              <Link
                key={group.id}
                href={firstHref}
                title={group.label}
                className={`flex items-center justify-center rounded-lg p-2.5 transition-colors ${
                  groupHasActive
                    ? "bg-[#1D4ED8] text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <SidebarIcon iconKey={group.iconKey} className="h-4 w-4" />
              </Link>
            );
          }

          return (
            <div key={group.id} className="space-y-0.5">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={open}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  groupHasActive
                    ? "bg-slate-800/90 text-white"
                    : "text-slate-200 hover:bg-slate-800/70 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <SidebarIcon
                    iconKey={group.iconKey}
                    className="h-4 w-4 shrink-0 text-slate-300"
                  />
                  <span className="truncate">{group.label}</span>
                </span>
                <FiChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
                    open ? "rotate-180" : ""
                  }`}
                />
              </button>

              {open ? (
                <div className="ml-4 border-l border-slate-700/80 pl-2.5 py-1 space-y-0.5">
                  {group.items.map((item) => {
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`block rounded-md px-2.5 py-1.5 text-xs transition-colors truncate ${
                          active
                            ? "bg-[#1D4ED8] font-semibold text-white"
                            : "text-slate-300 hover:bg-slate-800 hover:text-white"
                        }`}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      {(!collapsed || isMobile) && (
        <div className="border-t border-slate-700/70 p-3 text-xs text-slate-300">
          <p className="font-medium text-white truncate">INVENTOVEN</p>
          <p className="text-[11px] text-slate-400 truncate">
            by Devntom Solutions
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? "w-16" : "w-68"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">
            {sidebarContent(true)}
          </aside>
        </div>
      ) : null}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
            >
              <FiMenu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 truncate">
                {portalType === "saas_admin"
                  ? "Devntom Solutions · SaaS Super Admin"
                  : `Business Workspace · ${userRoleLabel}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {portalType === "business" && trialNotice ? (
              <Link
                href="/pricing"
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                  trialNotice.isExpired
                    ? "border-red-300 bg-red-50 text-red-800 hover:bg-red-100"
                    : trialNotice.isTrial
                    ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                    : "border-green-300 bg-green-50 text-green-800 hover:bg-green-100"
                }`}
              >
                <FiClock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {trialNotice.isExpired
                    ? "Trial Expired · Upgrade"
                    : trialNotice.isTrial
                    ? `Free Trial: ${trialNotice.daysRemaining}d left`
                    : `${trialNotice.status} Plan`}
                </span>
              </Link>
            ) : null}

            <Link
              href="/"
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <span>Public Site</span>
              <FiExternalLink className="h-3.5 w-3.5" />
            </Link>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Open notifications"
                className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
              >
                <FiBell className="h-4 w-4" />
              </button>
              {notificationsOpen ? (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-lg z-40">
                  <p className="text-xs font-semibold text-slate-900">
                    Notifications
                  </p>
                  <p className="mt-2 text-xs text-slate-600">
                    {portalType === "saas_admin"
                      ? "Review pending manual payment proofs and trial metrics in the Payment Management section."
                      : trialNotice?.isTrial
                      ? `Your 7-day free trial has ${trialNotice.daysRemaining} day(s) remaining.`
                      : "Your workspace notifications will appear here."}
                  </p>
                </div>
              ) : null}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotificationsOpen(false);
                }}
                aria-expanded={profileOpen}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <FiUser className="h-4 w-4 text-[#0F294A]" />
                <span className="max-w-[140px] truncate">{userName}</span>
                <FiChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileOpen ? (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white py-2 shadow-lg z-40">
                  <div className="border-b border-slate-100 px-4 py-2.5">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {userName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{userEmail}</p>
                    <p className="mt-1 text-[11px] font-medium text-[#1D4ED8]">
                      {userRoleLabel}
                    </p>
                  </div>
                  {portalType === "business" ? (
                    <>
                      <Link
                        href="/select-workspace"
                        onClick={() => setProfileOpen(false)}
                        className="block px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        Switch Workspace
                      </Link>
                      <Link
                        href="/app/settings/account"
                        onClick={() => setProfileOpen(false)}
                        className="block px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        Account Settings
                      </Link>
                    </>
                  ) : (
                    <Link
                      href="/saas-admin/settings/company"
                      onClick={() => setProfileOpen(false)}
                      className="block px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      System Settings
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={signingOut}
                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <FiLogOut className="h-3.5 w-3.5" />
                    <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
