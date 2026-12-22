"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldX } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/components/providers/AuthProvider";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import type { UserRole } from "@/types/api";

interface AuthGuardProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export function AuthGuard({ children, allowedRoles }: AuthGuardProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated || !user) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center px-4">
        <div className="glass-badge flex items-center gap-3 px-6 py-4">
          <Loader2 className="h-5 w-5 animate-spin text-clinical-teal" />
          <span className="text-sm font-medium text-clinical-deep">Memverifikasi sesi...</span>
        </div>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <CapsuleShell className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500">
            <ShieldX className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl font-bold text-clinical-charcoal">
            Akses Dibatasi
          </h1>
          <p className="mt-2 text-sm text-clinical-muted">
            Akun Anda ({user.role}) tidak memiliki izin untuk membuka halaman ini.
          </p>
          <div className="mt-6">
            <Link href="/dashboard">
              <CapsuleButton>Kembali ke Dashboard</CapsuleButton>
            </Link>
          </div>
        </CapsuleShell>
      </div>
    );
  }

  return <>{children}</>;
}
