"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingCart, Menu, X, User, Phone } from "lucide-react";
import { useAuthStore } from "@/store/auth";
import { useCartStore } from "@/store/cart";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/shared/BrandLogo";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Products", href: "/products" },
  { label: "Services", href: "/services" },
  { label: "Gallery", href: "/gallery" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // mounted gates all localStorage-backed store reads so SSR and first
  // client render produce identical HTML, preventing hydration errors.
  const [mounted, setMounted] = useState(false);

  const { user, logout } = useAuthStore();
  const itemCount = useCartStore((s) => s.itemCount());
  const pathname = usePathname();

  const isHome = pathname === "/";
  const solid = scrolled || !isHome;

  useEffect(() => {
    setMounted(true);
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Values used before mount — identical on server and client
  const clientUser = mounted ? user : null;
  const clientCount = mounted ? itemCount : 0;

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
        solid ? "bg-white/95 backdrop-blur-md shadow-md py-3" : "bg-transparent py-5"
      )}
    >
      <nav className="max-w-7xl mx-auto px-4 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2">
          <BrandLogo
            imageHeight={36}
            className="text-2xl"
            textColor={solid ? "text-primary-700" : "text-white"}
            accentColor="text-amber-400"
          />
        </Link>

        {/* Desktop Nav */}
        <ul className="hidden md:flex items-center gap-8">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={cn(
                    "font-medium transition-colors hover:text-amber-400",
                    active ? "text-amber-500" : solid ? "text-gray-700" : "text-white"
                  )}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Actions */}
        <div className="flex items-center gap-4">
          <a
            href="tel:+911234567890"
            className={cn("hidden lg:flex items-center gap-1 text-sm font-medium", solid ? "text-gray-700" : "text-white")}
          >
            <Phone size={16} />
            +91 12345 67890
          </a>

          {/* Cart — badge only shown after mount so SSR has no <span> inside <a> */}
          <Link href="/cart" className="relative">
            <ShoppingCart className={solid ? "text-gray-700" : "text-white"} size={22} />
            {clientCount > 0 && (
              <span className="absolute -top-2 -right-2 bg-amber-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">
                {clientCount}
              </span>
            )}
          </Link>

          {/* Auth — only shown after mount so SSR always renders the Login button */}
          {clientUser ? (
            <div className="relative group">
              <button className={cn("flex items-center gap-1", solid ? "text-gray-700" : "text-white")}>
                <User size={22} />
              </button>
              <div className="absolute right-0 top-full pt-2 min-w-[180px] hidden group-hover:block hover:block">
                <div className="bg-white rounded-xl shadow-xl p-2">
                  <Link href="/dashboard" className="block px-4 py-2 text-sm hover:bg-gray-50 rounded-lg">Dashboard</Link>
                  {clientUser.role === "admin" && (
                    <Link href="/admin" className="block px-4 py-2 text-sm hover:bg-gray-50 rounded-lg">Admin Panel</Link>
                  )}
                  <button onClick={logout} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg">
                    Logout
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <Link href="/login" className="btn-primary hidden md:block py-2 text-sm">
              Login
            </Link>
          )}

          <button className="md:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className={solid ? "text-gray-700" : "text-white"} size={24} />
          </button>
        </div>
      </nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "tween", duration: 0.3 }}
            className="fixed inset-0 bg-white z-50 p-6 flex flex-col"
          >
            <div className="flex justify-between items-center mb-8">
              <BrandLogo imageHeight={32} className="text-2xl" textColor="text-primary-700" accentColor="text-amber-400" />
              <button onClick={() => setMobileOpen(false)}><X size={24} /></button>
            </div>
            <ul className="flex flex-col gap-4">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "text-xl font-medium hover:text-primary-600",
                      pathname === link.href ? "text-amber-500" : "text-gray-800"
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <Link href="/login" className="btn-primary block text-center">Login / Register</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
