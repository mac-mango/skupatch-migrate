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
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  INVALID_PRICE: {
    label: "Invalid Price",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
  },
  INVALID_IMAGE_URL: {
    label: "Image URL",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
  },
  STRIPPED_SHORTCODE: {
    label: "Stripped Shortcode",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-800",
  },
  ORPHAN_VARIATION: {
    label: "Orphan Variation",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  DUPLICATE_HANDLE: {
    label: "Duplicate Handle",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-800",
  },
  MISSING_TITLE: {
    label: "Missing Title",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  GENERAL: {
    label: "Auto-Fixed",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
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
    <div className="space-y-5">
      {/* 1. Upload & Sample Loader Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900">
              Product Migration Converter
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              Upload a WooCommerce export or flat distributor{" "}
              <span className="font-mono text-xs text-slate-800">.xlsx</span> /{" "}
              <span className="font-mono text-xs text-slate-800">.csv</span>{" "}
              sheet to generate a strict Shopify parent/variant Product CSV.
            </p>
          </div>

          <button
            id="load-sample-woo-btn"
            type="button"
            onClick={handleLoadSample}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 transition-colors cursor-pointer"
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            Load Sample WooCommerce Export
          </button>
        </div>

        <div className="mt-5">
          <FileDropzone
            label="Drop WooCommerce CSV or Supplier .xlsx Export"
            hint="Accepts .csv, .xlsx, or .xls — automatically reads the first non-empty worksheet. 100% browser-local."
            accept=".csv,.xlsx,.xls"
            fileName={table?.fileName ?? null}
            rowCount={table?.rowCount}
            colCount={table?.headers.length}
            sheetName={table?.sheetName}
            isLoading={isParsing}
            error={parseError}
            onFileSelect={handleFileSelect}
            onClear={handleClear}
            compact={Boolean(table)}
          />
        </div>

        {/* Detected Mode & File Metadata Strip */}
        {table ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/75 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {effectiveWooDetected ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  WooCommerce Export Auto-Detected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                  Custom Spreadsheet Mode
                </span>
              )}

              <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-mono tabular-nums text-slate-700">
                {table.rowCount.toLocaleString()}{" "}
                {table.rowCount === 1 ? "row" : "rows"}
              </span>

              <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-mono tabular-nums text-slate-700">
                {table.headers.length}{" "}
                {table.headers.length === 1 ? "col" : "cols"}
              </span>

              {table.sheetName ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-mono text-slate-700">
                  <FileSpreadsheet className="h-3 w-3 text-slate-400" />
                  Sheet: {table.sheetName}
                </span>
              ) : null}
            </div>

            <span className="text-xs font-mono text-slate-500 truncate max-w-xs">
              {table.fileName}
            </span>
          </div>
        ) : null}
      </section>

      {/* Empty State Guide when no file is loaded */}
      {!table || !mapping || !result ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Built for zero-rejection Shopify product migrations
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Drop a spreadsheet above or load the 12-row sample WooCommerce
                export to inspect live conversion, image splitting, and warnings.
              </p>
            </div>
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Try 12-Row WooCommerce Sample
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-slate-900">
                <Layers className="h-4 w-4 text-emerald-600 shrink-0" />
                <h4 className="text-xs font-semibold uppercase tracking-wide">
                  1. Parent / Variant Rules
                </h4>
              </div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Inherits copy, tags, categories, and media from{" "}
                <span className="font-mono text-slate-800">variable</span>{" "}
                parents onto the first child variant, then clears parent-only
                columns on subsequent rows per Shopify&apos;s spec.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-slate-900">
                <Code2 className="h-4 w-4 text-indigo-600 shrink-0" />
                <h4 className="text-xs font-semibold uppercase tracking-wide">
                  2. Shortcode &amp; Price Cleanup
                </h4>
              </div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Strips{" "}
                <span className="font-mono text-slate-800">[vc_row]</span>,
                Divi, and Elementor shortcodes, maps sale vs. compare-at prices
                correctly, and auto-fixes missing SKUs with an audit log.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-slate-900">
                <Images className="h-4 w-4 text-emerald-600 shrink-0" />
                <h4 className="text-xs font-semibold uppercase tracking-wide">
                  3. Image Rows &amp; 301 Handoff
                </h4>
              </div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Splits multi-image galleries into Shopify extra image rows (or
                strips images for safe re-imports) and sends all handles to the
                301 Redirect tab in one click.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* 2. Collapsible Smart Column Mapping Drawer */}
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

          {/* 3. Conversion Options Bar */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                Conversion Options
              </h3>
              <span className="text-xs text-slate-500">
                Changes update preview &amp; CSV immediately
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
              {/* Toggle 1: Strip Image Columns */}
              <div
                className={`lg:col-span-5 flex items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  options.stripImageColumns
                    ? "border-amber-200 bg-amber-50/45"
                    : "border-slate-200 bg-slate-50/50"
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <label
                    htmlFor="toggle-strip-images"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 cursor-pointer"
                  >
                    <ImageOff className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    Strip Image Columns (Safe Re-import)
                  </label>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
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
                  className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 cursor-pointer ${
                    options.stripImageColumns
                      ? "bg-emerald-600"
                      : "bg-slate-300"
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
                    ? "border-emerald-200/80 bg-emerald-50/35"
                    : "border-slate-200 bg-slate-50/50"
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <label
                    htmlFor="toggle-clean-shortcodes"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 cursor-pointer"
                  >
                    <Code2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    Strip WooCommerce / Elementor Shortcodes
                  </label>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Removes{" "}
                    <span className="font-mono text-slate-700">[vc_row]</span>,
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
                  className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 cursor-pointer ${
                    options.cleanShortcodes ? "bg-emerald-600" : "bg-slate-300"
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
              <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 flex flex-col justify-between gap-1.5">
                <label
                  htmlFor="default-vendor-input"
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-900"
                >
                  <Building2 className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  Default Vendor
                  <span className="font-normal text-slate-400">(optional)</span>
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
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>
          </section>

          {/* 4. Summary Stats Bar */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">Products</p>
                <Package className="h-4 w-4 text-emerald-600 shrink-0" />
              </div>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {result.stats.products.toLocaleString()}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Unique Shopify handles
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">Variants</p>
                <Layers className="h-4 w-4 text-indigo-600 shrink-0" />
              </div>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {result.stats.variants.toLocaleString()}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                From {result.stats.inputRows.toLocaleString()} input rows
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">
                  Extra Image Rows
                </p>
                <Images className="h-4 w-4 text-slate-500 shrink-0" />
              </div>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {result.stats.extraImageRows.toLocaleString()}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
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
              className={`rounded-xl border px-4 py-3.5 text-left shadow-2xs transition-colors ${
                result.warnings.length > 0
                  ? isWarningsOpen
                    ? "border-amber-400 bg-amber-50/80 cursor-pointer"
                    : "border-amber-200 bg-amber-50/40 hover:bg-amber-50/80 cursor-pointer"
                  : "border-slate-200 bg-white cursor-default"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p
                  className={`text-xs font-medium ${
                    result.warnings.length > 0
                      ? "text-amber-900"
                      : "text-slate-500"
                  }`}
                >
                  Auto-Fixed Warnings
                </p>
                {result.warnings.length > 0 ? (
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                )}
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <p
                  className={`text-2xl font-bold font-mono tabular-nums ${
                    result.warnings.length > 0
                      ? "text-amber-950"
                      : "text-slate-900"
                  }`}
                >
                  {result.stats.autoFixedWarnings.toLocaleString()}
                </p>
                {result.warnings.length > 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-800">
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
                className={`mt-0.5 text-[11px] ${
                  result.warnings.length > 0
                    ? "text-amber-800/90"
                    : "text-slate-500"
                }`}
              >
                {result.warnings.length > 0
                  ? "Click to review auto-repairs"
                  : "Clean conversion, 0 repairs"}
              </p>
            </button>
          </section>

          {/* 4b. Collapsible Auto-Fixed Warnings Drawer */}
          {isWarningsOpen && result.warnings.length > 0 ? (
            <section
              aria-label="Auto-fixed migration warnings"
              className="rounded-2xl border border-amber-200 bg-amber-50/40 shadow-xs overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-amber-50/90 border-b border-amber-200/80">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-amber-700 shrink-0" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-amber-950">
                    Auto-Fixed Migration Warnings
                  </h3>
                  <span className="rounded-full bg-amber-200/70 px-2 py-0.5 text-[11px] font-semibold font-mono tabular-nums text-amber-950">
                    {result.warnings.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsWarningsOpen(false)}
                  className="text-xs font-semibold text-amber-900 hover:text-amber-950 cursor-pointer"
                >
                  Collapse
                </button>
              </div>

              <ul className="divide-y divide-amber-200/60 max-h-72 overflow-y-auto bg-white/90">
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
                        <span className="inline-flex shrink-0 items-center rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-mono tabular-nums text-slate-700">
                          Row {warning.rowIndex}
                        </span>
                        {warning.sku ? (
                          <span className="inline-flex shrink-0 items-center rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-mono text-slate-800">
                            SKU: {warning.sku}
                          </span>
                        ) : null}
                        {warning.handle ? (
                          <span className="inline-flex shrink-0 items-center rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-mono text-indigo-800">
                            /{warning.handle}
                          </span>
                        ) : null}
                        <span className="text-slate-700 leading-snug">
                          {warning.message}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {/* 4c. Shopify 15 MB CSV Import Cap Warning */}
          {exceedsShopifySizeLimit ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <span className="font-semibold">
                  Estimated CSV size (~{(estimatedCsvBytes / (1024 * 1024)).toFixed(1)} MB) exceeds Shopify&apos;s 15 MB import limit.
                </span>{" "}
                Split the downloaded CSV along product Handle boundaries into chunks under 15 MB before importing into Shopify Admin.
              </div>
            </div>
          ) : null}

          {/* 5. Primary Export Actions + Live Preview Table */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            {/* Toolbar & CTAs */}
            <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200 bg-slate-50/60">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Table2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Shopify Product CSV Preview
                  </h3>
                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-mono tabular-nums font-medium text-slate-700">
                    {result.rows.length > 0
                      ? `Showing 1–${previewEntries.length} of ${result.rows.length.toLocaleString()} rows`
                      : "Showing 0 rows"}
                  </span>
                </div>

                {/* Row Type Legend */}
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    First Variant (full product fields)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-slate-400" />
                    Additional Variant (parent cols blank)
                  </span>
                  {!options.stripImageColumns ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-indigo-500" />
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
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 transition-colors cursor-pointer"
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
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-indigo-800 hover:bg-indigo-100 hover:border-indigo-300 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Send Products to 301 Redirect Tab</span>
                  <span className="rounded-md bg-indigo-200/70 px-1.5 py-0.5 text-xs font-mono tabular-nums text-indigo-900">
                    {result.redirectSeeds.length}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              </div>
            </div>

            {/* Scrollable Preview Table */}
            {previewEntries.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                No output rows generated. Check your column mappings above to
                ensure product rows are mapped.
              </div>
            ) : (
              <div className="data-scroll max-h-[540px] overflow-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-100/95 backdrop-blur-xs shadow-[inset_0_-1px_0_0_#e2e8f0]">
                    <tr>
                      <th
                        scope="col"
                        className="sticky left-0 z-20 bg-slate-100 px-3 py-2.5 font-mono text-[11px] font-semibold text-slate-500 border-r border-slate-200/80 whitespace-nowrap"
                      >
                        #
                      </th>
                      <th
                        scope="col"
                        className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 border-r border-slate-200/80 whitespace-nowrap"
                      >
                        Row Kind
                      </th>
                      {result.headers.map((header) => (
                        <th
                          key={header}
                          scope="col"
                          className="px-3 py-2.5 text-[11px] font-semibold text-slate-700 border-r border-slate-200/60 last:border-r-0 whitespace-nowrap"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewEntries.map(({ rowNumber, kind, row }) => {
                      const rowBg =
                        kind === "extra-image"
                          ? "bg-indigo-50/35 hover:bg-indigo-50/70"
                          : kind === "additional-variant"
                          ? "bg-slate-50/55 hover:bg-slate-100/60"
                          : "bg-white hover:bg-emerald-50/30";

                      const stickyBg =
                        kind === "extra-image"
                          ? "bg-indigo-50/80"
                          : kind === "additional-variant"
                          ? "bg-slate-50"
                          : "bg-white";

                      return (
                        <tr
                          key={`preview-row-${rowNumber}`}
                          className={`transition-colors ${rowBg}`}
                        >
                          <td
                            className={`sticky left-0 z-10 px-3 py-2 font-mono tabular-nums text-[11px] text-slate-400 border-r border-slate-200/70 whitespace-nowrap ${stickyBg}`}
                          >
                            {rowNumber}
                          </td>
                          <td className="px-3 py-2 border-r border-slate-200/70 whitespace-nowrap">
                            {kind === "first-variant" ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                First Variant
                              </span>
                            ) : kind === "extra-image" ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                                Extra Image
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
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
                                className={`px-3 py-2 border-r border-slate-100 last:border-r-0 whitespace-nowrap ${
                                  isMono
                                    ? "font-mono tabular-nums text-[11px]"
                                    : "text-xs"
                                } ${
                                  isWide ? "max-w-[240px] truncate" : "max-w-[180px] truncate"
                                } ${
                                  isBlank
                                    ? "text-slate-300 select-none"
                                    : header === "Handle"
                                    ? "font-medium text-slate-900"
                                    : header === "Variant Price"
                                    ? "font-semibold text-emerald-700"
                                    : header === "Variant Compare At Price"
                                    ? "text-slate-500 line-through"
                                    : "text-slate-700"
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
        </>
      )}
    </div>
  );
}
