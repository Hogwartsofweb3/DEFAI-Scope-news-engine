import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DEFAI Scope News Engine — Automated Market Intelligence Terminal",
  description:
    "Sub-30s crypto/DeFi/AI ingestion, deterministic pre-filtering, live CoinGecko verification, Satori branded auto-graphics, and closed-loop editorial style memory.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
