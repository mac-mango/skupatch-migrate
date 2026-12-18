"use client";

import React from "react";
import {
  ChevronDown,
  ChevronUp,
  ImageOff,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import type { ColumnMapping } from "@/lib/types";

interface MappingFieldSpec {
  key: keyof ColumnMapping;
  label: string;
  shopifyTarget: string;
}

interface MappingSectionSpec {
  id: string;
  title: string;
  description: string;
  fields: readonly MappingFieldSpec[];
}

const MAPPING_SECTIONS: readonly MappingSectionSpec[] = [
  {
    id: "identity-grouping",
    title: "Product Identity & Grouping",
    description: "Core product names, SKUs, URL handles, and parent/variation hierarchy",
    fields: [
      { key: "title", label: "Title", shopifyTarget: "Title" },
      { key: "sku", label: "SKU", shopifyTarget: "Variant SKU" },
      { key: "handle", label: "Handle", shopifyTarget: "Handle" },
      { key: "type", label: "Row Type", shopifyTarget: "simple / variable / variation" },
      { key: "parent", label: "Parent", shopifyTarget: "Parent SKU or ID" },
      { key: "published", label: "Published", shopifyTarget: "Published & Status" },
    ],
  },
  {
    id: "pricing-inventory",
    title: "Pricing & Inventory",
    description: "Regular, sale, and compare-at/MSRP pricing plus variant stock quantities",
    fields: [
      { key: "regularPrice", label: "Price (Regular)", shopifyTarget: "Variant Price" },
      { key: "salePrice", label: "Sale Price (WooCommerce)", shopifyTarget: "Variant Price (if < Regular)" },
      { key: "compareAtPrice", label: "Compare At Price / MSRP", shopifyTarget: "Variant Compare At Price" },
      { key: "inventoryQty", label: "Inventory Qty", shopifyTarget: "Variant Inventory Qty" },
    ],
  },
  {
    id: "variant-options",
    title: "Variant Options",
    description: "Up to 3 Shopify option name/value pairs (e.g., Size, Color, Material)",
    fields: [
      { key: "option1Name", label: "Option1 Name", shopifyTarget: "Option1 Name" },
      { key: "option1Value", label: "Option1 Value", shopifyTarget: "Option1 Value" },
      { key: "option2Name", label: "Option2 Name", shopifyTarget: "Option2 Name" },
      { key: "option2Value", label: "Option2 Value", shopifyTarget: "Option2 Value" },
      { key: "option3Name", label: "Option3 Name", shopifyTarget: "Option3 Name" },
      { key: "option3Value", label: "Option3 Value", shopifyTarget: "Option3 Value" },
    ],
  },
  {
    id: "copy-media",
    title: "Merchandising, Copy & Media",
    description: "Brand vendor, categories, tags, HTML copy, and comma-separated image URLs",
    fields: [
      { key: "vendor", label: "Vendor", shopifyTarget: "Vendor" },
      { key: "categories", label: "Categories / Type", shopifyTarget: "Type" },
      { key: "tags", label: "Tags", shopifyTarget: "Tags" },
      { key: "description", label: "Description", shopifyTarget: "Body (HTML)" },
      { key: "shortDescription", label: "Short Description", shopifyTarget: "Body (HTML) fallback" },
      { key: "images", label: "Image URLs", shopifyTarget: "Image Src & Extra Rows" },
    ],
  },
];

export const TOTAL_MAPPING_FIELDS = MAPPING_SECTIONS.reduce(
  (sum, section) => sum + section.fields.length,
  0
);

export interface ColumnMappingDrawerProps {
  headers: string[];
  mapping: ColumnMapping;
  isWooCommerceDetected: boolean;
  isOpen: boolean;
  stripImageColumns?: boolean;
  hasCustomOverrides?: boolean;
  onToggleOpen: () => void;
  onChangeField: (field: keyof ColumnMapping, sourceHeader: string) => void;
  onResetAutoDetected: () => void;
}

export function ColumnMappingDrawer({
  headers,
  mapping,
  isWooCommerceDetected,
  isOpen,
  stripImageColumns = false,
  hasCustomOverrides = false,
  onToggleOpen,
  onChangeField,
  onResetAutoDetected,
}: ColumnMappingDrawerProps) {
  const mappedCount = MAPPING_SECTIONS.reduce(
    (sum, section) =>
      sum +
      section.fields.filter((f) => Boolean(mapping[f.key]?.trim())).length,
    0
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-slate-50/75 border-b border-slate-200/80">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700">
            <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Column Mapping
              </h3>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold font-mono tabular-nums ${
                  mappedCount > 0
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-slate-100 text-slate-600"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    mappedCount > 0 ? "bg-emerald-600" : "bg-slate-400"
                  }`}
                />
                Column Mapping · {mappedCount}/{TOTAL_MAPPING_FIELDS} mapped
              </span>
              {hasCustomOverrides ? (
                <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                  Customized
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isWooCommerceDetected
                ? "Auto-mapped from WooCommerce headers. Expand to inspect or override any target field."
                : "Custom spreadsheet detected — review or adjust column mappings to match Shopify fields."}
            </p>
          </div>
        </div>

        <button
          id="column-mapping-drawer-toggle"
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          aria-controls="column-mapping-drawer-body"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
        >
          {isOpen ? (
            <>
              Hide Mapping
              <ChevronUp className="h-4 w-4 text-slate-500" />
            </>
          ) : (
            <>
              Override Columns
              <ChevronDown className="h-4 w-4 text-slate-500" />
            </>
          )}
        </button>
      </div>

      {isOpen ? (
        <div id="column-mapping-drawer-body" className="p-5 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-2.5">
            <p className="text-xs text-slate-600">
              Source file exposes{" "}
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {headers.length}
              </span>{" "}
              {headers.length === 1 ? "column" : "columns"}. Unmapped fields
              fall back to Shopify-safe defaults or remain blank.
            </p>

            <button
              id="reset-auto-mapping-btn"
              type="button"
              onClick={onResetAutoDetected}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-emerald-600" />
              Reset to Auto-Detected
            </button>
          </div>

          {MAPPING_SECTIONS.map((section) => {
            const sectionMapped = section.fields.filter((f) =>
              Boolean(mapping[f.key]?.trim())
            ).length;

            return (
              <div key={section.id} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-800">
                      {section.title}
                    </h4>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium font-mono tabular-nums text-slate-600">
                      {sectionMapped}/{section.fields.length}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{section.description}</p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {section.fields.map((field) => {
                    const selected = mapping[field.key] ?? "";
                    const isMapped = selected.trim() !== "";
                    const isStrippedImageField =
                      field.key === "images" && stripImageColumns;
                    const selectId = `map-field-${field.key}`;

                    return (
                      <div
                        key={field.key}
                        className={`rounded-xl border p-3 transition-colors ${
                          isStrippedImageField
                            ? "border-amber-200 bg-amber-50/40"
                            : isMapped
                            ? "border-emerald-200/90 bg-emerald-50/30"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label
                            htmlFor={selectId}
                            className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"
                          >
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                isStrippedImageField
                                  ? "bg-amber-500"
                                  : isMapped
                                  ? "bg-emerald-500"
                                  : "bg-slate-300"
                              }`}
                              aria-hidden="true"
                            />
                            <span>{field.label}</span>
                          </label>

                          {isStrippedImageField ? (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              <ImageOff className="h-2.5 w-2.5" />
                              Stripped
                            </span>
                          ) : (
                            <span className="truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
                              {field.shopifyTarget}
                            </span>
                          )}
                        </div>

                        <select
                          id={selectId}
                          value={selected}
                          onChange={(e) =>
                            onChangeField(field.key, e.target.value)
                          }
                          className={`w-full rounded-lg border px-2.5 py-1.5 text-xs focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 ${
                            isMapped
                              ? "border-emerald-300/80 bg-white font-medium text-slate-900"
                              : "border-slate-200 bg-slate-50/70 text-slate-600"
                          }`}
                        >
                          <option value="">— Unmapped / Auto —</option>
                          {headers.map((header, idx) => (
                            <option key={`${header}-${idx}`} value={header}>
                              {header}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
