"use client";

import React, { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Download,
  FileSpreadsheet,
  ImageOff,
  Images,
  Layers,
  Package,
  Sparkles,
  Table2,
  Wrench,
} from "lucide-react";
import type {
  ColumnMapping,
  ConversionOptions,
  ConversionResult,
  MigrationWarning,
  ParsedTable,
  ProductRedirectSeed,
} from "@/lib/types";
import {
  downloadCsvFile,
  exportToCsvString,
  parseSpreadsheetFile,
} from "@/lib/fileParser";
import { getSampleWooTable } from "@/lib/sampleWooData";
import {
  autoDetectMapping,
  convertToShopifyProducts,
} from "@/lib/productConverter";
import { FileDropzone } from "./FileDropzone";
import { ColumnMappingDrawer } from "./ColumnMappingDrawer";

export interface ProductMigrationTabProps {
  onSendToRedirects: (
    seeds: ProductRedirectSeed[],
    sourceFileName: string
  ) => void;
}

type PreviewRowKind = "first-variant" | "additional-variant" | "extra-image";

const PREVIEW_ROW_LIMIT = 25;

const DEFAULT_OPTIONS: ConversionOptions = {
  stripImageColumns: false,
  cleanShortcodes: true,
  defaultVendor: "",
};

const MONO_COLUMNS = new Set([
  "Handle",
  "Variant SKU",
  "Variant Grams",
  "Variant Inventory Qty",
  "Variant Price",
  "Variant Compare At Price",
  "Image Position",
  "Published",
  "Status",
]);

const WIDE_TEXT_COLUMNS = new Set([
  "Body (HTML)",
  "Image Src",
  "Variant Image",
  "Title",
  "Tags",
]);

const WARNING_CODE_META: Record<
  MigrationWarning["code"],
  { label: string; badgeClass: string }
> = {
  MISSING_SKU: {
    label: "Missing SKU",
    badgeClass:
      "border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber-ink)]",
  },
  INVALID_PRICE: {
    label: "Invalid Price",
    badgeClass:
      "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--rose-ink)]",
  },
  INVALID_IMAGE_URL: {
    label: "Image URL",
    badgeClass:
      "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--rose-ink)]",
  },
  STRIPPED_SHORTCODE: {
    label: "Stripped Shortcode",
    badgeClass:
      "border-[var(--cobalt-border)] bg-[var(--cobalt-soft)] text-[var(--cobalt)]",
  },
  ORPHAN_VARIATION: {
    label: "Orphan Variation",
    badgeClass:
      "border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber-ink)]",
  },
  DUPLICATE_HANDLE: {
    label: "Duplicate Handle",
    badgeClass:
      "border-[var(--cobalt-border)] bg-[var(--cobalt-soft)] text-[var(--cobalt)]",
  },
  MISSING_TITLE: {
    label: "Missing Title",
    badgeClass:
      "border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber-ink)]",
  },
  GENERAL: {
    label: "Auto-Fixed",
    badgeClass:
      "border-[var(--border)] bg-[var(--canvas-subtle)] text-[var(--ink-secondary)]",
  },
};

function classifyPreviewRow(
  row: Record<string, string>,
  prevHandle: string | null
): PreviewRowKind {
  const hasTitle = Boolean(row["Title"]?.trim());
  const hasSku = Boolean(row["Variant SKU"]?.trim());
  const hasPrice = Boolean(row["Variant Price"]?.trim());
  const hasOption1 = Boolean(row["Option1 Value"]?.trim());
  const hasImage = Boolean(row["Image Src"]?.trim());

  if (!hasTitle && !hasSku && !hasPrice && !hasOption1 && hasImage) {
    return "extra-image";
  }
  if (hasTitle || (row["Handle"] && row["Handle"] !== prevHandle)) {
    return "first-variant";
  }
  return "additional-variant";
}

function areMappingsEqual(a: ColumnMapping, b: ColumnMapping): boolean {
  const keys = Object.keys(a) as Array<keyof ColumnMapping>;
  return keys.every((key) => (a[key] ?? "") === (b[key] ?? ""));
}

export function ProductMigrationTab({
  onSendToRedirects,
}: ProductMigrationTabProps) {
  const [table, setTable] = useState<ParsedTable | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [detectedMapping, setDetectedMapping] = useState<ColumnMapping | null>(
    null
  );
  const [isWooDetected, setIsWooDetected] = useState(false);
  const [isMappingOpen, setIsMappingOpen] = useState(false);
  const [options, setOptions] = useState<ConversionOptions>(DEFAULT_OPTIONS);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isWarningsOpen, setIsWarningsOpen] = useState(false);
  const [justDownloaded, setJustDownloaded] = useState(false);

  const loadParsedTable = useCallback((parsed: ParsedTable) => {
    const detected = autoDetectMapping(parsed.headers);
    setTable(parsed);
    setMapping(detected.mapping);
    setDetectedMapping(detected.mapping);
    setIsWooDetected(detected.isWooCommerceDetected);
    // Open mapper automatically for custom distributor spreadsheets; keep compact for WooCommerce exports
    setIsMappingOpen(!detected.isWooCommerceDetected);
    setIsWarningsOpen(false);
    setParseError(null);
    setJustDownloaded(false);
  }, []);

  const handleFileSelect = useCallback(
    async (file: File) => {
      setIsParsing(true);
      setParseError(null);
      try {
        const parsed = await parseSpreadsheetFile(file);
        if (parsed.headers.length === 0 || parsed.rows.length === 0) {
          setParseError(
            "No data rows found in this file. Verify the first sheet has headers and at least one product row."
          );
          return;
        }
        loadParsedTable(parsed);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Could not parse file. Ensure it is a valid .csv, .xlsx, or .xls spreadsheet.";
        setParseError(message);
      } finally {
        setIsParsing(false);
      }
    },
    [loadParsedTable]
  );

  const handleLoadSample = useCallback(() => {
    const sampleTable = getSampleWooTable();
    loadParsedTable(sampleTable);
  }, [loadParsedTable]);

  const handleClear = useCallback(() => {
    setTable(null);
    setMapping(null);
    setDetectedMapping(null);
    setIsWooDetected(false);
    setIsMappingOpen(false);
    setIsWarningsOpen(false);
    setParseError(null);
    setJustDownloaded(false);
  }, []);

  const handleMappingFieldChange = useCallback(
    (field: keyof ColumnMapping, sourceHeader: string) => {
      setMapping((prev) => (prev ? { ...prev, [field]: sourceHeader } : prev));
    },
    []
  );

  const handleResetAutoDetected = useCallback(() => {
    if (!table) return;
    const detected = autoDetectMapping(table.headers);
    setMapping(detected.mapping);
    setDetectedMapping(detected.mapping);
    setIsWooDetected(detected.isWooCommerceDetected);
  }, [table]);

  const hasCustomOverrides = useMemo(() => {
    if (!mapping || !detectedMapping) return false;
    return !areMappingsEqual(mapping, detectedMapping);
  }, [mapping, detectedMapping]);

  const result: ConversionResult | null = useMemo(() => {
    if (!table || !mapping) return null;
    return convertToShopifyProducts(table, mapping, options);
  }, [table, mapping, options]);

  const previewEntries = useMemo(() => {
    if (!result) return [];
    const slice = result.rows.slice(0, PREVIEW_ROW_LIMIT);
    let prevHandle: string | null = null;
    return slice.map((row, idx) => {
      const kind = classifyPreviewRow(row, prevHandle);
      prevHandle = row["Handle"] || prevHandle;
      return {
        rowNumber: idx + 1,
        kind,
        row,
      };
    });
  }, [result]);

  const estimatedCsvBytes = useMemo(() => {
    if (!result || result.rows.length === 0) return 0;
    let chars = result.headers.join(",").length + 1;
    for (const row of result.rows) {
      for (const h of result.headers) {
        chars += (row[h]?.length ?? 0) + 1;
      }
      chars += 1;
    }
    return chars;
  }, [result]);

  const exceedsShopifySizeLimit = estimatedCsvBytes > 15 * 1024 * 1024;

  const handleDownloadCsv = useCallback(() => {
    if (!result || result.rows.length === 0) return;
    const csv = exportToCsvString(result.headers, result.rows);
    downloadCsvFile("skupatch-migrated-products.csv", csv);
    setJustDownloaded(true);
    window.setTimeout(() => setJustDownloaded(false), 2400);
  }, [result]);

  const handleSendRedirects = useCallback(() => {
    if (!result || !table || result.redirectSeeds.length === 0) return;
    onSendToRedirects(result.redirectSeeds, table.fileName);
  }, [onSendToRedirects, result, table]);

  const effectiveWooDetected = result
    ? result.isWooCommerceDetected
    : isWooDetected;

  return (
    <div className="space-y-6">
      {/* Empty State: Asymmetric Split Studio Stage */}
      {!table || !mapping || !result ? (
        <>
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
            {/* Left 7 Cols: Primary File Drop Surface */}
            <div className="lg:col-span-7 studio-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
              <FileDropzone
                label="Drop WooCommerce CSV or Supplier .xlsx Export"
                hint="Reads the first non-empty worksheet automatically. Handles simple, variable, and variation hierarchies plus arbitrary supplier spreadsheets."
                accept=".csv,.xlsx,.xls"
                fileName={null}
                isLoading={isParsing}
                error={parseError}
                onFileSelect={handleFileSelect}
                onClear={handleClear}
              />

              <div className="mt-4 pt-3.5 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                <span>
                  Supports up to{" "}
                  <strong className="font-data text-[var(--ink)]">2,048</strong>{" "}
                  variants &amp;{" "}
                  <strong className="font-data text-[var(--ink)]">250</strong>{" "}
                  media rows per product
                </span>
                <span className="font-data text-[11px] text-[var(--forest)] font-medium">
                  Shopify 2026 CSV Spec
                </span>
              </div>
            </div>

            {/* Right 5 Cols: Obsidian Transformation Preview + 1-Click Sample Launcher */}
            <div className="lg:col-span-5 studio-dark-panel rounded-2xl p-5 sm:p-6 text-[#ecf2ee] flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-data text-[11px] font-semibold uppercase tracking-wider text-[#7ee0a8]">
                    Live Engine Preview
                  </span>
                  <span className="font-data text-[10px] text-[#c4d3ca] rounded border border-white/10 bg-white/5 px-2 py-0.5">
                    12-row dataset
                  </span>
                </div>

                <h2 className="mt-2 font-display text-lg sm:text-xl font-bold tracking-[-0.02em] text-white">
                  Inspect a real WooCommerce → Shopify conversion in one click.
                </h2>

                {/* Miniature schema transformation readout */}
                <div className="mt-4 rounded-xl border border-white/10 bg-black/30 p-3.5 font-data text-[11px] space-y-2">
                  <div className="flex items-center justify-between text-[#c4d3ca]">
                    <span>variable + 4 variations</span>
                    <span className="text-[#7ee0a8]">→ 1 Handle · 4 Variants</span>
                  </div>
                  <div className="flex items-center justify-between text-[#c4d3ca]">
                    <span>[vc_row] / Elementor</span>
                    <span className="text-[#7ee0a8]">→ Clean Body (HTML)</span>
                  </div>
                  <div className="flex items-center justify-between text-[#c4d3ca]">
                    <span>Sale $119 / Reg $148</span>
                    <span className="text-[#7ee0a8]">→ Price + Compare At</span>
                  </div>
                  <div className="flex items-center justify-between text-[#c4d3ca]">
                    <span>Comma image galleries</span>
                    <span className="text-[#7ee0a8]">→ Extra Image Rows</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  id="load-sample-woo-btn"
                  type="button"
                  onClick={handleLoadSample}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#18804f] hover:bg-[#1e965d] border border-[#34d399]/35 px-4 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(24,128,79,0.75)] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111916]"
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>Load Sample WooCommerce Export</span>
                </button>
                <p className="text-[11px] text-[#c4d3ca] text-center">
                  Includes live hosted sample JPEGs ready for Shopify dev-store import tests.
                </p>
              </div>
            </div>
          </section>

          {/* Clean Editorial 3-Column Spec Strip directly on Canvas (No over-nested cards) */}
          <section
            aria-label="Conversion rules summary"
            className="grid grid-cols-1 gap-6 md:grid-cols-3 pt-4 border-t border-[var(--border)]"
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-data text-xs font-bold text-[var(--forest)]">
                  01
                </span>
                <h3 className="font-display text-sm font-bold tracking-[-0.01em] text-[var(--ink)]">
                  Strict Parent / Variant Inheritance
                </h3>
              </div>
              <p className="text-xs sm:text-[13px] text-[var(--ink-secondary)] leading-relaxed">
                Inherits copy, tags, categories, and media from{" "}
                <code className="font-data text-[11px] bg-white border border-[var(--border)] rounded px-1 py-0.5 text-[var(--ink)]">
                  variable
                </code>{" "}
                parents onto the first child variant, then clears parent-only
                columns on subsequent rows per Shopify&apos;s spec.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-data text-xs font-bold text-[var(--cobalt)]">
                  02
                </span>
                <h3 className="font-display text-sm font-bold tracking-[-0.01em] text-[var(--ink)]">
                  Shortcode, Pricing &amp; URL Repair
                </h3>
              </div>
              <p className="text-xs sm:text-[13px] text-[var(--ink-secondary)] leading-relaxed">
                Strips{" "}
                <code className="font-data text-[11px] bg-white border border-[var(--border)] rounded px-1 py-0.5 text-[var(--ink)]">
                  [vc_row]
                </code>
                , Divi, and Elementor builders, enforces sale vs. compare-at
                pricing, upgrades{" "}
                <code className="font-data text-[11px] bg-white border border-[var(--border)] rounded px-1 py-0.5 text-[var(--ink)]">
                  {"//"}
                </code>{" "}
                image URLs, and auto-logs every fix.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-data text-xs font-bold text-[var(--forest)]">
                  03
                </span>
                <h3 className="font-display text-sm font-bold tracking-[-0.01em] text-[var(--ink)]">
                  Gallery Rows &amp; 1-Click 301 Handoff
                </h3>
              </div>
              <p className="text-xs sm:text-[13px] text-[var(--ink-secondary)] leading-relaxed">
                Splits multi-image galleries into Shopify extra image rows (or
                strips images for safe re-imports) and sends every generated
                handle straight into the 301 Redirect tab.
              </p>
            </div>
          </section>
        </>
      ) : (
        <div className="space-y-5 animate-panel-reveal">
          {/* 1. Compact Loaded File Bar */}
          <section className="studio-card rounded-2xl p-4 sm:p-5 space-y-3.5">
            <FileDropzone
              label="Loaded Catalog Source"
              hint="Drag another .csv, .xlsx, or .xls file here anytime to replace."
              accept=".csv,.xlsx,.xls"
              fileName={table.fileName}
              rowCount={table.rowCount}
              colCount={table.headers.length}
              sheetName={table.sheetName}
              isLoading={isParsing}
              error={parseError}
              onFileSelect={handleFileSelect}
              onClear={handleClear}
              compact
            />

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {effectiveWooDetected ? (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--forest-border)] bg-[var(--forest-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--forest)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--forest)]" />
                    WooCommerce Export Auto-Detected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--cobalt-border)] bg-[var(--cobalt-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--cobalt)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--cobalt)]" />
                    Custom Spreadsheet Mode
                  </span>
                )}

                <span className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface-tint)] px-2 py-1 text-xs font-data text-[var(--ink-secondary)]">
                  {table.rowCount.toLocaleString()}{" "}
                  {table.rowCount === 1 ? "row" : "rows"}
                </span>

                <span className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface-tint)] px-2 py-1 text-xs font-data text-[var(--ink-secondary)]">
                  {table.headers.length}{" "}
                  {table.headers.length === 1 ? "col" : "cols"}
                </span>

                {table.sheetName ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-tint)] px-2 py-1 text-xs font-data text-[var(--ink-secondary)]">
                    <FileSpreadsheet className="h-3 w-3 text-[var(--ink-muted)]" />
                    Sheet: {table.sheetName}
                  </span>
                ) : null}
              </div>

              <button
                id="load-sample-woo-btn"
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:border-[var(--obsidian)] hover:text-[var(--ink)] transition-colors cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--forest)]" />
                Load Sample WooCommerce Export
              </button>
            </div>
          </section>

          {/* 2. Summary KPI Strip */}
          <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <div className="studio-card-interactive rounded-2xl px-4 py-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-data text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Products
                </p>
                <Package className="h-4 w-4 text-[var(--forest)] shrink-0" />
              </div>
              <p className="mt-2 font-display text-[28px] leading-none font-bold tracking-[-0.03em] tabular-nums text-[var(--ink)]">
                {result.stats.products.toLocaleString()}
              </p>
              <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
                Unique Shopify handles
              </p>
            </div>

            <div className="studio-card-interactive rounded-2xl px-4 py-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-data text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Variants
                </p>
                <Layers className="h-4 w-4 text-[var(--cobalt)] shrink-0" />
              </div>
              <p className="mt-2 font-display text-[28px] leading-none font-bold tracking-[-0.03em] tabular-nums text-[var(--ink)]">
                {result.stats.variants.toLocaleString()}
              </p>
              <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
                From {result.stats.inputRows.toLocaleString()} input rows
              </p>
            </div>

            <div className="studio-card-interactive rounded-2xl px-4 py-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-data text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Extra Image Rows
                </p>
                <Images className="h-4 w-4 text-[var(--ink-secondary)] shrink-0" />
              </div>
              <p className="mt-2 font-display text-[28px] leading-none font-bold tracking-[-0.03em] tabular-nums text-[var(--ink)]">
                {result.stats.extraImageRows.toLocaleString()}
              </p>
              <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
                {options.stripImageColumns
                  ? "Omitted (safe re-import on)"
                  : "Overflow gallery images"}
              </p>
            </div>

            <button
              id="warnings-stat-toggle"
              type="button"
              onClick={() => {
                if (result.warnings.length > 0) {
                  setIsWarningsOpen((prev) => !prev);
                }
              }}
              disabled={result.warnings.length === 0}
              aria-expanded={isWarningsOpen}
              className={`rounded-2xl border px-4 py-4 text-left transition-all ${
                result.warnings.length > 0
                  ? isWarningsOpen
                    ? "border-[#d6953a] bg-[var(--amber-soft)] shadow-[0_8px_20px_-14px_rgba(138,67,5,0.35)] cursor-pointer"
                    : "border-[var(--amber-border)] bg-[var(--amber-soft)]/70 hover:bg-[var(--amber-soft)] hover:-translate-y-0.5 cursor-pointer"
                  : "studio-card cursor-default"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p
                  className={`font-data text-[11px] font-semibold uppercase tracking-wider ${
                    result.warnings.length > 0
                      ? "text-[var(--amber-ink)]"
                      : "text-[var(--ink-muted)]"
                  }`}
                >
                  Auto-Fixed Warnings
                </p>
                {result.warnings.length > 0 ? (
                  <AlertTriangle className="h-4 w-4 text-[#c26d08] shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-[var(--forest)] shrink-0" />
                )}
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p
                  className={`font-display text-[28px] leading-none font-bold tracking-[-0.03em] tabular-nums ${
                    result.warnings.length > 0
                      ? "text-[#5c2c02]"
                      : "text-[var(--ink)]"
                  }`}
                >
                  {result.stats.autoFixedWarnings.toLocaleString()}
                </p>
                {result.warnings.length > 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--amber-ink)]">
                    {isWarningsOpen ? "Hide" : "Inspect"}
                    {isWarningsOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </span>
                ) : null}
              </div>
              <p
                className={`mt-1.5 text-[11px] ${
                  result.warnings.length > 0
                    ? "text-[var(--amber-ink)]/90"
                    : "text-[var(--ink-muted)]"
                }`}
              >
                {result.warnings.length > 0
                  ? "Click to review auto-repairs"
                  : "Clean conversion, 0 repairs"}
              </p>
            </button>
          </section>

          {/* 2b. Collapsible Auto-Fixed Warnings Drawer */}
          {isWarningsOpen && result.warnings.length > 0 ? (
            <section
              aria-label="Auto-fixed migration warnings"
              className="rounded-2xl border border-[var(--amber-border)] bg-white shadow-[0_8px_24px_-16px_rgba(138,67,5,0.22)] overflow-hidden animate-panel-reveal"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-[var(--amber-soft)] border-b border-[var(--amber-border)]">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-[var(--amber-ink)] shrink-0" />
                  <h3 className="font-data text-[11px] font-semibold uppercase tracking-wider text-[#5c2c02]">
                    Auto-Fixed Migration Warnings
                  </h3>
                  <span className="rounded-md bg-white/80 border border-[var(--amber-border)] px-2 py-0.5 text-[11px] font-semibold font-data text-[var(--amber-ink)]">
                    {result.warnings.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsWarningsOpen(false)}
                  className="text-xs font-semibold text-[var(--amber-ink)] hover:text-[#5c2c02] cursor-pointer"
                >
                  Collapse
                </button>
              </div>

              <ul className="divide-y divide-[var(--border)] max-h-72 overflow-y-auto bg-white">
                {result.warnings.map((warning) => {
                  const meta =
                    WARNING_CODE_META[warning.code] ??
                    WARNING_CODE_META.GENERAL;
                  return (
                    <li
                      key={warning.id}
                      className="flex flex-col gap-1.5 px-5 py-3 sm:flex-row sm:items-center sm:justify-between text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span
                          className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <span className="inline-flex shrink-0 items-center rounded bg-[var(--canvas-subtle)] px-1.5 py-0.5 text-[11px] font-data text-[var(--ink-secondary)]">
                          Row {warning.rowIndex}
                        </span>
                        {warning.sku ? (
                          <span className="inline-flex shrink-0 items-center rounded bg-[var(--canvas-subtle)] px-1.5 py-0.5 text-[11px] font-data text-[var(--ink)]">
                            SKU: {warning.sku}
                          </span>
                        ) : null}
                        {warning.handle ? (
                          <span className="inline-flex shrink-0 items-center rounded bg-[var(--cobalt-soft)] px-1.5 py-0.5 text-[11px] font-data text-[var(--cobalt)]">
                            /{warning.handle}
                          </span>
                        ) : null}
                        <span className="text-[var(--ink-secondary)] leading-snug">
                          {warning.message}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {/* 3. Collapsible Smart Column Mapping Drawer */}
          <ColumnMappingDrawer
            headers={table.headers}
            mapping={mapping}
            isWooCommerceDetected={effectiveWooDetected}
            isOpen={isMappingOpen}
            stripImageColumns={options.stripImageColumns}
            hasCustomOverrides={hasCustomOverrides}
            onToggleOpen={() => setIsMappingOpen((prev) => !prev)}
            onChangeField={handleMappingFieldChange}
            onResetAutoDetected={handleResetAutoDetected}
          />

          {/* 4. Conversion Options Bar */}
          <section className="studio-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h3 className="font-data text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                Conversion Options
              </h3>
              <span className="text-xs text-[var(--ink-muted)]">
                Updates preview &amp; export instantly
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
              {/* Toggle 1: Strip Image Columns */}
              <div
                className={`lg:col-span-5 flex items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  options.stripImageColumns
                    ? "border-[var(--amber-border)] bg-[var(--amber-soft)]/55"
                    : "border-[var(--border)] bg-[var(--surface-tint)]"
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <label
                    htmlFor="toggle-strip-images"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)] cursor-pointer"
                  >
                    <ImageOff className="h-3.5 w-3.5 text-[#c26d08] shrink-0" />
                    Strip Image Columns (Safe Re-import)
                  </label>
                  <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                    Omits image columns and extra image rows so re-imports never
                    overwrite existing Shopify product images.
                  </p>
                </div>
                <button
                  id="toggle-strip-images"
                  type="button"
                  role="switch"
                  aria-checked={options.stripImageColumns}
                  onClick={() =>
                    setOptions((prev) => ({
                      ...prev,
                      stripImageColumns: !prev.stripImageColumns,
                    }))
                  }
                  className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--forest)] focus-visible:ring-offset-2 cursor-pointer ${
                    options.stripImageColumns
                      ? "bg-[var(--forest)]"
                      : "bg-[#ccc8ba]"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                      options.stripImageColumns
                        ? "translate-x-4.5"
                        : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>

              {/* Toggle 2: Strip Shortcodes */}
              <div
                className={`lg:col-span-4 flex items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  options.cleanShortcodes
                    ? "border-[var(--forest-border)] bg-[var(--forest-soft)]/45"
                    : "border-[var(--border)] bg-[var(--surface-tint)]"
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <label
                    htmlFor="toggle-clean-shortcodes"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)] cursor-pointer"
                  >
                    <Code2 className="h-3.5 w-3.5 text-[var(--forest)] shrink-0" />
                    Strip WooCommerce / Elementor Shortcodes
                  </label>
                  <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                    Removes{" "}
                    <span className="font-data text-[var(--ink)]">[vc_row]</span>,
                    Elementor &amp; Divi tags while keeping clean HTML.
                  </p>
                </div>
                <button
                  id="toggle-clean-shortcodes"
                  type="button"
                  role="switch"
                  aria-checked={options.cleanShortcodes}
                  onClick={() =>
                    setOptions((prev) => ({
                      ...prev,
                      cleanShortcodes: !prev.cleanShortcodes,
                    }))
                  }
                  className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--forest)] focus-visible:ring-offset-2 cursor-pointer ${
                    options.cleanShortcodes ? "bg-[var(--forest)]" : "bg-[#ccc8ba]"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                      options.cleanShortcodes
                        ? "translate-x-4.5"
                        : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>

              {/* Input 3: Default Vendor */}
              <div className="lg:col-span-3 rounded-xl border border-[var(--border)] bg-[var(--surface-tint)] p-3.5 flex flex-col justify-between gap-1.5">
                <label
                  htmlFor="default-vendor-input"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]"
                >
                  <Building2 className="h-3.5 w-3.5 text-[var(--cobalt)] shrink-0" />
                  Default Vendor
                  <span className="font-normal text-[var(--ink-muted)]">
                    (optional)
                  </span>
                </label>
                <input
                  id="default-vendor-input"
                  type="text"
                  value={options.defaultVendor}
                  onChange={(e) =>
                    setOptions((prev) => ({
                      ...prev,
                      defaultVendor: e.target.value,
                    }))
                  }
                  placeholder="Fallback if no Vendor col"
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--forest)] focus:outline-none focus:ring-2 focus:ring-[var(--forest)]/15"
                />
              </div>
            </div>
          </section>

          {/* 4c. Shopify 15 MB CSV Import Cap Warning */}
          {exceedsShopifySizeLimit ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--amber-border)] bg-[var(--amber-soft)] px-4 py-3 text-xs text-[#5c2c02]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#c26d08] mt-0.5" />
              <div>
                <span className="font-semibold">
                  Estimated CSV size (~
                  {(estimatedCsvBytes / (1024 * 1024)).toFixed(1)} MB) exceeds
                  Shopify&apos;s 15 MB import limit.
                </span>{" "}
                Split the downloaded CSV along product Handle boundaries into
                chunks under 15 MB before importing into Shopify Admin.
              </div>
            </div>
          ) : null}

          {/* 5. Primary Export Actions + Live Preview Table */}
          <section className="studio-card rounded-2xl overflow-hidden">
            {/* Toolbar & CTAs */}
            <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between border-b border-[var(--border)] bg-[var(--surface-tint)]">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Table2 className="h-4 w-4 text-[var(--forest)] shrink-0" />
                  <h3 className="font-display text-base font-bold tracking-[-0.015em] text-[var(--ink)]">
                    Shopify Product CSV Preview
                  </h3>
                  <span className="inline-flex items-center rounded-md border border-[var(--border)] bg-white px-2 py-0.5 text-[11px] font-data font-medium text-[var(--ink-secondary)]">
                    {result.rows.length > 0
                      ? `Showing 1–${previewEntries.length} of ${result.rows.length.toLocaleString()} rows`
                      : "Showing 0 rows"}
                  </span>
                </div>

                {/* Row Type Legend */}
                <div className="flex flex-wrap items-center gap-3.5 text-[11px] text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--forest)]" />
                    First Variant (full product fields)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#9ca7a1]" />
                    Additional Variant (parent cols blank)
                  </span>
                  {!options.stripImageColumns ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--cobalt)]" />
                      Extra Image Row (Handle + Image only)
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  id="download-shopify-csv-btn"
                  type="button"
                  disabled={result.rows.length === 0}
                  onClick={handleDownloadCsv}
                  className="btn-forest inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--forest)] focus-visible:ring-offset-2 cursor-pointer"
                >
                  {justDownloaded ? (
                    <>
                      <Check className="h-4 w-4 shrink-0" />
                      Downloaded CSV
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4 shrink-0" />
                      Download Shopify Product CSV
                    </>
                  )}
                </button>

                <button
                  id="send-to-redirects-btn"
                  type="button"
                  disabled={result.redirectSeeds.length === 0}
                  onClick={handleSendRedirects}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--obsidian)]/20 bg-[var(--obsidian)] px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#1e2c26] disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--obsidian)] focus-visible:ring-offset-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Send Products to 301 Redirect Tab</span>
                  <span className="rounded bg-white/15 px-1.5 py-0.5 text-xs font-data text-[#7ee0a8]">
                    {result.redirectSeeds.length}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              </div>
            </div>

            {/* Scrollable Preview Table */}
            {previewEntries.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-[var(--ink-muted)]">
                No output rows generated. Check your column mappings above to
                ensure product rows are mapped.
              </div>
            ) : (
              <div className="data-scroll max-h-[540px] overflow-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-[#f2f1eb]/95 backdrop-blur-xs shadow-[inset_0_-1px_0_0_var(--border)]">
                    <tr>
                      <th
                        scope="col"
                        className="sticky left-0 z-20 bg-[#f2f1eb] px-3 py-2.5 font-data text-[11px] font-semibold text-[var(--ink-muted)] border-r border-[var(--border)] whitespace-nowrap"
                      >
                        #
                      </th>
                      <th
                        scope="col"
                        className="px-3 py-2.5 font-data text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)] border-r border-[var(--border)] whitespace-nowrap"
                      >
                        Row Kind
                      </th>
                      {result.headers.map((header) => (
                        <th
                          key={header}
                          scope="col"
                          className="px-3 py-2.5 text-[11px] font-semibold text-[var(--ink)] border-r border-[var(--border)]/70 last:border-r-0 whitespace-nowrap"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efede6]">
                    {previewEntries.map(({ rowNumber, kind, row }) => {
                      const rowBg =
                        kind === "extra-image"
                          ? "bg-[var(--cobalt-soft)]/35 hover:bg-[var(--cobalt-soft)]/65"
                          : kind === "additional-variant"
                          ? "bg-[var(--surface-tint)] hover:bg-[#f2f1eb]"
                          : "bg-white hover:bg-[var(--forest-soft)]/35";

                      const stickyBg =
                        kind === "extra-image"
                          ? "bg-[#eff5f9]"
                          : kind === "additional-variant"
                          ? "bg-[var(--surface-tint)]"
                          : "bg-white";

                      return (
                        <tr
                          key={`preview-row-${rowNumber}`}
                          className={`transition-colors ${rowBg}`}
                        >
                          <td
                            className={`sticky left-0 z-10 px-3 py-2.5 font-data text-[11px] text-[var(--ink-muted)] border-r border-[var(--border)]/80 whitespace-nowrap ${stickyBg}`}
                          >
                            {rowNumber}
                          </td>
                          <td className="px-3 py-2.5 border-r border-[var(--border)]/80 whitespace-nowrap">
                            {kind === "first-variant" ? (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--forest-border)] bg-[var(--forest-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--forest)]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[var(--forest)]" />
                                First Variant
                              </span>
                            ) : kind === "extra-image" ? (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--cobalt-border)] bg-[var(--cobalt-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--cobalt)]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[var(--cobalt)]" />
                                Extra Image
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--canvas-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#8f9b95]" />
                                Variant
                              </span>
                            )}
                          </td>
                          {result.headers.map((header) => {
                            const val = row[header] ?? "";
                            const isBlank = val.trim() === "";
                            const isMono = MONO_COLUMNS.has(header);
                            const isWide = WIDE_TEXT_COLUMNS.has(header);

                            return (
                              <td
                                key={`${rowNumber}-${header}`}
                                title={!isBlank ? val : undefined}
                                className={`px-3 py-2.5 border-r border-[#efede6] last:border-r-0 whitespace-nowrap ${
                                  isMono ? "font-data text-[11px]" : "text-xs"
                                } ${
                                  isWide
                                    ? "max-w-[240px] truncate"
                                    : "max-w-[180px] truncate"
                                } ${
                                  isBlank
                                    ? "text-[#cbc7b9] select-none"
                                    : header === "Handle"
                                    ? "font-medium text-[var(--ink)]"
                                    : header === "Variant Price"
                                    ? "font-semibold text-[var(--forest)]"
                                    : header === "Variant Compare At Price"
                                    ? "text-[var(--ink-muted)] line-through"
                                    : "text-[var(--ink-secondary)]"
                                }`}
                              >
                                {isBlank ? "—" : val}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
