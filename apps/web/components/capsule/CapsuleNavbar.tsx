"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { cn } from "@/lib/utils";

export function CapsuleNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdminArea =
    user && (user.role === "ADMIN" || user.role === "DATA_SCIENTIST" || user.role === "NAKES");

  const isPublicPage = pathname === "/" || pathname === "/login" || pathname === "/register";

  const publicLinks = [
    { href: "/", label: "Beranda" },
    { href: "/#cara-kerja", label: "Cara Kerja" },
    { href: "/#tentang", label: "Tentang" },
    { href: "/#kontak", label: "Kontak" },
  ];

  const userLinks = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/screening", label: "Skrining", icon: Activity },
    { href: "/history", label: "Riwayat", icon: History },
    { href: "/profile", label: "Profil", icon: UserIcon },
    ...(isAdminArea ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }] : []),
  ];

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 w-full px-4 pt-4 sm:px-6">
      <div className="mx-auto max-w-6xl rounded-full border border-white/80 bg-white/80 px-5 py-3 shadow-[0_12px_36px_-18px_rgba(15,76,92,0.18)] backdrop-blur-md sm:px-7">
        <div className="flex items-center justify-between gap-4">
          {/* Logo left */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-clinical-teal to-clinical-deep text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-extrabold tracking-tight text-clinical-deep">
              TBCough <span className="text-clinical-teal">AI</span>
            </span>
          </Link>

          {/* Center nav */}
          <nav className="hidden items-center gap-1 md:flex">
            {(isAuthenticated && !isPublicPage ? userLinks : publicLinks).map((link) => {
              const isHashLink = link.href.includes("#");
              const active = isHashLink
                ? false
                : link.href === "/"
                ? pathname === "/"
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-teal-50 text-clinical-deep"
                      : "text-clinical-muted hover:bg-slate-100/70 hover:text-clinical-deep"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right CTA */}
          <div className="hidden items-center gap-4 md:flex">
            {isAuthenticated && user ? (
              <>
                <Link
                  href="/dashboard"
                  className="text-sm font-medium text-clinical-muted hover:text-clinical-deep"
                >
                  {user.nama.split(" ")[0]}
                </Link>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-sm font-medium text-clinical-muted hover:text-clinical-deep"
                >
                  Masuk
                </Link>
                <Link
                  href="/screening"
                  className="text-sm font-bold text-clinical-deep underline decoration-clinical-teal decoration-2 underline-offset-4 transition hover:text-clinical-teal"
                >
                  Mulai Skrining
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-clinical-deep md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Mobile dropdown */}
        {mobileOpen && (
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 md:hidden">
            {(isAuthenticated ? userLinks : publicLinks).map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="block rounded-full px-4 py-2 text-sm font-medium text-clinical-charcoal hover:bg-teal-50"
              >
                {link.label}
              </Link>
            ))}
            <div className="flex flex-col gap-2 pt-2">
              {isAuthenticated ? (
                <button
                  onClick={handleLogout}
                  className="w-full rounded-full border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600"
                >
                  Keluar
                </button>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full rounded-full border border-slate-200 px-4 py-2 text-center text-sm font-semibold text-clinical-deep"
                  >
                    Masuk
                  </Link>
                  <Link
                    href="/screening"
                    onClick={() => setMobileOpen(false)}
                    className="w-full rounded-full bg-clinical-teal px-4 py-2 text-center text-sm font-semibold text-white"
                  >
                    Mulai Skrining
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
