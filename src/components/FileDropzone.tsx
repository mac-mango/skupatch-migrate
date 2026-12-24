"use client";

import React, { useId, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";

export interface FileDropzoneProps {
  label: string;
  hint: string;
  accept?: string;
  fileName?: string | null;
  rowCount?: number;
  colCount?: number;
  sheetName?: string;
  isLoading?: boolean;
  error?: string | null;
  onFileSelect: (file: File) => void;
  onClear?: () => void;
  compact?: boolean;
}

export function FileDropzone({
  label,
  hint,
  accept = ".csv,.xlsx,.xls",
  fileName,
  rowCount,
  colCount,
  sheetName,
  isLoading = false,
  error = null,
  onFileSelect,
  onClear,
  compact = false,
}: FileDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleSelectedFile = (file: File | null | undefined) => {
    if (!file) return;
    onFileSelect(file);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    handleSelectedFile(file);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const hasLoadedFile = Boolean(fileName);
  const extensions = accept
    .split(",")
    .map((ext) => ext.trim())
    .filter(Boolean);

  return (
    <div className="flex flex-col h-full">
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => handleSelectedFile(e.target.files?.[0])}
      />

      {hasLoadedFile ? (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`rounded-xl border transition-all ${
            isDragging
              ? "border-[var(--forest)] bg-[var(--forest-soft)]/70 ring-2 ring-[var(--forest)]/20"
              : "border-[var(--forest-border)] bg-white shadow-[0_1px_2px_rgba(17,25,22,0.04)]"
          } ${compact ? "p-3.5" : "p-4"}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`flex shrink-0 items-center justify-center rounded-lg bg-[var(--forest-soft)] text-[var(--forest)] border border-[var(--forest-border)] ${
                  compact ? "h-9 w-9" : "h-10 w-10"
                }`}
              >
                {isLoading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-data text-[10px] font-semibold uppercase tracking-wider text-[var(--forest)]">
                    {isLoading ? "Parsing Locally…" : "Loaded Locally"}
                  </span>
                  {sheetName ? (
                    <span className="inline-flex items-center rounded border border-[var(--cobalt-border)] bg-[var(--cobalt-soft)] px-1.5 py-0.5 text-[11px] font-data font-medium text-[var(--cobalt)]">
                      Sheet: {sheetName}
                    </span>
                  ) : null}
                </div>

                <p className="mt-0.5 text-sm font-semibold text-[var(--ink)] break-all">
                  {fileName}
                </p>

                {typeof rowCount === "number" || typeof colCount === "number" ? (
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)]">
                    {typeof rowCount === "number" ? (
                      <span className="font-data font-medium text-[var(--ink-secondary)]">
                        {rowCount.toLocaleString()} {rowCount === 1 ? "row" : "rows"}
                      </span>
                    ) : null}
                    {typeof rowCount === "number" && typeof colCount === "number" ? (
                      <span className="text-[var(--border-strong)]">/</span>
                    ) : null}
                    {typeof colCount === "number" ? (
                      <span className="font-data font-medium text-[var(--ink-secondary)]">
                        {colCount.toLocaleString()}{" "}
                        {colCount === 1 ? "column" : "columns"}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-tint)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:bg-white hover:text-[var(--ink)] disabled:opacity-50 transition-colors cursor-pointer"
                title="Replace file"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
                />
                <span>Replace</span>
              </button>
              {onClear ? (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onClear}
                  className="inline-flex items-center justify-center rounded-lg border border-[var(--border)] bg-white p-1.5 text-[var(--ink-muted)] hover:bg-[var(--rose-soft)] hover:border-[var(--rose-border)] hover:text-[var(--rose-ink)] disabled:opacity-50 transition-colors cursor-pointer"
                  aria-label={`Remove ${label}`}
                  title="Remove file"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-busy={isLoading}
          onClick={() => {
            if (!isLoading) inputRef.current?.click();
          }}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !isLoading) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`group flex-1 flex flex-col justify-center rounded-xl border border-dashed transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--forest)] focus-visible:ring-offset-2 ${
            compact ? "p-4" : "p-6 sm:p-7"
          } ${
            isDragging
              ? "border-[var(--forest)] bg-[var(--forest-soft)]/70 scale-[0.995]"
              : "border-[var(--border-strong)] bg-[var(--surface-tint)] hover:border-[var(--forest)] hover:bg-white"
          }`}
        >
          <div className={compact ? "flex items-start gap-3.5" : "flex flex-col items-start gap-4"}>
            <div
              className={`flex shrink-0 items-center justify-center rounded-xl border transition-all ${
                compact ? "h-10 w-10" : "h-12 w-12"
              } ${
                isDragging
                  ? "border-[var(--forest-border)] bg-[var(--forest)] text-white"
                  : "border-[var(--border)] bg-white text-[var(--ink)] shadow-[0_1px_2px_rgba(17,25,22,0.05)] group-hover:border-[var(--forest)] group-hover:bg-[var(--forest)] group-hover:text-white"
              }`}
            >
              {isLoading ? (
                <RefreshCw className="h-5 w-5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-5 w-5" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base sm:text-[17px] font-bold tracking-[-0.02em] text-[var(--ink)]">
                {label}
              </h3>
              <p className="mt-1 text-xs sm:text-[13px] text-[var(--ink-secondary)] leading-relaxed max-w-lg">
                {hint}
              </p>

              <div
                className={`flex flex-wrap items-center gap-2.5 ${
                  compact ? "mt-3" : "mt-4"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--obsidian)] px-3.5 py-2 text-xs font-semibold text-white group-hover:bg-[var(--forest)] transition-colors shadow-[0_1px_2px_rgba(17,25,22,0.16)]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {isLoading ? "Reading file…" : "Select file or drag & drop"}
                  </span>
                </span>

                <div className="flex items-center gap-1.5">
                  {extensions.map((ext) => (
                    <span
                      key={ext}
                      className="rounded-md border border-[var(--border)] bg-white px-2 py-1 font-data text-[11px] font-medium text-[var(--ink-secondary)]"
                    >
                      {ext}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {error ? (
        <div
          role="alert"
          className="mt-2.5 flex items-center gap-2 rounded-lg border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-2 text-xs text-[var(--rose-ink)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
