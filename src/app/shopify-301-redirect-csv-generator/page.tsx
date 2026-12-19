import type { Metadata } from "next";
import {
  SeoLandingShell,
  type LandingFaqItem,
  type LandingFeatureItem,
} from "@/components/SeoLandingShell";

const TITLE =
  "Shopify 301 Redirect CSV Generator (Redirect from,Redirect to) | SkuPatch Migrate";
const DESCRIPTION =
  "Generate clean Shopify Redirect from,Redirect to CSVs in your browser. Strips domains and URL hashes, flags Shopify-reserved paths (/cart, /checkout, /admin, /products, /orders), flattens chains, and drops multi-hop loops.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/shopify-301-redirect-csv-generator",
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "https://migrate.skupatch.com/shopify-301-redirect-csv-generator",
    siteName: "SkuPatch Migrate",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

const SPEC_PILLS = [
  "Redirect from,Redirect to",
  "Chain Flattening",
  "Loop Detection",
  "Reserved Path Guard",
] as const;

const FEATURES: readonly LandingFeatureItem[] = [
  {
    badge: "URL NORMALIZATION",
    title: "Strip domains, trailing slashes & hash fragments",
    problem:
      "Legacy exports mix full URLs (https://oldstore.com/product/mug/), bare domains, trailing slashes, and client-side #hash fragments after query strings that break Shopify matching.",
    solution:
      "Strips protocols and domains, enforces a leading / on both columns, removes trailing slashes, preserves relative .html/.php routes, and strips #hash fragments even after ?query parameters.",
  },
  {
    badge: "RESERVED PATHS",
    title: "Catch Shopify-reserved routes before import",
    problem:
      "Shopify silently ignores or rejects redirects targeting system routes like /admin, /cart, /checkout, /orders, and fixed index routes like /products or /collections.",
    solution:
      "Flags reserved routes (/admin, /cart, /checkout, /orders, /products, /collections, /apps, /services) with row-level warnings while keeping valid deleted-product subpaths (/products/old-sku) Ready, plus a 1-click exclude toggle.",
  },
  {
    badge: "CHAIN FLATTENING",
    title: "Flatten multi-hop redirect chains (A → B → C)",
    problem:
      "Stacked migrations accumulate A → B → C chains that waste crawl budget, add latency, and dilute 301 link equity.",
    solution:
      "Traverses the full redirect graph in memory and automatically rewrites A → B → C into direct 1-hop A → C rules while logging every flattened chain in the audit drawer.",
  },
  {
    badge: "LOOP & DEDUPE GUARD",
    title: "Drop self-redirects, multi-hop cycles & duplicates",
    problem:
      "Duplicate Redirect from rows, 1-hop self-redirects (from === to), multi-hop cycles (A → B → A), and blank targets cause Shopify CSV import errors or infinite browser loops.",
    solution:
      "Deduplicates identical Redirect from paths (case-insensitive, first occurrence wins), drops self-loops and multi-hop cycles, skips incomplete rows, and reports exact counts per rule.",
  },
  {
    badge: "3 INPUT PATHS",
    title: "Tab 1 product handoff, .csv/.xlsx upload, or bulk paste",
    problem:
      "Building redirect maps manually after converting a WooCommerce catalog wastes hours matching old slugs to new Shopify handles.",
    solution:
      "Auto-populates /product/<old-slug> → /products/<handle> directly from Tab 1 with an editable prefix selector (/product/, /shop/, /p/, or custom), or accepts 2-column .csv/.xlsx uploads and bulk pasted pairs.",
  },
  {
    badge: "SHOPIFY CSV SPEC",
    title: "Exact Redirect from,Redirect to header output",
    problem:
      "Shopify Admin rejects redirect CSVs when headers are misnamed (old_url,new_url) or inconsistently quoted.",
    solution:
      "Exports clean RFC 4180 UTF-8 skupatch-redirects.csv files with Shopify's exact Redirect from,Redirect to header, ready for Content → Menus → URL Redirects → Import.",
  },
];

const FAQS: readonly LandingFaqItem[] = [
  {
    question: "What CSV headers does Shopify require for URL redirect imports?",
    answer:
      "Shopify requires the exact two-column header: Redirect from,Redirect to. SkuPatch Migrate always exports skupatch-redirects.csv with those exact headers and normalized relative paths starting with a leading slash.",
  },
  {
    question:
      "Which paths are reserved by Shopify and flagged by the validator?",
    answer:
      "Shopify reserves system prefixes including /admin, /cart, /carts, /checkout, /checkouts, /orders, /apps, /application, and /services, plus fixed index paths /products, /collections, and /collections/all. Valid deleted-product subpaths such as /products/discontinued-item remain allowed and unflagged.",
  },
  {
    question:
      "How does the generator handle redirect chains and multi-hop redirect loops?",
    answer:
      "Before export, the engine walks the full redirect graph. Multi-hop chains like /legacy-a → /mid-b → /products/final-c are automatically flattened to /legacy-a → /products/final-c with a Chain Flattened notice, while self-redirects and multi-hop cycles (/a → /b → /a) are dropped with Redirect Loop warnings.",
  },
  {
    question:
      "How are query strings and #hash fragments handled when normalizing URLs?",
    answer:
      "Client-side #hash fragments are always stripped (including hashes appearing after a query string like ?color=green#specs) because browsers never send fragments to the server. Query strings are preserved when present, while domains, protocols, duplicate slashes, and trailing slashes are normalized.",
  },
  {
    question:
      "Can I generate 301 redirects straight from my WooCommerce product export?",
    answer:
      "Yes. Convert your WooCommerce CSV or supplier .xlsx in Tab 1, click 'Send Products to 301 Redirect Tab', choose your old URL prefix (/product/, /shop/, /p/, or custom), and export your Shopify redirects CSV without re-uploading anything.",
  },
];

export default function ShopifyRedirectGeneratorPage() {
  return (
    <SeoLandingShell
      currentPath="/shopify-301-redirect-csv-generator"
      eyebrow="SEO Migration Spec"
      h1="Shopify 301 Redirect CSV Generator"
      lead="Generate clean Redirect from,Redirect to CSVs for Shopify Admin in seconds—100% browser-local. Automatically strips domains and URL hashes, flags Shopify-reserved routes (/cart, /checkout, /admin, /products, /orders), flattens redirect chains, and drops duplicate or looping entries."
      ctaLabel="Open 301 Redirect CSV Generator"
      ctaHref="/?tab=redirects"
      specPills={SPEC_PILLS}
      features={FEATURES}
      faqs={FAQS}
      crossLinkLabel="Converting WooCommerce products?"
      crossLinkHref="/woocommerce-to-shopify-csv-converter"
    />
  );
}
