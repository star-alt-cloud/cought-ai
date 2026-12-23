import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function parseUtcSafeDate(isoDate: string): Date {
  // SQLite returns naive ISO strings without timezone suffix ("2026-12-23T15:12:00").
  // Treat naive timestamps as UTC so local display (WIB / Asia/Jakarta) is accurate.
  const trimmed = isoDate.trim();
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const normalized = hasTz ? trimmed : `${trimmed}Z`;
  return new Date(normalized);
}

export function formatTanggal(isoDate: string): string {
  try {
    const formatted = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(parseUtcSafeDate(isoDate));
    return `${formatted} WIB`;
  } catch {
    return isoDate;
  }
}

export function formatShortDate(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      timeZone: "Asia/Jakarta",
    }).format(parseUtcSafeDate(isoDate));
  } catch {
    return isoDate;
  }
}
