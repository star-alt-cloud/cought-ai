import type { Metadata } from "next";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
import { CapsuleNavbar } from "@/components/capsule/CapsuleNavbar";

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
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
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
