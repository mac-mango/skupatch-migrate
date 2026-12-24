"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Filter,
  GitFork,
  Layers,
  Link2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  ProductRedirectSeed,
  RedirectInputRow,
  RedirectOutputRow,
  RedirectResult,
  RedirectWarning,
} from "@/lib/types";
import { downloadCsvFile, parseSpreadsheetFile } from "@/lib/fileParser";
import {
  OLD_URL_PREFIX_PRESETS,
  buildRedirectsFromProducts,
  exportRedirectsCsv,
  extractRedirectsFromTable,
  parseBulkRedirectPaste,
  processRedirects,
} from "@/lib/redirectEngine";
import { FileDropzone } from "./FileDropzone";

export interface RedirectGeneratorTabProps {
  importedSeeds: ProductRedirectSeed[];
  importedSourceName: string | null;
  importRevision: number;
}

type InputMode = "products" | "upload" | "paste";

interface UploadedRedirectMeta {
  fileName: string;
  rowCount: number;
  colCount: number;
  sheetName?: string;
  headers: string[];
}

const CUSTOM_PREFIX_VALUE = "__custom__";
const MAX_INITIAL_PREVIEW_ROWS = 500;

const SAMPLE_BULK_PASTE = [
  "old_url, new_url",
  "https://oldstore.com/product/merino-crewneck-sweater/, https://newstore.myshopify.com/products/merino-crewneck-sweater",
  "http://www.oldstore.com/product/ceramic-pour-over-dripper/, /products/ceramic-pour-over-dripper",
  "oldstore.com/shop/waxed-canvas-tote/, products/waxed-canvas-tote",
  "product/brass-desk-lamp, /products/brass-desk-lamp",
  "https://oldstore.com/product/merino-crewneck-sweater, /products/duplicate-should-be-removed",
  "https://oldstore.com/products/linen-kitchen-apron/, /products/linen-kitchen-apron",
  "/admin/products, /products/all-catalog",
  "https://oldstore.com/cart, /collections/bundles",
  "/checkout/discounts, /collections/sale",
  "/orders/track, /pages/order-lookup",
  "https://oldstore.com/p/handmade-olive-soap/, /products/handmade-olive-soap",
].join("\n");

const CLEANUP_RULES = [
  {
    id: "strip-domain",
    label: "Strip protocol & domain",
    example: "https://old.com/x → /x",
  },
  {
    id: "leading-slash",
    label: "Enforce leading /",
    example: "product/mug/ → /product/mug",
  },
  {
    id: "dedupe",
    label: "Deduplicate Redirect from",
    example: "Keeps first occurrence",
  },
  {
    id: "self-redirect",
    label: "Drop loops & flatten chains",
    example: "Loops dropped, A→B→C flattened",
  },
  {
    id: "reserved",
    label: "Flag Shopify reserved paths",
    example: "/admin, /cart, /checkout, /orders, /products",
  },
] as const;

function formatPrefixPreview(rawPrefix: string): string {
  const trimmed = rawPrefix.trim() || "/product/";
  const withLeading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const collapsed = withLeading.replace(/\/{2,}/g, "/");
  return collapsed.endsWith("/") ? collapsed : `${collapsed}/`;
}

function getWarningBadgeMeta(code: RedirectWarning["code"]): {
  label: string;
  badgeClass: string;
  rowTintClass: string;
} {
  switch (code) {
    case "RESERVED_PATH":
      return {
        label: "Reserved Path",
        badgeClass:
          "bg-[var(--amber-soft)] text-[var(--amber-ink)] border border-[var(--amber-border)]",
        rowTintClass: "bg-[var(--amber-soft)]/45",
      };
    case "SELF_REDIRECT_DROPPED":
      return {
        label: "Self-Redirect Dropped",
        badgeClass:
          "bg-[var(--rose-soft)] text-[var(--rose-ink)] border border-[var(--rose-border)]",
        rowTintClass: "bg-[var(--rose-soft)]/40",
      };
    case "REDIRECT_LOOP":
      return {
        label: "Redirect Loop Dropped",
        badgeClass:
          "bg-[var(--rose-soft)] text-[var(--rose-ink)] border border-[var(--rose-border)]",
        rowTintClass: "bg-[var(--rose-soft)]/40",
      };
    case "REDIRECT_CHAIN":
      return {
        label: "Chain Flattened",
        badgeClass:
          "bg-[var(--cobalt-soft)] text-[var(--cobalt)] border border-[var(--cobalt-border)]",
        rowTintClass: "bg-[var(--cobalt-soft)]/35",
      };
    case "INVALID_ROW":
      return {
        label: "Invalid Row",
        badgeClass:
          "bg-[var(--rose-soft)] text-[var(--rose-ink)] border border-[var(--rose-border)]",
        rowTintClass: "bg-[var(--rose-soft)]/40",
      };
    case "DUPLICATE_REMOVED":
      return {
        label: "Duplicate Removed",
        badgeClass:
          "bg-[var(--cobalt-soft)] text-[var(--cobalt)] border border-[var(--cobalt-border)]",
        rowTintClass: "bg-[var(--cobalt-soft)]/35",
      };
  }
}

export function RedirectGeneratorTab({
  importedSeeds,
  importedSourceName,
  importRevision,
}: RedirectGeneratorTabProps) {
  // Derived mode selection: automatically switches to "products" whenever importRevision
  // increments with non-empty importedSeeds, while respecting manual tab switches on the same revision.
  const [manualSelection, setManualSelection] = useState<{
    mode: InputMode;
    revision: number;
  } | null>(null);

  // Path A: From Tab 1 Products
  const defaultPreset = OLD_URL_PREFIX_PRESETS[0] ?? "/product/";
  const [prefixSelection, setPrefixSelection] = useState<string>(defaultPreset);
  const [customPrefix, setCustomPrefix] = useState<string>("/catalog/item/");

  // Path B: Upload 2-Column .csv / .xlsx
  const [uploadedRows, setUploadedRows] = useState<RedirectInputRow[]>([]);
  const [uploadedMeta, setUploadedMeta] = useState<UploadedRedirectMeta | null>(
    null
  );
  const [isParsingUpload, setIsParsingUpload] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Path C: Bulk Paste Box
  const [pasteText, setPasteText] = useState<string>("");

  // Preview table & warnings UI controls
  const [warningsExpanded, setWarningsExpanded] = useState(true);
  const [excludeReservedOnExport, setExcludeReservedOnExport] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyWarningsFilter, setOnlyWarningsFilter] = useState(false);
  const [showAllRows, setShowAllRows] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const downloadTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (downloadTimerRef.current !== null) {
        window.clearTimeout(downloadTimerRef.current);
      }
    };
  }, []);

  const activeMode: InputMode =
    manualSelection && manualSelection.revision === importRevision
      ? manualSelection.mode
      : importedSeeds.length > 0
      ? "products"
      : manualSelection?.mode ?? "products";

  const activePrefix =
    prefixSelection === CUSTOM_PREFIX_VALUE ? customPrefix : prefixSelection;
  const normalizedPrefixPreview = useMemo(
    () => formatPrefixPreview(activePrefix),
    [activePrefix]
  );

  const handleSelectMode = useCallback(
    (mode: InputMode) => {
      setManualSelection({ mode, revision: importRevision });
      setShowAllRows(false);
    },
    [importRevision]
  );

  const handleUploadFile = useCallback(async (file: File) => {
    setIsParsingUpload(true);
    setUploadError(null);
    try {
      const table = await parseSpreadsheetFile(file);
      if (table.headers.length < 2 || table.rows.length === 0) {
        setUploadError(
          "No valid 2-column redirect rows found. Ensure the sheet has old_url and new_url columns with at least one row."
        );
        setUploadedRows([]);
        setUploadedMeta(null);
        return;
      }
      const extracted = extractRedirectsFromTable(table);
      setUploadedRows(extracted);
      setUploadedMeta({
        fileName: table.fileName,
        rowCount: table.rowCount,
        colCount: table.headers.length,
        sheetName: table.sheetName,
        headers: table.headers,
      });
      setShowAllRows(false);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not parse the uploaded spreadsheet. Please check that it is a valid .csv or .xlsx file.";
      setUploadError(message);
      setUploadedRows([]);
      setUploadedMeta(null);
    } finally {
      setIsParsingUpload(false);
    }
  }, []);

  const handleClearUpload = useCallback(() => {
    setUploadedRows([]);
    setUploadedMeta(null);
    setUploadError(null);
    setShowAllRows(false);
  }, []);

  const handleLoadSamplePaste = useCallback(() => {
    setPasteText(SAMPLE_BULK_PASTE);
    setManualSelection({ mode: "paste", revision: importRevision });
    setWarningsExpanded(true);
    setShowAllRows(false);
  }, [importRevision]);

  const handleClearPaste = useCallback(() => {
    setPasteText("");
    setShowAllRows(false);
  }, []);

  // Build active RedirectInputRow[] from the selected source path
  const productInputs = useMemo<RedirectInputRow[]>(() => {
    if (importedSeeds.length === 0) return [];
    return buildRedirectsFromProducts(importedSeeds, activePrefix);
  }, [importedSeeds, activePrefix]);

  const pasteInputs = useMemo<RedirectInputRow[]>(() => {
    if (!pasteText.trim()) return [];
    return parseBulkRedirectPaste(pasteText);
  }, [pasteText]);

  const activeInputs = useMemo<RedirectInputRow[]>(() => {
    switch (activeMode) {
      case "products":
        return productInputs;
      case "upload":
        return uploadedRows;
      case "paste":
        return pasteInputs;
    }
  }, [activeMode, productInputs, uploadedRows, pasteInputs]);

  // Live validation & cleanup via redirectEngine
  const result = useMemo<RedirectResult>(
    () => processRedirects(activeInputs),
    [activeInputs]
  );

  const reservedRowCount = useMemo(
    () => result.rows.filter((row) => row.hasReservedWarning).length,
    [result.rows]
  );

  const rowsToExport = useMemo<RedirectOutputRow[]>(() => {
    if (!excludeReservedOnExport) return result.rows;
    return result.rows.filter((row) => !row.hasReservedWarning);
  }, [result.rows, excludeReservedOnExport]);

  const filteredPreviewRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return result.rows
      .map((row, idx) => ({ row, rowNumber: idx + 1 }))
      .filter(({ row }) => {
        if (onlyWarningsFilter && !row.hasReservedWarning) {
          return false;
        }
        if (
          query &&
          !row.from.toLowerCase().includes(query) &&
          !row.to.toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      });
  }, [result.rows, searchQuery, onlyWarningsFilter]);

  const visiblePreviewRows = useMemo(() => {
    if (showAllRows || filteredPreviewRows.length <= MAX_INITIAL_PREVIEW_ROWS) {
      return filteredPreviewRows;
    }
    return filteredPreviewRows.slice(0, MAX_INITIAL_PREVIEW_ROWS);
  }, [filteredPreviewRows, showAllRows]);

  const handleDownloadCsv = useCallback(() => {
    if (rowsToExport.length === 0) return;
    const csv = exportRedirectsCsv(rowsToExport);
    downloadCsvFile("skupatch-redirects.csv", csv);

    setDownloadNotice(
      `Downloaded skupatch-redirects.csv (${rowsToExport.length.toLocaleString()} ${
        rowsToExport.length === 1 ? "redirect" : "redirects"
      })`
    );
    if (downloadTimerRef.current !== null) {
      window.clearTimeout(downloadTimerRef.current);
    }
    downloadTimerRef.current = window.setTimeout(() => {
      setDownloadNotice(null);
      downloadTimerRef.current = null;
    }, 3500);
  }, [rowsToExport]);

  const pasteLineCount = useMemo(() => {
    if (!pasteText.trim()) return 0;
    return pasteText.split(/\r?\n/).filter((line) => line.trim().length > 0)
      .length;
  }, [pasteText]);

  const hasAnyInput = activeInputs.length > 0 || result.warnings.length > 0;

  return (
    <div className="w-full min-w-0 space-y-5">
      {/* 1. Source Selector & Input Workbench */}
      <section className="studio-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className="font-data text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Redirect Source
            </span>
            <span className="rounded-md bg-[var(--surface-tint)] border border-[var(--border)] px-2 py-0.5 font-data text-[11px] font-medium text-[var(--ink-secondary)]">
              Redirect from,Redirect to
            </span>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              id="redirects-load-sample-btn"
              type="button"
              onClick={handleLoadSamplePaste}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--ink)] hover:border-[var(--obsidian)] hover:bg-[var(--obsidian)] hover:text-white transition-all cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--forest)]" />
              Load Sample Redirects
            </button>

            <button
              id="redirects-download-top-btn"
              type="button"
              onClick={handleDownloadCsv}
              disabled={rowsToExport.length === 0}
              className="btn-forest inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>Download Shopify Redirects CSV</span>
            </button>
          </div>
        </div>

        {/* Download Confirmation Banner */}
        {downloadNotice ? (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--forest-border)] bg-[var(--forest-soft)] px-3.5 py-2 text-xs font-medium text-[var(--forest)] animate-panel-reveal"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{downloadNotice}</span>
          </div>
        ) : null}

        {/* Segmented 3-Path Source Switcher */}
        <div
          role="tablist"
          aria-label="Redirect input source"
          className="mt-4 grid grid-cols-1 gap-2 rounded-xl border border-[var(--border)] bg-[var(--canvas-subtle)]/75 p-1.5 sm:grid-cols-3"
        >
          <button
            id="redirect-mode-products"
            role="tab"
            type="button"
            aria-selected={activeMode === "products"}
            onClick={() => handleSelectMode("products")}
            className={`flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-left transition-all cursor-pointer ${
              activeMode === "products"
                ? "bg-white text-[var(--ink)] shadow-[0_1px_3px_rgba(17,25,22,0.08)] ring-1 ring-[var(--border)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-white/60"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${
                  activeMode === "products"
                    ? "bg-[var(--obsidian)] text-white"
                    : "bg-[#e3e0d6] text-[var(--ink-secondary)]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">
                  From Tab 1 Products
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] truncate">
                  Auto-mapped from catalog
                </div>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 font-data text-[11px] font-semibold border ${
                importedSeeds.length > 0
                  ? "bg-[var(--forest-soft)] text-[var(--forest)] border-[var(--forest-border)]"
                  : "bg-[var(--surface-tint)] text-[var(--ink-muted)] border-[var(--border)]"
              }`}
            >
              {importedSeeds.length}
            </span>
          </button>

          <button
            id="redirect-mode-upload"
            role="tab"
            type="button"
            aria-selected={activeMode === "upload"}
            onClick={() => handleSelectMode("upload")}
            className={`flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-left transition-all cursor-pointer ${
              activeMode === "upload"
                ? "bg-white text-[var(--ink)] shadow-[0_1px_3px_rgba(17,25,22,0.08)] ring-1 ring-[var(--border)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-white/60"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${
                  activeMode === "upload"
                    ? "bg-[var(--obsidian)] text-white"
                    : "bg-[#e3e0d6] text-[var(--ink-secondary)]"
                }`}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">
                  Upload .csv / .xlsx
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] truncate">
                  2-column URL sheet
                </div>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 font-data text-[11px] font-semibold border ${
                uploadedRows.length > 0
                  ? "bg-[var(--cobalt-soft)] text-[var(--cobalt)] border-[var(--cobalt-border)]"
                  : "bg-[var(--surface-tint)] text-[var(--ink-muted)] border-[var(--border)]"
              }`}
            >
              {uploadedRows.length}
            </span>
          </button>

          <button
            id="redirect-mode-paste"
            role="tab"
            type="button"
            aria-selected={activeMode === "paste"}
            onClick={() => handleSelectMode("paste")}
            className={`flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-left transition-all cursor-pointer ${
              activeMode === "paste"
                ? "bg-white text-[var(--ink)] shadow-[0_1px_3px_rgba(17,25,22,0.08)] ring-1 ring-[var(--border)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-white/60"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${
                  activeMode === "paste"
                    ? "bg-[var(--obsidian)] text-white"
                    : "bg-[#e3e0d6] text-[var(--ink-secondary)]"
                }`}
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">Bulk Paste Box</div>
                <div className="text-[11px] text-[var(--ink-muted)] truncate">
                  old_url, new_url per line
                </div>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 font-data text-[11px] font-semibold border ${
                pasteInputs.length > 0
                  ? "bg-[var(--cobalt-soft)] text-[var(--cobalt)] border-[var(--cobalt-border)]"
                  : "bg-[var(--surface-tint)] text-[var(--ink-muted)] border-[var(--border)]"
              }`}
            >
              {pasteInputs.length}
            </span>
          </button>
        </div>

        {/* Active Path Input Panel */}
        <div className="mt-5">
          {/* PATH A: FROM TAB 1 PRODUCTS */}
          {activeMode === "products" ? (
            importedSeeds.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-tint)] p-6 sm:p-7 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-[var(--border)] text-[var(--ink)] shadow-xs">
                  <GitFork className="h-5 w-5" />
                </div>
                <h3 className="mt-3 font-display text-base font-bold tracking-[-0.015em] text-[var(--ink)]">
                  No products synced from Tab 1 yet
                </h3>
                <p className="mt-1.5 mx-auto max-w-lg text-xs sm:text-[13px] text-[var(--ink-secondary)] leading-relaxed">
                  Convert a WooCommerce or supplier sheet in{" "}
                  <strong className="font-semibold text-[var(--ink)]">
                    Tab 1: Product Migration Converter
                  </strong>{" "}
                  and click{" "}
                  <strong className="font-semibold text-[var(--ink)]">
                    Send Products to 301 Redirect Tab
                  </strong>{" "}
                  to auto-build{" "}
                  <code className="rounded bg-white border border-[var(--border)] px-1.5 py-0.5 font-data text-[11px] text-[var(--forest)]">
                    /product/&lt;old-slug&gt; → /products/&lt;handle&gt;
                  </code>{" "}
                  mappings.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSelectMode("upload")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--ink)] hover:border-[var(--obsidian)] transition-colors cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                    Upload 2-Column CSV / XLSX
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSamplePaste}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--obsidian)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e2c26] transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#7ee0a8]" />
                    Try Sample Redirects in Bulk Paste
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-tint)] p-4 sm:p-5 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--forest)] text-white">
                      <Check className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[var(--ink)]">
                          Synced from Tab 1 Catalog
                        </span>
                        {importedSourceName ? (
                          <span className="rounded bg-white border border-[var(--border)] px-2 py-0.5 font-data text-[11px] text-[var(--ink-secondary)] truncate max-w-[260px]">
                            {importedSourceName}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        Auto-populated{" "}
                        <span className="font-data font-semibold text-[var(--ink)]">
                          {importedSeeds.length.toLocaleString()}
                        </span>{" "}
                        {importedSeeds.length === 1
                          ? "product redirect"
                          : "product redirects"}{" "}
                        using Shopify&apos;s{" "}
                        <code className="rounded bg-white border border-[var(--border)] px-1 py-0.5 font-data text-[11px] text-[var(--forest)]">
                          /products/&lt;handle&gt;
                        </code>{" "}
                        structure.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Editable Old URL Prefix Selector */}
                <div className="grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-3.5 md:grid-cols-12 md:items-end">
                  <div className="md:col-span-4">
                    <label
                      htmlFor="redirect-old-prefix-select"
                      className="block text-xs font-semibold text-[var(--ink)] mb-1.5"
                    >
                      Old URL Prefix
                    </label>
                    <select
                      id="redirect-old-prefix-select"
                      value={prefixSelection}
                      onChange={(e) => setPrefixSelection(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 font-data text-xs text-[var(--ink)] focus:border-[var(--forest)] focus:outline-none focus:ring-2 focus:ring-[var(--forest)]/15 cursor-pointer"
                    >
                      {OLD_URL_PREFIX_PRESETS.map((preset) => (
                        <option key={preset} value={preset}>
                          {preset}
                        </option>
                      ))}
                      <option value={CUSTOM_PREFIX_VALUE}>Custom...</option>
                    </select>
                  </div>

                  {prefixSelection === CUSTOM_PREFIX_VALUE ? (
                    <div className="md:col-span-4">
                      <label
                        htmlFor="redirect-custom-prefix-input"
                        className="block text-xs font-semibold text-[var(--ink)] mb-1.5"
                      >
                        Custom Old Prefix
                      </label>
                      <input
                        id="redirect-custom-prefix-input"
                        type="text"
                        value={customPrefix}
                        onChange={(e) => setCustomPrefix(e.target.value)}
                        placeholder="/catalog/item/"
                        className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 font-data text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--forest)] focus:outline-none focus:ring-2 focus:ring-[var(--forest)]/15"
                      />
                    </div>
                  ) : null}

                  <div
                    className={
                      prefixSelection === CUSTOM_PREFIX_VALUE
                        ? "md:col-span-4"
                        : "md:col-span-8"
                    }
                  >
                    <div className="text-[11px] font-medium text-[var(--ink-muted)] mb-1.5">
                      Generated Mapping Pattern
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border)] bg-white px-3 py-2 font-data text-xs">
                      <span className="text-[var(--ink-secondary)]">
                        {normalizedPrefixPreview}
                        <span className="text-[var(--cobalt)] font-semibold">
                          &lt;old-slug&gt;
                        </span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                      <span className="text-[var(--forest)]">
                        /products/
                        <span className="font-semibold">
                          &lt;shopify-handle&gt;
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )
          ) : null}

          {/* PATH B: UPLOAD 2-COLUMN .CSV / .XLSX */}
          {activeMode === "upload" ? (
            <div className="space-y-3">
              <FileDropzone
                label="Upload 2-Column Redirects Spreadsheet"
                hint="Drop a .csv, .xlsx, or .xls file with old_url & new_url columns (or any first 2 columns)."
                accept=".csv,.xlsx,.xls"
                fileName={uploadedMeta?.fileName ?? null}
                rowCount={uploadedMeta?.rowCount}
                colCount={uploadedMeta?.colCount}
                sheetName={uploadedMeta?.sheetName}
                isLoading={isParsingUpload}
                error={uploadError}
                onFileSelect={handleUploadFile}
                onClear={handleClearUpload}
                compact
              />
              {uploadedMeta && uploadedMeta.headers.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-tint)] px-3.5 py-2 text-xs text-[var(--ink-secondary)]">
                  <span className="font-semibold text-[var(--ink)]">
                    Detected columns:
                  </span>
                  {uploadedMeta.headers.slice(0, 6).map((header) => (
                    <span
                      key={header}
                      className="rounded border border-[var(--border)] bg-white px-2 py-0.5 font-data text-[11px] text-[var(--ink-secondary)]"
                    >
                      {header}
                    </span>
                  ))}
                  {uploadedMeta.headers.length > 6 ? (
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      +{uploadedMeta.headers.length - 6} more
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* PATH C: BULK PASTE BOX */}
          {activeMode === "paste" ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="redirect-bulk-paste-textarea"
                  className="text-xs font-semibold text-[var(--ink)]"
                >
                  Paste <span className="font-data">old_url, new_url</span>{" "}
                  pairs (one per line, comma or tab separated)
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-data text-[11px] text-[var(--ink-muted)]">
                    {pasteLineCount} {pasteLineCount === 1 ? "line" : "lines"}
                  </span>
                  <button
                    type="button"
                    onClick={handleLoadSamplePaste}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--cobalt-border)] bg-[var(--cobalt-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--cobalt)] hover:bg-[#dceaf4] transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    Load Sample
                  </button>
                  {pasteText.trim().length > 0 ? (
                    <button
                      type="button"
                      onClick={handleClearPaste}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-white px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-secondary)] hover:border-[var(--rose-border)] hover:text-[var(--rose-ink)] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear
                    </button>
                  ) : null}
                </div>
              </div>
              <textarea
                id="redirect-bulk-paste-textarea"
                rows={7}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  setShowAllRows(false);
                }}
                spellCheck={false}
                placeholder={`https://oldstore.com/product/blue-mug/, /products/blue-mug\noldstore.com/shop/leather-wallet, /products/leather-wallet\n/product/ceramic-vase, /products/ceramic-vase`}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-tint)] p-3.5 font-data text-xs leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--forest)] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--forest)]/15"
              />
            </div>
          ) : null}
        </div>

        {/* Active Cleanup & Validation Guarantees Strip */}
        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <div className="flex items-center gap-1.5 font-data text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--forest)]" />
            Live Shopify Normalization &amp; Safety Rules
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {CLEANUP_RULES.map((rule) => (
              <div
                key={rule.id}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface-tint)] px-3 py-2"
              >
                <div className="text-[11px] font-semibold text-[var(--ink)]">
                  {rule.label}
                </div>
                <div className="mt-0.5 font-data text-[10px] text-[var(--ink-muted)] leading-snug break-words">
                  {rule.example}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Summary Stats Bar */}
      <section
        aria-label="Redirect processing summary"
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-3"
      >
        {/* Valid Redirects */}
        <div className="studio-card-interactive rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-data text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Valid Redirects
            </span>
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold border ${
                result.stats.validRedirects > 0
                  ? "bg-[var(--forest-soft)] text-[var(--forest)] border-[var(--forest-border)]"
                  : "bg-[var(--surface-tint)] text-[var(--ink-muted)] border-[var(--border)]"
              }`}
            >
              {excludeReservedOnExport && reservedRowCount > 0
                ? `${rowsToExport.length} exported`
                : "Shopify Ready"}
            </span>
          </div>
          <div className="mt-2 font-display text-[28px] leading-none font-bold tracking-[-0.03em] text-[var(--ink)] tabular-nums">
            {result.stats.validRedirects.toLocaleString()}
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
            Normalized relative paths with exact Shopify headers
          </p>
        </div>

        {/* Duplicates Removed */}
        <div className="studio-card-interactive rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-data text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Duplicates Removed
            </span>
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold border ${
                result.stats.duplicatesRemoved > 0
                  ? "bg-[var(--cobalt-soft)] text-[var(--cobalt)] border-[var(--cobalt-border)]"
                  : "bg-[var(--surface-tint)] text-[var(--ink-muted)] border-[var(--border)]"
              }`}
            >
              Deduplicated
            </span>
          </div>
          <div className="mt-2 font-display text-[28px] leading-none font-bold tracking-[-0.03em] text-[var(--ink)] tabular-nums">
            {result.stats.duplicatesRemoved.toLocaleString()}
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
            Identical <code className="font-data">Redirect from</code> rows
            collapsed
          </p>
        </div>

        {/* Warnings */}
        <div className="studio-card-interactive rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-data text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Warnings
            </span>
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold border ${
                result.stats.warnings > 0
                  ? "bg-[var(--amber-soft)] text-[var(--amber-ink)] border-[var(--amber-border)]"
                  : "bg-[var(--forest-soft)] text-[var(--forest)] border-[var(--forest-border)]"
              }`}
            >
              {result.stats.warnings > 0 ? "Review Needed" : "All Clear"}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <span className="font-display text-[28px] leading-none font-bold tracking-[-0.03em] text-[var(--ink)] tabular-nums">
              {result.stats.warnings.toLocaleString()}
            </span>
            {result.stats.selfRedirectsDropped > 0 ? (
              <span className="rounded bg-[var(--rose-soft)] border border-[var(--rose-border)] px-1.5 py-0.5 font-data text-[11px] font-medium text-[var(--rose-ink)]">
                {result.stats.selfRedirectsDropped} self-redirect
                {result.stats.selfRedirectsDropped === 1 ? "" : "s"} dropped
              </span>
            ) : null}
            {result.stats.loopsDropped > 0 ? (
              <span className="rounded bg-[var(--rose-soft)] border border-[var(--rose-border)] px-1.5 py-0.5 font-data text-[11px] font-medium text-[var(--rose-ink)]">
                {result.stats.loopsDropped} loop
                {result.stats.loopsDropped === 1 ? "" : "s"} dropped
              </span>
            ) : null}
            {result.stats.chainsFlattened > 0 ? (
              <span className="rounded bg-[var(--cobalt-soft)] border border-[var(--cobalt-border)] px-1.5 py-0.5 font-data text-[11px] font-medium text-[var(--cobalt)]">
                {result.stats.chainsFlattened} chain
                {result.stats.chainsFlattened === 1 ? "" : "s"} flattened
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
            {reservedRowCount > 0
              ? `${reservedRowCount} reserved Shopify path${
                  reservedRowCount === 1 ? "" : "s"
                } flagged`
              : "Reserved paths, loops, chains, duplicates & invalid rows"}
          </p>
        </div>
      </section>

      {/* 3. Expandable Warnings Panel */}
      {result.warnings.length > 0 ? (
        <section className="rounded-2xl border border-[var(--amber-border)] bg-white shadow-[0_8px_24px_-16px_rgba(138,67,5,0.2)] overflow-hidden">
          <button
            type="button"
            onClick={() => setWarningsExpanded((prev) => !prev)}
            aria-expanded={warningsExpanded}
            className="flex w-full items-center justify-between gap-3 bg-[var(--amber-soft)] px-5 py-3.5 text-left hover:bg-[#fdf0d5] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#c26d08] text-white">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xs sm:text-sm font-bold text-[#5c2c02]">
                    Validation Warnings &amp; Dropped Rows
                  </h3>
                  <span className="rounded-md bg-white/80 border border-[var(--amber-border)] px-2 py-0.5 font-data text-[11px] font-semibold text-[var(--amber-ink)]">
                    {result.warnings.length}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--amber-ink)]/90 mt-0.5">
                  Shopify ignores redirects on reserved routes (
                  <code className="font-data">/admin</code>,{" "}
                  <code className="font-data">/cart</code>,{" "}
                  <code className="font-data">/checkout</code>,{" "}
                  <code className="font-data">/orders</code>,{" "}
                  <code className="font-data">/products</code>), drops
                  self/multi-hop loops, and flattens redirect chains.
                </p>
              </div>
            </div>
            <span className="shrink-0 text-[var(--amber-ink)]">
              {warningsExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </span>
          </button>

          {warningsExpanded ? (
            <div className="divide-y divide-[var(--border)] max-h-64 overflow-y-auto">
              {result.warnings.map((warning) => {
                const meta = getWarningBadgeMeta(warning.code);
                return (
                  <div
                    key={warning.id}
                    className={`flex flex-col gap-1.5 px-5 py-2.5 sm:flex-row sm:items-center sm:justify-between ${meta.rowTintClass}`}
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        {warning.code === "RESERVED_PATH" ? (
                          <ShieldAlert className="h-3 w-3" />
                        ) : (
                          <AlertCircle className="h-3 w-3" />
                        )}
                        {meta.label}
                      </span>
                      <span className="rounded bg-white/90 border border-[var(--border)] px-1.5 py-0.5 font-data text-[11px] text-[var(--ink-secondary)]">
                        Row {warning.rowIndex}
                      </span>
                      <span className="text-xs text-[var(--ink-secondary)]">
                        {warning.message}
                      </span>
                    </div>
                    {warning.from || warning.to ? (
                      <div className="flex items-center gap-1.5 font-data text-[11px] text-[var(--ink-secondary)] shrink-0 max-w-full overflow-hidden">
                        <span className="truncate max-w-[180px] text-[var(--ink)]">
                          {warning.from || "(blank)"}
                        </span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
                        <span className="truncate max-w-[180px]">
                          {warning.to || "(blank)"}
                        </span>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* 4. Scrollable Preview Table & Export Bar */}
      <section className="studio-card rounded-2xl overflow-hidden">
        {/* Table Toolbar */}
        <div className="flex flex-col gap-3 border-b border-[var(--border)] bg-[var(--surface-tint)] px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-display text-base font-bold tracking-[-0.015em] text-[var(--ink)]">
              Shopify Redirect Preview
            </h3>
            <span className="rounded-md border border-[var(--border)] bg-white px-2 py-0.5 font-data text-[11px] font-semibold text-[var(--ink-secondary)]">
              {filteredPreviewRows.length.toLocaleString()}
              {filteredPreviewRows.length !== result.rows.length
                ? ` / ${result.rows.length.toLocaleString()}`
                : ""}{" "}
              {result.rows.length === 1 ? "row" : "rows"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Quick Search */}
            {result.rows.length > 0 ? (
              <div className="relative flex-1 min-w-[180px] sm:flex-initial">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter paths..."
                  aria-label="Filter redirect paths"
                  className="w-full sm:w-48 rounded-lg border border-[var(--border-strong)] bg-white py-1.5 pl-8 pr-2.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--forest)] focus:outline-none focus:ring-2 focus:ring-[var(--forest)]/15"
                />
              </div>
            ) : null}

            {/* Warnings-only Filter Pill */}
            {reservedRowCount > 0 ? (
              <button
                type="button"
                onClick={() => setOnlyWarningsFilter((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  onlyWarningsFilter
                    ? "border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber-ink)]"
                    : "border-[var(--border-strong)] bg-white text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                Reserved only ({reservedRowCount})
              </button>
            ) : null}

            {/* Exclude Reserved Paths Toggle */}
            {reservedRowCount > 0 ? (
              <label
                htmlFor="exclude-reserved-toggle"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] cursor-pointer select-none hover:border-[var(--border-strong)]"
              >
                <input
                  id="exclude-reserved-toggle"
                  type="checkbox"
                  checked={excludeReservedOnExport}
                  onChange={(e) => setExcludeReservedOnExport(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[var(--border-strong)] accent-[var(--forest)] cursor-pointer"
                />
                <span>Exclude reserved paths on export</span>
              </label>
            ) : null}
          </div>
        </div>

        {/* Table Body or Empty State */}
        {result.rows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--canvas-subtle)] text-[var(--ink-muted)]">
              <Link2 className="h-5 w-5" />
            </div>
            <p className="mt-3 font-display text-sm font-bold text-[var(--ink)]">
              {hasAnyInput
                ? "No valid redirects remain after cleanup"
                : "No redirects loaded yet"}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)] max-w-md mx-auto">
              {hasAnyInput
                ? "All input rows were dropped as self-redirects, redirect loops, or invalid rows. Check the warnings panel above for details."
                : "Sync products from Tab 1, upload a 2-column .csv/.xlsx file, or paste old_url, new_url pairs to preview your Shopify 301 Redirects CSV."}
            </p>
          </div>
        ) : filteredPreviewRows.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[var(--ink)]">
              No redirect rows match your current filter
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setOnlyWarningsFilter(false);
              }}
              className="mt-2 text-xs font-semibold text-[var(--forest)] hover:text-[var(--forest-hover)] cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="data-scroll max-h-[460px] overflow-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead className="sticky top-0 z-10 border-b border-[var(--border)] bg-[#f2f1eb] font-data text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                <tr>
                  <th className="w-12 px-4 py-2.5">#</th>
                  <th className="min-w-[200px] px-4 py-2.5">Redirect from</th>
                  <th className="w-8 px-1 py-2.5 text-center" aria-hidden="true" />
                  <th className="min-w-[200px] px-4 py-2.5">Redirect to</th>
                  <th className="w-36 px-4 py-2.5 text-right whitespace-nowrap">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efede6] text-xs">
                {visiblePreviewRows.map(({ row, rowNumber }) => {
                  const isExcluded =
                    excludeReservedOnExport && row.hasReservedWarning;
                  return (
                    <tr
                      key={`${rowNumber}-${row.from}`}
                      className={`transition-colors ${
                        isExcluded
                          ? "bg-[var(--surface-tint)] opacity-60"
                          : row.hasReservedWarning
                          ? "bg-[var(--amber-soft)]/50 hover:bg-[var(--amber-soft)]/80"
                          : "hover:bg-[var(--forest-soft)]/30"
                      }`}
                    >
                      <td className="px-4 py-2.5 font-data text-[11px] text-[var(--ink-muted)] whitespace-nowrap">
                        {rowNumber}
                      </td>
                      <td className="px-4 py-2.5 font-data text-xs text-[var(--ink)] break-words">
                        <span className={isExcluded ? "line-through" : ""}>
                          {row.from}
                        </span>
                      </td>
                      <td className="px-1 py-2.5 text-center text-[var(--border-strong)]">
                        <ArrowRight className="inline h-3.5 w-3.5" />
                      </td>
                      <td className="px-4 py-2.5 font-data text-xs text-[var(--forest)] break-words">
                        <span className={isExcluded ? "line-through" : ""}>
                          {row.to}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        {row.hasReservedWarning ? (
                          <span
                            title={
                              row.warningMessage ??
                              "Shopify reserved path warning"
                            }
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              isExcluded
                                ? "bg-[var(--canvas-subtle)] text-[var(--ink-muted)]"
                                : "bg-[var(--amber-soft)] text-[var(--amber-ink)] border border-[var(--amber-border)]"
                            }`}
                          >
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            {isExcluded ? "Excluded" : "Reserved Path"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--forest-soft)] border border-[var(--forest-border)] px-2 py-0.5 text-[11px] font-semibold text-[var(--forest)]">
                            <Check className="h-3 w-3 shrink-0" />
                            Ready
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {!showAllRows &&
            filteredPreviewRows.length > MAX_INITIAL_PREVIEW_ROWS ? (
              <div className="border-t border-[var(--border)] bg-[var(--surface-tint)] px-5 py-3 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllRows(true)}
                  className="text-xs font-semibold text-[var(--forest)] hover:text-[var(--forest-hover)] cursor-pointer"
                >
                  Showing first {MAX_INITIAL_PREVIEW_ROWS.toLocaleString()} of{" "}
                  {filteredPreviewRows.length.toLocaleString()} rows — Show all
                  rows
                </button>
              </div>
            ) : null}
          </div>
        )}

        {/* Bottom Export Action Bar */}
        <div className="flex flex-col gap-3 border-t border-[var(--border)] bg-[var(--surface-tint)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-[var(--ink-secondary)] leading-relaxed">
            Upload in Shopify Admin under{" "}
            <span className="font-semibold text-[var(--ink)]">
              Content → Menus → URL Redirects → Import
            </span>
            . Exact CSV header:{" "}
            <code className="rounded bg-white border border-[var(--border)] px-1.5 py-0.5 font-data text-[11px] text-[var(--ink)]">
              Redirect from,Redirect to
            </code>
          </div>

          <button
            id="redirects-download-bottom-btn"
            type="button"
            onClick={handleDownloadCsv}
            disabled={rowsToExport.length === 0}
            className="btn-forest inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>
              Download Shopify Redirects CSV
              {rowsToExport.length > 0
                ? ` (${rowsToExport.length.toLocaleString()})`
                : ""}
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
