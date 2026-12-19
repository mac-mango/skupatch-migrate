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
  Layers,
  Lock,
  Mail,
  ShieldCheck,
  Table2,
  X,
} from "lucide-react";
import { type ProductRedirectSeed } from "@/lib/types";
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
  icon: React.ComponentType<{ className?: string }>;
}

const TABS: TabMeta[] = [
  {
    id: "products",
    domId: "tab-products",
    panelId: "panel-products",
    stepNumber: "1",
    label: "1. Product Migration Converter",
    title: "Product Migration Converter",
    description:
      "Convert WooCommerce exports or supplier .xlsx sheets into strict Shopify Product CSVs with variant grouping, image rows, pricing rules, and shortcode cleanup.",
    icon: Table2,
  },
  {
    id: "redirects",
    domId: "tab-redirects",
    panelId: "panel-redirects",
    stepNumber: "2",
    label: "2. 301 Redirect CSV Generator",
    title: "301 Redirect CSV Generator",
    description:
      "Generate clean Shopify-ready 301 Redirect CSVs with protocol stripping, duplicate removal, self-redirect filtering, and reserved path warnings.",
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
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 overflow-x-hidden">
      {/* Compact Top Service Bar — always visible on both desktop and mobile */}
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

      {/* Minimal Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            {/* Brand + Browser-Local Trust Pill */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                  <Layers className="h-5 w-5" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-bold tracking-tight text-slate-900">
                    SkuPatch{" "}
                    <span className="text-indigo-600">Migrate</span>
                  </span>
                </div>
              </div>

              <div
                id="trust-pill"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 py-1 text-xs font-medium text-emerald-800"
              >
                <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                <span>100% Browser-Local</span>
              </div>
            </div>

            {/* Link back to SkuPatch CSV Patcher */}
            <div className="flex items-center gap-2.5">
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

      {/* Main Workbench */}
      <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6">
        {/* Workspace Header & Tab Switcher */}
        <section
          aria-label="Migration tools switcher"
          className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                {activeTabMeta.title}
              </h1>
              <p className="mt-1 text-sm text-slate-600 max-w-3xl leading-relaxed">
                {activeTabMeta.description}
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>Zero server uploads • RFC 4180 UTF-8 CSV output</span>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="SkuPatch Migrate Tabs"
            className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2.5 rounded-xl bg-slate-100/90 p-1.5 border border-slate-200/70"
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
                  className={`flex items-center justify-between gap-2 rounded-lg px-4 py-2.5 text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 ${
                    isActive
                      ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200"
                      : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                        isActive
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200/80 text-slate-600"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-semibold">{tab.label}</span>
                  </div>

                  {showSyncedBadge ? (
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-data font-semibold ${
                        isActive
                          ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                          : "bg-indigo-100/80 text-indigo-700 border border-indigo-200/70"
                      }`}
                    >
                      {redirectSeeds.length.toLocaleString()} synced
                    </span>
                  ) : (
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-data font-semibold ${
                        isActive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-200/70 text-slate-600"
                      }`}
                    >
                      Step {tab.stepNumber}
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

      {/* Subtle Footer */}
      <footer className="mt-10 border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-slate-700">SkuPatch Migrate</span>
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
              className="text-slate-600 hover:text-slate-900 transition-colors"
            >
              WooCommerce to Shopify CSV
            </Link>
            <Link
              href="/shopify-301-redirect-csv-generator"
              className="text-slate-600 hover:text-slate-900 transition-colors"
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

      {/* Dismissible Sync Toast */}
      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-5 z-40 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-lg max-w-md"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="leading-snug">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="ml-1 rounded p-0.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
