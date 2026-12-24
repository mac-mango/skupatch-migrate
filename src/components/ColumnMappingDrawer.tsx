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
    description:
      "Core product names, SKUs, URL handles, and parent/variation hierarchy",
    fields: [
      { key: "title", label: "Title", shopifyTarget: "Title" },
      { key: "sku", label: "SKU", shopifyTarget: "Variant SKU" },
      { key: "handle", label: "Handle", shopifyTarget: "Handle" },
      {
        key: "type",
        label: "Row Type",
        shopifyTarget: "simple / variable / variation",
      },
      { key: "parent", label: "Parent", shopifyTarget: "Parent SKU or ID" },
      {
        key: "published",
        label: "Published",
        shopifyTarget: "Published & Status",
      },
    ],
  },
  {
    id: "pricing-inventory",
    title: "Pricing & Inventory",
    description:
      "Regular, sale, and compare-at/MSRP pricing plus variant stock quantities",
    fields: [
      {
        key: "regularPrice",
        label: "Price (Regular)",
        shopifyTarget: "Variant Price",
      },
      { key: "salePrice", label: "Sale Price", shopifyTarget: "Sale → Price" },
      {
        key: "compareAtPrice",
        label: "Compare At / MSRP",
        shopifyTarget: "Compare At Price",
      },
      {
        key: "inventoryQty",
        label: "Inventory Qty",
        shopifyTarget: "Inventory Qty",
      },
    ],
  },
  {
    id: "variant-options",
    title: "Variant Options",
    description:
      "Up to 3 Shopify option name/value pairs (e.g., Size, Color, Material)",
    fields: [
      {
        key: "option1Name",
        label: "Option1 Name",
        shopifyTarget: "Option1 Name",
      },
      {
        key: "option1Value",
        label: "Option1 Value",
        shopifyTarget: "Option1 Value",
      },
      {
        key: "option2Name",
        label: "Option2 Name",
        shopifyTarget: "Option2 Name",
      },
      {
        key: "option2Value",
        label: "Option2 Value",
        shopifyTarget: "Option2 Value",
      },
      {
        key: "option3Name",
        label: "Option3 Name",
        shopifyTarget: "Option3 Name",
      },
      {
        key: "option3Value",
        label: "Option3 Value",
        shopifyTarget: "Option3 Value",
      },
    ],
  },
  {
    id: "copy-media",
    title: "Merchandising, Copy & Media",
    description:
      "Brand vendor, categories, tags, HTML copy, and comma-separated image URLs",
    fields: [
      { key: "vendor", label: "Vendor", shopifyTarget: "Vendor" },
      {
        key: "categories",
        label: "Categories / Type",
        shopifyTarget: "Type",
      },
      { key: "tags", label: "Tags", shopifyTarget: "Tags" },
      {
        key: "description",
        label: "Description",
        shopifyTarget: "Body (HTML)",
      },
      {
        key: "shortDescription",
        label: "Short Description",
        shopifyTarget: "Body (HTML) fallback",
      },
      {
        key: "images",
        label: "Image URLs",
        shopifyTarget: "Image Src & Extra Rows",
      },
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
    <section className="studio-card rounded-2xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[var(--surface-tint)] border-b border-[var(--border)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-white text-[var(--forest)]">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-sm font-bold tracking-[-0.01em] text-[var(--ink)]">
                Column Mapping
              </h3>
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold font-data ${
                  mappedCount > 0
                    ? "border-[var(--forest-border)] bg-[var(--forest-soft)] text-[var(--forest)]"
                    : "border-[var(--border)] bg-[var(--canvas-subtle)] text-[var(--ink-muted)]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    mappedCount > 0 ? "bg-[var(--forest)]" : "bg-[var(--ink-muted)]"
                  }`}
                />
                {mappedCount}/{TOTAL_MAPPING_FIELDS} mapped
              </span>
              {hasCustomOverrides ? (
                <span className="inline-flex items-center rounded-md border border-[var(--cobalt-border)] bg-[var(--cobalt-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--cobalt)]">
                  Customized
                </span>
              ) : null}
            </div>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--obsidian)] hover:text-white hover:border-[var(--obsidian)] transition-colors cursor-pointer"
        >
          {isOpen ? (
            <>
              Hide Mapping
              <ChevronUp className="h-4 w-4" />
            </>
          ) : (
            <>
              Override Columns
              <ChevronDown className="h-4 w-4" />
            </>
          )}
        </button>
      </div>

      {isOpen ? (
        <div
          id="column-mapping-drawer-body"
          className="p-5 space-y-6 animate-panel-reveal"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-tint)] px-4 py-2.5">
            <p className="text-xs text-[var(--ink-secondary)]">
              Source file exposes{" "}
              <span className="font-data font-semibold text-[var(--ink)]">
                {headers.length}
              </span>{" "}
              {headers.length === 1 ? "column" : "columns"}. Unmapped fields
              fall back to Shopify-safe defaults or remain blank.
            </p>

            <button
              id="reset-auto-mapping-btn"
              type="button"
              onClick={onResetAutoDetected}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--canvas-subtle)] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[var(--forest)]" />
              Reset to Auto-Detected
            </button>
          </div>

          {MAPPING_SECTIONS.map((section) => {
            const sectionMapped = section.fields.filter((f) =>
              Boolean(mapping[f.key]?.trim())
            ).length;

            return (
              <div key={section.id} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2">
                  <div className="flex items-center gap-2">
                    <h4 className="font-data text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]">
                      {section.title}
                    </h4>
                    <span className="rounded bg-[var(--canvas-subtle)] px-1.5 py-0.5 text-[11px] font-medium font-data text-[var(--ink-secondary)]">
                      {sectionMapped}/{section.fields.length}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {section.description}
                  </p>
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
                            ? "border-[var(--amber-border)] bg-[var(--amber-soft)]/55"
                            : isMapped
                            ? "border-[var(--forest-border)] bg-[var(--forest-soft)]/35"
                            : "border-[var(--border)] bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label
                            htmlFor={selectId}
                            className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]"
                          >
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                isStrippedImageField
                                  ? "bg-[#c26d08]"
                                  : isMapped
                                  ? "bg-[var(--forest)]"
                                  : "bg-[var(--border-strong)]"
                              }`}
                              aria-hidden="true"
                            />
                            {field.label}
                          </label>
                          <span className="font-data text-[10px] text-[var(--ink-muted)] truncate max-w-[140px]">
                            → {field.shopifyTarget}
                          </span>
                        </div>

                        <select
                          id={selectId}
                          value={selected}
                          onChange={(e) =>
                            onChangeField(field.key, e.target.value)
                          }
                          className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-xs text-[var(--ink)] focus:border-[var(--forest)] focus:outline-none focus:ring-2 focus:ring-[var(--forest)]/15 cursor-pointer"
                        >
                          <option value="">— Unmapped —</option>
                          {headers.map((header) => (
                            <option key={header} value={header}>
                              {header}
                            </option>
                          ))}
                        </select>

                        {isStrippedImageField ? (
                          <p className="mt-1.5 flex items-center gap-1 text-[11px] text-[var(--amber-ink)]">
                            <ImageOff className="h-3 w-3 shrink-0" />
                            Ignored while Strip Image Columns is enabled
                          </p>
                        ) : null}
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
