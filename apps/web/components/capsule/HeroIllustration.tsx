import { Activity, ShieldCheck, Zap } from "lucide-react";
import { FloatingBadge } from "@/components/capsule/FloatingBadge";

export function HeroIllustration() {
  return (
    <div className="relative mx-auto flex w-full max-w-md items-center justify-center py-8">
      {/* Soft glowing backdrop orb */}
      <div className="absolute h-72 w-72 rounded-full bg-gradient-to-tr from-clinical-mint via-teal-100 to-clinical-cyan blur-2xl opacity-80" />

      {/* Central minimalist clinical capsule illustration (SVG) */}
      <div className="relative z-10 flex h-80 w-80 items-center justify-center rounded-[2.5rem] border border-white/80 bg-gradient-to-br from-white/95 to-teal-50/70 shadow-[0_24px_60px_-20px_rgba(15,76,92,0.16)]">
        <svg
          viewBox="0 0 260 260"
          className="h-64 w-64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Ilustrasi analisis akustik paru-paru TBCough AI"
        >
          {/* Outer pulse rings */}
          <circle cx="130" cy="130" r="108" stroke="#CCFBF1" strokeWidth="2" strokeDasharray="6 6" />
          <circle cx="130" cy="130" r="86" fill="#F0FDFA" stroke="#99F6E4" strokeWidth="1.5" />

          {/* Minimalist trachea & bronchi */}
          <path
            d="M130 58V108M130 108C116 118 98 124 90 132M130 108C144 118 162 124 170 132"
            stroke="#0F4C5C"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Left Lung */}
          <path
            d="M116 106C98 100 68 118 68 158C68 186 80 198 100 194C112 191 118 178 118 158V106Z"
            fill="url(#lungGradLeft)"
            stroke="#0D9488"
            strokeWidth="3"
          />

          {/* Right Lung */}
          <path
            d="M144 106C162 100 192 118 192 158C192 186 180 198 160 194C148 191 142 178 142 158V106Z"
            fill="url(#lungGradRight)"
            stroke="#0D9488"
            strokeWidth="3"
          />

          {/* Acoustic Waveform Overlay */}
          <path
            d="M42 146H68L78 124L90 166L102 138L114 152H146L158 134L170 164L182 120L194 146H218"
            stroke="#14B8A6"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* AI scan highlight dot */}
          <circle cx="130" cy="58" r="7" fill="#14B8A6" />
          <circle cx="130" cy="58" r="13" stroke="#14B8A6" strokeWidth="2" opacity="0.35" />

          <defs>
            <linearGradient id="lungGradLeft" x1="68" y1="104" x2="118" y2="195" gradientUnits="userSpaceOnUse">
              <stop stopColor="#99F6E4" stopOpacity="0.85" />
              <stop offset="1" stopColor="#14B8A6" stopOpacity="0.25" />
            </linearGradient>
            <linearGradient id="lungGradRight" x1="192" y1="104" x2="142" y2="195" gradientUnits="userSpaceOnUse">
              <stop stopColor="#99F6E4" stopOpacity="0.85" />
              <stop offset="1" stopColor="#14B8A6" stopOpacity="0.25" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Floating Glassmorphism Badges */}
      <FloatingBadge
        icon={<ShieldCheck className="h-5 w-5" />}
        label="Akurasi AI ~80%+"
        sublabel="Model CNN Mel-Spec"
        animate="normal"
        className="absolute -left-2 top-8 z-20 sm:-left-6"
      />
      <FloatingBadge
        icon={<Zap className="h-5 w-5" />}
        label="Hasil < 5 Detik"
        sublabel="Inferensi Real-Time"
        animate="delayed"
        className="absolute -right-2 bottom-10 z-20 sm:-right-6"
      />
      <FloatingBadge
        icon={<Activity className="h-5 w-5" />}
        label="Multimodal"
        sublabel="Suara + Gejala Klinis"
        animate="normal"
        className="absolute -left-1 bottom-2 z-20 hidden sm:flex"
      />
    </div>
  );
}
