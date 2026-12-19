import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Layers,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";

export interface LandingFeatureItem {
  badge: string;
  title: string;
  problem: string;
  solution: string;
}

export interface LandingFaqItem {
  question: string;
  answer: string;
}

export interface SeoLandingShellProps {
  currentPath:
    | "/woocommerce-to-shopify-csv-converter"
    | "/shopify-301-redirect-csv-generator";
  eyebrow: string;
  h1: string;
  lead: string;
  ctaLabel: string;
  ctaHref: string;
  specPills: readonly string[];
  features: readonly LandingFeatureItem[];
  faqs: readonly LandingFaqItem[];
  crossLinkLabel: string;
  crossLinkHref: string;
}

export function SeoLandingShell({
  currentPath,
  eyebrow,
  h1,
  lead,
  ctaLabel,
  ctaHref,
  specPills,
  features,
  faqs,
  crossLinkLabel,
  crossLinkHref,
}: SeoLandingShellProps) {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      {/* Compact Top Service Bar — matches main workbench */}
      <div
        id="migrate-service-bar"
        className="border-b border-slate-800 bg-slate-900 text-slate-100"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
          <p className="text-xs sm:text-[13px] text-slate-200 leading-snug">
            Migrating a messy 500+ SKU WooCommerce/Magento store or distributor
            .xlsx? Get a free 25-SKU dev-store-tested sample overnight.
          </p>
          <a
            id="migrate-service-email-link"
            href="mailto:parshant@skupatch.com?subject=25-SKU%20Migration%20Sample"
            className="inline-flex items-center gap-1.5 shrink-0 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap"
          >
            <Mail className="h-3.5 w-3.5 shrink-0" />
            <span>Email parshant@skupatch.com</span>
          </a>
        </div>
      </div>

      {/* Minimal Sticky Header — matches main workbench */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/"
                className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                  <Layers className="h-5 w-5" />
                </div>
                <span className="text-lg font-bold tracking-tight text-slate-900">
                  SkuPatch <span className="text-indigo-600">Migrate</span>
                </span>
              </Link>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 py-1 text-xs font-medium text-emerald-800">
                <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                <span>100% Browser-Local</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                href={ctaHref}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                <span>Open Live Tool</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <a
                href="https://skupatch.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 transition-colors"
              >
                <span>CSV Patcher</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Hero Panel */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700">
              {eyebrow}
            </span>
            {specPills.map((pill) => (
              <span
                key={pill}
                className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600"
              >
                {pill}
              </span>
            ))}
          </div>

          <h1 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {h1}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
            {lead}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={ctaHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
            <Link
              href={crossLinkHref}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 transition-colors"
            >
              <span>{crossLinkLabel}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              No server uploads, OAuth, or Shopify app installs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              RFC 4180 UTF-8 CSV output built directly in your browser
            </span>
          </div>
        </section>

        {/* Problem -> Solution Technical Grid */}
        <section aria-labelledby="spec-grid-heading" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="spec-grid-heading"
              className="text-base sm:text-lg font-bold tracking-tight text-slate-900"
            >
              Exact Import Errors Prevented
            </h2>
            <span className="font-mono text-xs text-slate-500">
              {features.length} automated rules
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {features.map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                    {item.badge}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <span className="font-semibold text-slate-800">Problem: </span>
                  {item.problem}
                </p>
                <p className="text-xs text-slate-700 leading-relaxed border-t border-slate-100 pt-2">
                  <span className="font-semibold text-emerald-800">Fix: </span>
                  {item.solution}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Technical FAQ */}
        <section
          aria-labelledby="faq-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
            <h2
              id="faq-heading"
              className="text-base sm:text-lg font-bold tracking-tight text-slate-900"
            >
              Technical FAQ
            </h2>
            <span className="font-mono text-[11px] text-slate-500">
              FAQPage Schema
            </span>
          </div>

          <dl className="divide-y divide-slate-100">
            {faqs.map((faq) => (
              <div key={faq.question} className="py-3.5 first:pt-1 last:pb-0">
                <dt className="text-sm font-semibold text-slate-900">
                  {faq.question}
                </dt>
                <dd className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Bottom Overnight 25-SKU Sample + Live Tool CTA */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-slate-100 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1 max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Overnight 25-SKU Dev-Store Sample
            </p>
            <h2 className="text-base sm:text-lg font-bold text-white">
              Migrating a messy 500+ SKU store or custom distributor .xlsx?
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Send your raw WooCommerce, Magento, or supplier export and get a
              free 25-SKU Shopify dev-store-tested sample overnight—or run the
              browser-local converter right now.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="mailto:parshant@skupatch.com?subject=25-SKU%20Migration%20Sample"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap"
            >
              <Mail className="h-4 w-4 shrink-0" />
              <span>Email parshant@skupatch.com</span>
            </a>
            <Link
              href={ctaHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <span>Launch Workbench</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </section>
      </main>

      {/* Subtle Footer with links to both guides & skupatch.com */}
      <footer className="mt-10 border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link
              href="/"
              className="font-semibold text-slate-700 hover:text-slate-900"
            >
              SkuPatch Migrate
            </Link>
            <span className="text-slate-300">•</span>
            <span>
              100% client-side execution — your catalog spreadsheets and URLs
              never leave your browser.
            </span>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-4 gap-y-1"
          >
            <Link
              href="/woocommerce-to-shopify-csv-converter"
              className={`hover:text-slate-900 transition-colors ${
                currentPath === "/woocommerce-to-shopify-csv-converter"
                  ? "font-semibold text-slate-900"
                  : "text-slate-600"
              }`}
            >
              WooCommerce to Shopify CSV
            </Link>
            <Link
              href="/shopify-301-redirect-csv-generator"
              className={`hover:text-slate-900 transition-colors ${
                currentPath === "/shopify-301-redirect-csv-generator"
                  ? "font-semibold text-slate-900"
                  : "text-slate-600"
              }`}
            >
              301 Redirect CSV Generator
            </Link>
            <a
              href="https://skupatch.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 underline underline-offset-2"
            >
              <span>skupatch.com</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
