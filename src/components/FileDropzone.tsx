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

  return (
    <div className="flex flex-col">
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
          className={`rounded-xl border shadow-xs transition-colors ${
            isDragging
              ? "border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20"
              : "border-emerald-200 bg-white"
          } ${
            compact ? "p-3.5" : "p-4"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`flex shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70 ${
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
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                    {isLoading ? "Parsing Locally…" : "Loaded Locally"}
                  </span>
                  {sheetName ? (
                    <span className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[11px] font-data font-medium text-indigo-700">
                      Sheet: {sheetName}
                    </span>
                  ) : null}
                </div>

                <p className="mt-0.5 text-sm font-semibold text-slate-900 break-all">
                  {fileName}
                </p>

                {typeof rowCount === "number" || typeof colCount === "number" ? (
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
                    {typeof rowCount === "number" ? (
                      <span className="font-data font-medium text-slate-800">
                        {rowCount.toLocaleString()} {rowCount === 1 ? "row" : "rows"}
                      </span>
                    ) : null}
                    {typeof rowCount === "number" && typeof colCount === "number" ? (
                      <span className="text-slate-300">•</span>
                    ) : null}
                    {typeof colCount === "number" ? (
                      <span className="font-data font-medium text-slate-800">
                        {colCount.toLocaleString()} {colCount === 1 ? "column" : "columns"}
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 transition-colors cursor-pointer"
                title="Replace file"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                <span>Replace</span>
              </button>
              {onClear ? (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onClear}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 disabled:opacity-50 transition-colors cursor-pointer"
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
          className={`group rounded-xl border-2 border-dashed transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
            compact ? "p-3.5" : "p-5"
          } ${
            isDragging
              ? "border-emerald-500 bg-emerald-50/70"
              : "border-slate-300 bg-white hover:border-emerald-400 hover:bg-slate-50/70"
          }`}
        >
          <div className="flex items-start gap-3.5">
            <div
              className={`flex shrink-0 items-center justify-center rounded-lg border transition-colors ${
                compact ? "h-9 w-9" : "h-11 w-11"
              } ${
                isDragging
                  ? "border-emerald-300 bg-emerald-100 text-emerald-700"
                  : "border-slate-200 bg-slate-50 text-slate-600 group-hover:border-emerald-200 group-hover:bg-emerald-50 group-hover:text-emerald-700"
              }`}
            >
              {isLoading ? (
                <RefreshCw className="h-5 w-5 animate-spin text-emerald-600" />
              ) : (
                <FileSpreadsheet className="h-5 w-5" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-slate-900">{label}</h3>
              <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{hint}</p>

              <div
                className={`flex flex-wrap items-center gap-2.5 ${
                  compact ? "mt-2.5" : "mt-3"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 group-hover:border-emerald-300 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {isLoading ? "Reading file…" : "Browse file or drag & drop"}
                  </span>
                </span>
                <span className="text-xs text-slate-500 font-data">{accept}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {error ? (
        <div
          role="alert"
          className="mt-2 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
