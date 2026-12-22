import { ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

interface MedicalDisclaimerProps {
  compact?: boolean;
  className?: string;
}

export function MedicalDisclaimer({ compact = false, className }: MedicalDisclaimerProps) {
  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-teal-200/70 bg-white/80 px-4 py-3 text-clinical-muted backdrop-blur-sm",
        compact ? "rounded-full items-center px-5 py-2.5 text-xs" : "text-xs sm:text-sm",
        className
      )}
    >
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-50 text-clinical-deep">
        <ShieldAlert className="h-4 w-4" />
      </div>
      <p className="leading-relaxed">
        <strong className="font-semibold text-clinical-deep">Disclaimer Medis:</strong>{" "}
        TBCough AI adalah alat bantu{" "}
        <span className="font-medium text-clinical-charcoal">pre-screening awal</span>{" "}
        berbasis kecerdasan buatan,{" "}
        <strong className="font-semibold text-clinical-charcoal">
          bukan diagnosis medis definitif
        </strong>{" "}
        maupun pengganti pemeriksaan dokter atau tes laboratorium (TCM/Sputum BTA).
      </p>
    </div>
  );
}
