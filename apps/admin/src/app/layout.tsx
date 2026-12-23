import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import "./globals.css";

const latin = Inter({ subsets: ["latin"], variable: "--font-latin", display: "swap" });

export const metadata: Metadata = { title: { default: "Albayan Admin", template: "%s | Albayan Admin" }, robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={latin.variable}>
      <body className="min-h-dvh bg-surface-alt text-ink antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
