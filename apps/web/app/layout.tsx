import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
import { CapsuleNavbar } from "@/components/capsule/CapsuleNavbar";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TBCough AI — Pre-Screening Risiko Tuberkulosis Berbasis AI",
  description:
    "Platform pre-screening awal risiko Tuberkulosis mandiri berbasis analisis akustik suara batuk (CNN), gejala klinis, dan faktor risiko.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${inter.variable}`}>
      <body className="font-sans antialiased">
        <AppProviders>
          <div className="flex min-h-screen flex-col">
            <CapsuleNavbar />
            <main className="flex-1 pb-12">{children}</main>
          </div>
        </AppProviders>
      </body>
    </html>
  );
}
