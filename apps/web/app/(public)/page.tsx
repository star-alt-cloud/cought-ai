import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FileAudio,
  HeartPulse,
  Lock,
  Mail,
  MapPin,
  Mic,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import { HeroIllustration } from "@/components/capsule/HeroIllustration";
import { MedicalDisclaimer } from "@/components/layout/MedicalDisclaimer";

export default function LandingPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 pt-8 sm:px-6 sm:pt-12">
      {/* HERO SECTION inside CapsuleShell */}
      <CapsuleShell padding="lg">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* Left column */}
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-teal-50/80 px-4 py-1.5 text-xs font-semibold text-clinical-deep">
              <span className="h-2 w-2 rounded-full bg-clinical-teal animate-pulse" />
              Pre-Screening Mandiri Berbasis AI
            </div>

            <h1 className="font-display text-4xl font-extrabold uppercase leading-[1.06] tracking-[-0.03em] text-clinical-charcoal sm:text-5xl lg:text-[3.4rem]">
              Deteksi Dini <span className="text-clinical-deep">Risiko</span>{" "}
              <span className="text-clinical-teal">TBC</span>
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-clinical-muted sm:text-lg">
              Analisis akustik suara batuk (CNN) yang dipadukan dengan gejala klinis dan
              faktor risiko untuk menghasilkan skor awal dalam hitungan detik.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link href="/screening">
                <CapsuleButton size="lg">
                  Mulai Pre-Screening
                  <ArrowRight className="h-5 w-5" />
                </CapsuleButton>
              </Link>
              <Link href="/register">
                <CapsuleButton variant="outline" size="lg">
                  Buat Akun Gratis
                </CapsuleButton>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-clinical-muted">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-clinical-teal" />
                Audio Privat & Terenkripsi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-clinical-teal" />
                Rekaman 2–5 Detik
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-clinical-teal" />
                Rekomendasi Tindak Lanjut
              </span>
            </div>
          </div>

          {/* Right column */}
          <div className="lg:col-span-6">
            <HeroIllustration />
          </div>
        </div>
      </CapsuleShell>

      {/* Mandatory Medical Disclaimer strip */}
      <MedicalDisclaimer compact />

      {/* CARA KERJA */}
      <section id="cara-kerja" className="scroll-mt-28 pt-4">
        <div className="mb-6 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-clinical-teal">
            Alur Sederhana
          </p>
          <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-clinical-charcoal sm:text-3xl">
            3 Langkah Pre-Screening TBCough AI
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              step: "01",
              title: "Pilih Gejala & Risiko",
              desc: "Isi keluhan klinis dan faktor risiko dengan pill chips interaktif hanya dalam 30 detik.",
              icon: HeartPulse,
            },
            {
              step: "02",
              title: "Rekam Suara Batuk",
              desc: "Rekam batuk selama 2–5 detik menggunakan mikrofon dengan visualisasi waveform real-time.",
              icon: Mic,
            },
            {
              step: "03",
              title: "Dapatkan Risk Score",
              desc: "Lihat skor risiko multimodal (0–100), kategori risiko, serta rekomendasi tindak lanjut faskes.",
              icon: Activity,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <CapsuleShell key={item.step} padding="sm" className="h-full">
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-clinical-teal">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="font-display text-3xl font-extrabold text-teal-100">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-clinical-charcoal">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-clinical-muted">
                  {item.desc}
                </p>
              </CapsuleShell>
            );
          })}
        </div>
      </section>

      {/* TENTANG */}
      <section id="tentang" className="scroll-mt-28">
        <CapsuleShell padding="md">
          <div className="grid gap-8 md:grid-cols-2 md:items-center">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3.5 py-1 text-xs font-bold text-clinical-deep">
                <Sparkles className="h-3.5 w-3.5 text-clinical-teal" />
                Arsitektur Multimodal Klinis
              </div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-clinical-charcoal sm:text-3xl">
                Dirancang Ramah, Cepat & Menjaga Privasi Pasien
              </h2>
              <p className="text-sm leading-relaxed text-clinical-muted sm:text-base">
                TBCough AI menggabungkan ekstraksi fitur <strong>Mel-Spectrogram / MFCC</strong>{" "}
                dengan inferensi <strong>CNN</strong> yang berjalan di server Python FastAPI.
                Seluruh rekaman suara dipisahkan dari metadata database dan disimpan secara
                privat pada object storage terenkripsi.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  icon: FileAudio,
                  title: "Normalisasi 16kHz",
                  text: "Otomatis konversi & reduksi noise via FFmpeg + Librosa.",
                },
                {
                  icon: ShieldCheck,
                  title: "Akses RBAC & JWT",
                  text: "Pemisahan hak akses User, Nakes, Admin, dan Data Scientist.",
                },
                {
                  icon: Lock,
                  title: "Storage Privat",
                  text: "MinIO/S3 dengan pre-signed URL berdurasi singkat.",
                },
                {
                  icon: Activity,
                  title: "Target ≤ 5 Detik",
                  text: "Model AI di-load saat startup untuk respon instan.",
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4"
                  >
                    <Icon className="h-5 w-5 text-clinical-teal" />
                    <p className="mt-2.5 text-sm font-bold text-clinical-deep">{feat.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-clinical-muted">{feat.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </CapsuleShell>
      </section>

      {/* KONTAK / FOOTER */}
      <footer id="kontak" className="scroll-mt-28 pt-2">
        <div className="rounded-[2rem] border border-white/80 bg-white/80 px-6 py-6 backdrop-blur-md sm:px-10">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="font-display text-lg font-extrabold text-clinical-deep">
                TBCough <span className="text-clinical-teal">AI</span>
              </p>
              <p className="mt-1 text-xs text-clinical-muted">
                Sistem Pre-Screening Risiko Tuberkulosis — SKPL TBCough AI V4
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-clinical-muted">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-clinical-teal" />
                support@tbcough.ai
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-clinical-teal" />
                Madiun, Indonesia
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
