import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { BrandMark } from "./BrandMark";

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
    <div className="min-h-screen flex flex-col studio-canvas text-[var(--ink)] overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      {/* Compact Top Service Bar — matches main workbench */}
      <div
        id="migrate-service-bar"
        className="border-b border-white/10 bg-[var(--obsidian)] text-[#e8ece9]"
      >
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
          <p className="text-xs sm:text-[13px] text-[#d7dfd9] leading-snug">
            Migrating a messy 500+ SKU WooCommerce/Magento store or distributor
            .xlsx? Get a free 25-SKU dev-store-tested sample overnight.
          </p>
          <a
            id="migrate-service-email-link"
            href="mailto:parshant@skupatch.com?subject=25-SKU%20Migration%20Sample"
            className="inline-flex items-center gap-1.5 shrink-0 rounded-md bg-[#177a4d] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1e925d] transition-colors whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
          >
            <Mail className="h-3.5 w-3.5 shrink-0" />
            <span>Email parshant@skupatch.com</span>
          </a>
        </div>
      </div>

      {/* Minimal Translucent Studio Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[#f5f4ef]/88 backdrop-blur-md">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/"
                className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--forest)] rounded-lg"
              >
                <BrandMark className="h-9 w-9 shrink-0" />
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-[19px] font-bold tracking-[-0.03em] text-[var(--ink)]">
                    SkuPatch
                  </span>
                  <span className="font-display text-[19px] font-bold tracking-[-0.03em] text-[var(--forest)]">
                    Migrate
                  </span>
                </div>
              </Link>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--forest-border)] bg-[var(--forest-soft)]/90 px-3 py-1 text-[11px] font-semibold tracking-tight text-[var(--forest)]">
                <Lock className="h-3 w-3 shrink-0" />
                <span>100% Browser-Local</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                href={ctaHref}
                className="btn-forest inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
              >
                <span>Open Live Tool</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <a
                href="https://skupatch.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--ink)] hover:border-[var(--obsidian)] hover:bg-[var(--obsidian)] hover:text-white transition-all"
              >
                <span>CSV Patcher</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-10">
        {/* Editorial Hero Panel */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md border border-[var(--forest-border)] bg-[var(--forest-soft)] px-2.5 py-0.5 font-data text-[11px] font-semibold text-[var(--forest)]">
              {eyebrow}
            </span>
            {specPills.map((pill) => (
              <span
                key={pill}
                className="inline-flex items-center rounded-md border border-[var(--border)] bg-white px-2 py-0.5 font-data text-[11px] font-medium text-[var(--ink-secondary)]"
              >
                {pill}
              </span>
            ))}
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.035em] leading-[1.1] text-[var(--ink)] max-w-4xl">
            {h1}
          </h1>
          <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-3xl">
            {lead}
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <Link
              href={ctaHref}
              className="btn-forest inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
            <Link
              href={crossLinkHref}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-white px-4 py-3 text-xs sm:text-sm font-semibold text-[var(--ink)] hover:border-[var(--obsidian)] hover:bg-[var(--obsidian)] hover:text-white transition-all"
            >
              <span>{crossLinkLabel}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>

          <div className="pt-4 border-t border-[var(--border)] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[var(--forest)] shrink-0" />
              No server uploads, OAuth, or Shopify app installs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[var(--forest)] shrink-0" />
              RFC 4180 UTF-8 CSV output built directly in your browser
            </span>
          </div>
        </section>

        {/* Problem -> Solution Technical Grid */}
        <section aria-labelledby="spec-grid-heading" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="spec-grid-heading"
              className="font-display text-lg sm:text-xl font-bold tracking-[-0.02em] text-[var(--ink)]"
            >
              Exact Import Errors Prevented
            </h2>
            <span className="font-data text-xs text-[var(--ink-muted)]">
              {features.length} automated rules
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {features.map((item) => (
              <article
                key={item.title}
                className="studio-card-interactive rounded-2xl p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-md border border-[var(--forest-border)] bg-[var(--forest-soft)] px-2 py-0.5 font-data text-[11px] font-semibold text-[var(--forest)]">
                    {item.badge}
                  </span>
                </div>
                <h3 className="font-display text-base font-bold tracking-[-0.015em] text-[var(--ink)]">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-[13px] text-[var(--ink-secondary)] leading-relaxed">
                  <span className="font-semibold text-[var(--ink)]">
                    Problem:{" "}
                  </span>
                  {item.problem}
                </p>
                <p className="text-xs sm:text-[13px] text-[var(--ink-secondary)] leading-relaxed border-t border-[var(--border)] pt-2.5">
                  <span className="font-semibold text-[var(--forest)]">
                    Fix:{" "}
                  </span>
                  {item.solution}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Technical FAQ */}
        <section
          aria-labelledby="faq-heading"
          className="studio-card rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border)] pb-3">
            <h2
              id="faq-heading"
              className="font-display text-lg font-bold tracking-[-0.02em] text-[var(--ink)]"
            >
              Technical FAQ
            </h2>
            <span className="font-data text-[11px] text-[var(--ink-muted)]">
              FAQPage Schema
            </span>
          </div>

          <dl className="divide-y divide-[var(--border)]">
            {faqs.map((faq) => (
              <div key={faq.question} className="py-4 first:pt-1 last:pb-0">
                <dt className="text-sm font-bold text-[var(--ink)]">
                  {faq.question}
                </dt>
                <dd className="mt-1.5 text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Bottom Overnight 25-SKU Sample + Live Tool CTA */}
        <section className="studio-dark-panel rounded-2xl p-6 sm:p-7 text-[#e8ece9] flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <p className="font-data text-[11px] font-semibold uppercase tracking-wider text-[#7ee0a8]">
              Overnight 25-SKU Dev-Store Sample
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-[-0.02em] text-white">
              Migrating a messy 500+ SKU store or custom distributor .xlsx?
            </h2>
            <p className="text-xs sm:text-sm text-[#c4d0c8] leading-relaxed">
              Send your raw WooCommerce, Magento, or supplier export and get a
              free 25-SKU Shopify dev-store-tested sample overnight—or run the
              browser-local converter right now.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="mailto:parshant@skupatch.com?subject=25-SKU%20Migration%20Sample"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#18804f] hover:bg-[#1e965d] border border-[#34d399]/35 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors whitespace-nowrap"
            >
              <Mail className="h-4 w-4 shrink-0" />
              <span>Email parshant@skupatch.com</span>
            </a>
            <Link
              href={ctaHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/15 transition-colors whitespace-nowrap"
            >
              <span>Launch Workbench</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </section>
      </main>

      {/* Subtle Architectural Footer */}
      <footer className="mt-auto border-t border-[var(--border)] bg-[#efeee8]/75">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link
              href="/"
              className="font-display font-bold text-[var(--ink)] tracking-tight"
            >
              SkuPatch Migrate
            </Link>
            <span className="text-[var(--border-strong)]">/</span>
            <span>
              100% client-side execution — your catalog spreadsheets and URLs
              never leave your browser.
            </span>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-1"
          >
            <Link
              href="/woocommerce-to-shopify-csv-converter"
              className={`hover:text-[var(--ink)] transition-colors ${
                currentPath === "/woocommerce-to-shopify-csv-converter"
                  ? "font-semibold text-[var(--ink)]"
                  : "text-[var(--ink-secondary)]"
              }`}
            >
              WooCommerce to Shopify CSV
            </Link>
            <Link
              href="/shopify-301-redirect-csv-generator"
              className={`hover:text-[var(--ink)] transition-colors ${
                currentPath === "/shopify-301-redirect-csv-generator"
                  ? "font-semibold text-[var(--ink)]"
                  : "text-[var(--ink-secondary)]"
              }`}
            >
              301 Redirect CSV Generator
            </Link>
            <a
              href="https://skupatch.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[var(--forest)] hover:text-[var(--forest-hover)] underline underline-offset-4 decoration-[var(--forest-border)] hover:decoration-[var(--forest)] transition-colors"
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
