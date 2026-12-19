import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

const TITLE =
  "SkuPatch Migrate — WooCommerce & Supplier .xlsx to Shopify CSV + 301 Redirect Generator";
const DESCRIPTION =
  "Convert WooCommerce product exports and supplier .xlsx spreadsheets into strict Shopify Product CSVs and clean 301 Redirect CSVs. 100% browser-local with zero uploads or OAuth.";

export const metadata: Metadata = {
  metadataBase: new URL("https://migrate.skupatch.com"),
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: "SkuPatch Migrate",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50 text-slate-900 font-sans antialiased selection:bg-emerald-100 selection:text-emerald-900">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
