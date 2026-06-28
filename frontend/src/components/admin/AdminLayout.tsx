"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Package, Users, MessageSquare, Wrench, ShoppingBag, LayoutDashboard,
  Settings, LogOut, Menu, X, FileText, BarChart2, Receipt, Shield, Activity, BellOff, FileSpreadsheet, Layers,
} from "lucide-react";
import { useAuthStore } from "@/store/auth";
import { BrandLogo } from "@/components/shared/BrandLogo";

const SIDEBAR_LINKS = [
  { label: "Dashboard",     href: "/admin",                       module: "Dashboard",   icon: LayoutDashboard },
  { label: "Products",      href: "/admin/products",              module: "Products",    icon: ShoppingBag },
  { label: "Cat & Brands",  href: "/admin/categories",            module: "Products",    icon: Layers },
  { label: "Orders",        href: "/admin/orders",                module: "Orders",      icon: Package },
  { label: "Quotations",    href: "/admin/quotations",            module: "Quotations",  icon: FileText },
  { label: "Qtn Dashboard", href: "/admin/quotations/dashboard",  module: "Quotations",  icon: BarChart2 },
  { label: "Inquiries",     href: "/admin/inquiries",             module: "Inquiries",   icon: MessageSquare },
  { label: "Services",      href: "/admin/services",              module: "Services",    icon: Wrench },
  { label: "Invoices",      href: "/admin/invoices",              module: "Payments",    icon: Receipt },
  { label: "Customers",     href: "/admin/customers",             module: "Customers",   icon: Users },
  { label: "Roles",         href: "/admin/roles",                 module: "Roles",       icon: Shield },
  { label: "Users",         href: "/admin/users",                 module: "Users",       icon: Users },
  { label: "User Activity", href: "/admin/users/activity",        module: "Users",       icon: Activity },
  { label: "Reports",        href: "/admin/reports",               module: "Reports",     icon: FileSpreadsheet },
  { label: "Failed Alerts", href: "/admin/notifications/failed",  module: "Settings",    icon: BellOff },
  { label: "Settings",      href: "/admin/settings",              module: "Settings",    icon: Settings },
];

function hasPermission(permissions: string[], module: string): boolean {
  if (permissions.includes("*")) return true;
  return permissions.includes(`${module}.view`);
}

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, isAuthenticated, hasHydrated } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isStaff = user?.role !== "customer";

  useEffect(() => {
    if (!hasHydrated) return;
    if (!isAuthenticated()) router.push("/login");
    else if (!isStaff) router.push("/dashboard");
  }, [hasHydrated, isAuthenticated, isStaff, router]);

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  if (!hasHydrated || !isAuthenticated() || !isStaff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="w-8 h-8 border-2 border-gray-300 border-t-primary-600 rounded-full animate-spin" />
      </div>
    );
  }

  const userPermissions = user?.permissions ?? [];
  const visibleLinks = user?.role === "admin"
    ? SIDEBAR_LINKS
    : SIDEBAR_LINKS.filter((l) => hasPermission(userPermissions, l.module));

  const NavLinks = () => (
    <>
      {visibleLinks.map(({ label, href, icon: Icon }) => {
        const active = pathname === href || (href !== "/admin" && pathname.startsWith(href));
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-sm font-medium ${
              active ? "bg-white/15 text-white" : "text-gray-400 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon size={18} />
            {label}
          </Link>
        );
      })}
    </>
  );

  const roleLabel = user?.designation
    ? `${user.designation}`
    : user?.role
      ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
      : "";

  return (
    <div className="min-h-screen bg-gray-100 flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-64 bg-gray-900 text-white p-6 fixed inset-y-0 z-40">
        <div className="mb-10">
          <Link href="/"><BrandLogo imageHeight={28} className="text-xl" textColor="text-white" accentColor="text-amber-400" /></Link>
          <p className="text-xs text-gray-400 mt-1">Admin Panel</p>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto"><NavLinks /></nav>
        <div className="border-t border-white/10 pt-4">
          <p className="text-xs text-white font-medium truncate">{user?.full_name}</p>
          {roleLabel && <p className="text-xs text-gray-400 mb-3">{roleLabel}</p>}
          <button onClick={() => { logout(); router.push("/"); }} className="flex items-center gap-2 text-sm text-red-400 hover:text-red-300">
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="lg:hidden fixed top-0 inset-x-0 z-40 bg-gray-900 text-white flex items-center justify-between px-4 h-14">
        <Link href="/"><BrandLogo imageHeight={24} className="text-lg" textColor="text-white" accentColor="text-amber-400" /></Link>
        <button onClick={() => setMobileOpen(true)} aria-label="Open menu" className="p-2 -mr-2">
          <Menu size={22} />
        </button>
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="lg:hidden fixed inset-0 bg-black/60 z-50"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.3 }}
              className="lg:hidden fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-gray-900 text-white p-6 z-50 flex flex-col"
            >
              <div className="flex items-center justify-between mb-8">
                <div>
                  <Link href="/"><BrandLogo imageHeight={28} className="text-xl" textColor="text-white" accentColor="text-amber-400" /></Link>
                  <p className="text-xs text-gray-400 mt-1">Admin Panel</p>
                </div>
                <button onClick={() => setMobileOpen(false)} aria-label="Close menu" className="p-2 -mr-2"><X size={22} /></button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto"><NavLinks /></nav>
              <div className="border-t border-white/10 pt-4">
                <p className="text-xs text-white font-medium truncate">{user?.full_name}</p>
                {roleLabel && <p className="text-xs text-gray-400 mb-3">{roleLabel}</p>}
                <button onClick={() => { logout(); router.push("/"); }} className="flex items-center gap-2 text-sm text-red-400 hover:text-red-300">
                  <LogOut size={16} /> Sign Out
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0">{children}</main>
    </div>
  );
}
