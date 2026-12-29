import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "CREATIVO — Create. Market. Sell.", template: "%s · CREATIVO" },
  applicationName: "CREATIVO",
  appleWebApp: { capable: true, title: "CREATIVO", statusBarStyle: "default" },
  description: "AI-powered ecommerce platform: UGC videos, product videos, ad creatives, copy and landing pages.",
};

export const viewport: Viewport = { themeColor: "#FFFFFF" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}