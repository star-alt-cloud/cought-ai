"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Cpu, Users } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { cn } from "@/lib/utils";

export function AdminTabs() {
  const pathname = usePathname();
  const { user } = useAuth();

  const tabs = [
    {
      href: "/admin",
      label: "Statistik Screening",
      icon: BarChart3,
      show: true,
    },
    {
      href: "/admin/users",
      label: "Manajemen Pengguna",
      icon: Users,
      show: user?.role === "ADMIN",
    },
    {
      href: "/admin/models",
      label: "Model AI & Dataset",
      icon: Cpu,
      show: user?.role === "ADMIN" || user?.role === "DATA_SCIENTIST",
    },
  ].filter((t) => t.show);

  return (
    <div className="mb-6 flex flex-wrap gap-2">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active =
          tab.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition",
              active
                ? "border-clinical-teal bg-clinical-teal text-white shadow-teal-glow"
                : "border-white/80 bg-white/85 text-clinical-deep hover:border-teal-200 hover:bg-teal-50/60"
            )}
          >
            <Icon className="h-4 w-4" />
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
