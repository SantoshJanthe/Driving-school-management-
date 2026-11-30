import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { connection } from "next/server";

import { CursorTrail } from "@/components/layout/cursor-trail";
import { ServiceWorker } from "@/components/layout/service-worker";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { env } from "@/lib/env";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: env.appName,
    template: `%s · ${env.appName}`,
  },
  description: "Driving school management: applicants, training, payments, documents.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Driving School", statusBarStyle: "default" },
  icons: { apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1a1916",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Nosecone puts a per-request CSP nonce on the request; Next only applies it
  // when the layout is dynamic.
  await connection();
  return (
    // Browser extensions (e.g. QuillBot's data-qb-installed) add attributes to <html> before hydration.
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        <TooltipProvider>{children}</TooltipProvider>
        <CursorTrail />
        <ServiceWorker />
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
