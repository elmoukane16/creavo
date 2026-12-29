import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  // Netlify sets URL to the live site address at build time; used for absolute social-preview links.
  metadataBase: new URL(process.env.URL ?? "http://localhost:3000"),
  openGraph: { type: "website", siteName: "STORAVID", title: "STORAVID — Create. Market. Sell.", description: "AI-powered ecommerce workspace for products, creative and landing pages." },
  twitter: { card: "summary_large_image" },
  title: { default: "STORAVID — Create. Market. Sell.", template: "%s · STORAVID" },
  applicationName: "Storavid",
  appleWebApp: { capable: true, title: "Storavid", statusBarStyle: "default" },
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