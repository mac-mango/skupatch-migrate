"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  GitFork,
  Lock,
  Mail,
  ShieldCheck,
  Table2,
  X,
} from "lucide-react";
import { type ProductRedirectSeed } from "@/lib/types";
import { BrandMark } from "./BrandMark";
import { ProductMigrationTab } from "./ProductMigrationTab";
import { RedirectGeneratorTab } from "./RedirectGeneratorTab";

type MigrateTabId = "products" | "redirects";

function subscribeLocation(callback: () => void): () => void {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getTabFromUrl(): MigrateTabId {
  return new URLSearchParams(window.location.search).get("tab") === "redirects"
    ? "redirects"
    : "products";
}

function getServerTab(): MigrateTabId {
  return "products";
}

interface TabMeta {
  id: MigrateTabId;
  domId: string;
  panelId: string;
  stepNumber: string;
  label: string;
  title: string;
  description: string;
  metaTag: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TABS: TabMeta[] = [
  {
    id: "products",
    domId: "tab-products",
    panelId: "panel-products",
    stepNumber: "01",
    label: "1. Product Migration Converter",
    title: "Turn messy WooCommerce & supplier sheets into strict Shopify CSVs.",
    description:
      "Parent-to-variant inheritance, 3-option compaction, gallery image rows, sale vs. compare-at pricing, and shortcode cleanup — computed locally in milliseconds.",
    metaTag: "WooCommerce / .xlsx → Shopify Product CSV",
    icon: Table2,
  },
  {
    id: "redirects",
    domId: "tab-redirects",
    panelId: "panel-redirects",
    stepNumber: "02",
    label: "2. 301 Redirect CSV Generator",
    title: "Ship clean Shopify 301 redirects without losing search equity.",
    description:
      "Normalize legacy domains, flatten redirect chains, drop multi-hop loops, deduplicate sources, and catch Shopify-reserved routes before upload.",
    metaTag: "Redirect from,Redirect to • UTF-8 LF",
    icon: GitFork,
  },
];

export function MigrateApp() {
  const urlTab = useSyncExternalStore(
    subscribeLocation,
    getTabFromUrl,
    getServerTab
  );
  const [manualTab, setManualTab] = useState<MigrateTabId | null>(null);
  const activeTab = manualTab ?? urlTab;
  const setActiveTab = useCallback((tab: MigrateTabId) => {
    setManualTab(tab);
  }, []);
  const [redirectSeeds, setRedirectSeeds] = useState<ProductRedirectSeed[]>([]);
  const [redirectSourceName, setRedirectSourceName] = useState<string | null>(null);
  const [importRevision, setImportRevision] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3800);
  }, []);

  const handleSendToRedirects = useCallback(
    (seeds: ProductRedirectSeed[], sourceFileName: string) => {
      setRedirectSeeds(seeds);
      setRedirectSourceName(sourceFileName);
      setImportRevision((prev) => prev + 1);
      setActiveTab("redirects");
      showToast(
        `Synced ${seeds.length.toLocaleString()} product ${
          seeds.length === 1 ? "URL" : "URLs"
        } to 301 Redirect CSV Generator`
      );
    },
    [setActiveTab, showToast]
  );

  const activeTabMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  return (
    <div className="min-h-screen flex flex-col studio-canvas text-[var(--ink)] overflow-x-hidden">
      {/* Compact Top Service Bar — visible on both desktop and mobile */}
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
            {/* Brand + Browser-Local Trust Pill */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2.5">
                <BrandMark className="h-9 w-9 shrink-0" />
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-[19px] font-bold tracking-[-0.03em] text-[var(--ink)]">
                    SkuPatch
                  </span>
                  <span className="font-display text-[19px] font-bold tracking-[-0.03em] text-[var(--forest)]">
                    Migrate
                  </span>
                </div>
              </div>

              <div
                id="trust-pill"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--forest-border)] bg-[var(--forest-soft)]/90 px-3 py-1 text-[11px] font-semibold tracking-tight text-[var(--forest)]"
              >
                <Lock className="h-3 w-3 shrink-0" />
                <span>100% Browser-Local</span>
              </div>
            </div>

            {/* Link back to SkuPatch CSV Patcher */}
            <div className="flex items-center gap-2.5">
              <a
                href="https://skupatch.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--ink)] shadow-[0_1px_2px_rgba(17,25,22,0.04)] hover:border-[var(--obsidian)] hover:bg-[var(--obsidian)] hover:text-white transition-all"
              >
                <span>CSV Patcher</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Main Workbench */}
      <main className="flex-1 mx-auto w-full max-w-[1380px] px-4 sm:px-6 lg:px-8 pt-8 pb-12">
        {/* Editorial Hero + Architectural 2-Step Switcher (Unboxed on Canvas) */}
        <section aria-label="Migration tools switcher" className="mb-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <h1 className="font-display text-[26px] sm:text-[34px] font-bold tracking-[-0.035em] leading-[1.12] text-[var(--ink)]">
                {activeTabMeta.title}
              </h1>
              <p className="mt-2.5 text-sm sm:text-[15px] text-[var(--ink-secondary)] leading-relaxed max-w-2xl">
                {activeTabMeta.description}
              </p>
            </div>

            <div className="flex flex-col items-start lg:items-end gap-1.5 shrink-0">
              <span className="inline-flex items-center gap-1.5 font-data text-[11px] font-medium text-[var(--ink-secondary)] bg-white/80 border border-[var(--border)] rounded-md px-2.5 py-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--forest)] shrink-0" />
                Zero server uploads · RFC 4180 UTF-8 LF
              </span>
              <span className="font-data text-[11px] text-[var(--ink-muted)] px-0.5">
                {activeTabMeta.metaTag}
              </span>
            </div>
          </div>

          {/* Architectural Tab Bar */}
          <div
            role="tablist"
            aria-label="SkuPatch Migrate Tabs"
            className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const showSyncedBadge =
                tab.id === "redirects" && redirectSeeds.length > 0;

              return (
                <button
                  key={tab.id}
                  id={tab.domId}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={tab.panelId}
                  onClick={() => setActiveTab(tab.id)}
                  className={`group relative flex items-center justify-between gap-3 rounded-xl px-4 py-3.5 text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--forest)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--canvas)] ${
                    isActive
                      ? "bg-white text-[var(--ink)] border border-[var(--obsidian)]/85 shadow-[0_2px_4px_rgba(17,25,22,0.06),0_12px_26px_-16px_rgba(17,25,22,0.22)]"
                      : "bg-white/60 text-[var(--ink-secondary)] border border-[var(--border)] hover:bg-white hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        isActive
                          ? "bg-[var(--obsidian)] text-white"
                          : "bg-[var(--canvas-subtle)] text-[var(--ink-secondary)] group-hover:bg-[#e5e3da] group-hover:text-[var(--ink)]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold tracking-[-0.01em] truncate">
                        {tab.label}
                      </div>
                      <div className="font-data text-[11px] text-[var(--ink-muted)] truncate mt-0.5">
                        {tab.metaTag}
                      </div>
                    </div>
                  </div>

                  {showSyncedBadge ? (
                    <span
                      className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-data font-semibold border ${
                        isActive
                          ? "bg-[var(--cobalt-soft)] text-[var(--cobalt)] border-[var(--cobalt-border)]"
                          : "bg-[var(--cobalt-soft)]/80 text-[var(--cobalt)] border-[var(--cobalt-border)]/80"
                      }`}
                    >
                      {redirectSeeds.length.toLocaleString()} synced
                    </span>
                  ) : (
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-data font-semibold border ${
                        isActive
                          ? "bg-[var(--forest-soft)] text-[var(--forest)] border-[var(--forest-border)]"
                          : "bg-[var(--canvas-subtle)] text-[var(--ink-muted)] border-transparent"
                      }`}
                    >
                      STEP {tab.stepNumber}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Keep both tabs mounted so switching never loses user work */}
        <div
          id="panel-products"
          role="tabpanel"
          aria-labelledby="tab-products"
          className={activeTab === "products" ? "block" : "hidden"}
        >
          <ProductMigrationTab onSendToRedirects={handleSendToRedirects} />
        </div>

        <div
          id="panel-redirects"
          role="tabpanel"
          aria-labelledby="tab-redirects"
          className={activeTab === "redirects" ? "block" : "hidden"}
        >
          <RedirectGeneratorTab
            importedSeeds={redirectSeeds}
            importedSourceName={redirectSourceName}
            importRevision={importRevision}
          />
        </div>
      </main>

      {/* Subtle Architectural Footer */}
      <footer className="mt-auto border-t border-[var(--border)] bg-[#efeee8]/75">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-display font-bold text-[var(--ink)] tracking-tight">
              SkuPatch Migrate
            </span>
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
              className="text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors"
            >
              WooCommerce to Shopify CSV
            </Link>
            <Link
              href="/shopify-301-redirect-csv-generator"
              className="text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors"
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

      {/* Dismissible Sync Toast */}
      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-5 z-40 flex items-center gap-2.5 rounded-xl border border-white/15 bg-[var(--obsidian)] px-4 py-3 text-xs font-medium text-white shadow-[0_14px_30px_-8px_rgba(11,18,15,0.45)] max-w-md animate-panel-reveal"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ade80]" />
          <span className="leading-snug">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="ml-1 rounded p-0.5 text-[#9eb0a5] hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
