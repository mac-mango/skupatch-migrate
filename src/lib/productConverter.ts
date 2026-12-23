import type {
  ColumnMapping,
  ConversionOptions,
  ConversionResult,
  MigrationWarning,
  ParsedTable,
  ProductRedirectSeed,
  ShopifyProductRow,
} from "./types";

export const SHOPIFY_HEADERS: string[] = [
  "Handle",
  "Title",
  "Body (HTML)",
  "Vendor",
  "Product Category",
  "Type",
  "Tags",
  "Published",
  "Option1 Name",
  "Option1 Value",
  "Option2 Name",
  "Option2 Value",
  "Option3 Name",
  "Option3 Value",
  "Variant SKU",
  "Variant Grams",
  "Variant Inventory Tracker",
  "Variant Inventory Qty",
  "Variant Inventory Policy",
  "Variant Fulfillment Service",
  "Variant Price",
  "Variant Compare At Price",
  "Variant Requires Shipping",
  "Variant Taxable",
  "Image Src",
  "Image Position",
  "Image Alt Text",
  "Variant Image",
  "Status",
];

const IMAGE_HEADERS = new Set<string>([
  "Image Src",
  "Image Position",
  "Image Alt Text",
  "Variant Image",
]);

export const SHOPIFY_HEADERS_NO_IMAGES: string[] = SHOPIFY_HEADERS.filter(
  (header) => !IMAGE_HEADERS.has(header)
);

function normalizeHeaderKey(header: string): string {
  return header.trim().toLowerCase().replace(/[\s_-]+/g, " ");
}

function replaceSmartQuotes(value: string): string {
  return value
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'");
}

const TRANSLITERATION_MAP: Record<string, string> = {
  ß: "ss",
  ẞ: "ss",
  æ: "ae",
  Æ: "ae",
  œ: "oe",
  Œ: "oe",
  ø: "o",
  Ø: "o",
  ł: "l",
  Ł: "l",
  đ: "d",
  Đ: "d",
  ð: "d",
  Ð: "d",
  þ: "th",
  Þ: "th",
};

export function slugifyHandle(input: string): string {
  const transliterated = replaceSmartQuotes(input).replace(
    /[ßẞæÆœŒøØłŁđĐðÐþÞ]/g,
    (ch) => TRANSLITERATION_MAP[ch] ?? ch
  );

  const cleaned = transliterated
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200)
    .replace(/-+$/g, "");

  return cleaned || "product";
}

function extractSlugFromHandleOrUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  let pathCandidate = trimmed;
  if (/^https?:\/\//i.test(pathCandidate)) {
    try {
      pathCandidate = new URL(pathCandidate).pathname;
    } catch {
      pathCandidate = pathCandidate.replace(/^https?:\/\/[^/?#]+/i, "");
    }
  } else if (pathCandidate.startsWith("//")) {
    try {
      pathCandidate = new URL(`https:${pathCandidate}`).pathname;
    } catch {
      pathCandidate = pathCandidate.replace(/^\/\/[^/?#]+/, "");
    }
  }

  pathCandidate = pathCandidate.split(/[?#]/)[0];

  if (pathCandidate.includes("/")) {
    const segments = pathCandidate
      .split("/")
      .map((segment) => segment.trim())
      .filter(Boolean);
    return segments[segments.length - 1] ?? "";
  }

  return pathCandidate;
}

function findMatchingHeader(
  headers: string[],
  aliases: readonly string[],
  usedHeaders: Set<string>
): string {
  const normalizedEntries = headers.map((header) => ({
    raw: header,
    norm: normalizeHeaderKey(header),
  }));

  for (const alias of aliases) {
    const target = normalizeHeaderKey(alias);
    const match = normalizedEntries.find(
      (entry) => entry.norm === target && !usedHeaders.has(entry.raw)
    );
    if (match) {
      usedHeaders.add(match.raw);
      return match.raw;
    }
  }

  return "";
}

export function autoDetectMapping(headers: string[]): {
  mapping: ColumnMapping;
  isWooCommerceDetected: boolean;
} {
  const used = new Set<string>();

  const type = findMatchingHeader(
    headers,
    ["type", "product type", "woo type", "row type"],
    used
  );
  const sku = findMatchingHeader(
    headers,
    [
      "sku",
      "variant sku",
      "item sku",
      "item number",
      "part number",
      "product code",
      "item code",
      "model number",
      "mpn",
    ],
    used
  );
  const title = findMatchingHeader(
    headers,
    [
      "name",
      "title",
      "product title",
      "product name",
      "item name",
      "item title",
    ],
    used
  );
  const published = findMatchingHeader(
    headers,
    [
      "published",
      "published on online store",
      "product online",
      "status",
      "is published",
      "active",
    ],
    used
  );
  const description = findMatchingHeader(
    headers,
    [
      "description",
      "body (html)",
      "body html",
      "body",
      "long description",
      "product description",
      "details",
    ],
    used
  );
  const shortDescription = findMatchingHeader(
    headers,
    ["short description", "summary", "excerpt", "subtitle"],
    used
  );

  // Detect Regular/Selling Price, Sale Price (WooCommerce), and Compare At Price / MSRP (Distributor)
  let regularPrice = findMatchingHeader(
    headers,
    [
      "regular price",
      "price",
      "variant price",
      "unit price",
      "selling price",
      "wholesale price",
    ],
    used
  );

  const salePrice = findMatchingHeader(
    headers,
    [
      "sale price",
      "special price",
      "discount price",
      "promo price",
      "offer price",
    ],
    used
  );

  let compareAtPrice = findMatchingHeader(
    headers,
    [
      "compare at price",
      "compare-at price",
      "variant compare at price",
      "compare at",
      "msrp",
      "msrp price",
      "list price",
      "retail price",
      "rrp",
      "srp",
    ],
    used
  );

  if (!regularPrice && !salePrice && compareAtPrice) {
    regularPrice = compareAtPrice;
    compareAtPrice = "";
  }

  const categories = findMatchingHeader(
    headers,
    [
      "categories",
      "category",
      "product category",
      "department",
      "collection",
      "collections",
    ],
    used
  );
  const tags = findMatchingHeader(
    headers,
    ["tags", "tag", "keywords", "labels"],
    used
  );
  const images = findMatchingHeader(
    headers,
    [
      "images",
      "image",
      "image src",
      "product image url",
      "image url",
      "image urls",
      "base image",
      "photo",
      "photo url",
      "picture",
      "thumbnail",
      "media",
    ],
    used
  );
  const parent = findMatchingHeader(
    headers,
    ["parent", "parent sku", "parent id", "group", "group id", "style code"],
    used
  );
  const inventoryQty = findMatchingHeader(
    headers,
    [
      "stock",
      "variant inventory qty",
      "inventory quantity",
      "inventory qty",
      "inventory",
      "qty",
      "quantity",
      "stock quantity",
      "on hand",
      "available",
    ],
    used
  );
  const vendor = findMatchingHeader(
    headers,
    ["vendor", "brand", "manufacturer", "supplier", "maker"],
    used
  );
  const handle = findMatchingHeader(
    headers,
    [
      "handle",
      "url handle",
      "url key",
      "slug",
      "url slug",
      "permalink",
      "product slug",
    ],
    used
  );

  const option1Name = findMatchingHeader(
    headers,
    ["attribute 1 name", "option1 name", "option 1 name"],
    used
  );
  const option1Value = findMatchingHeader(
    headers,
    [
      "attribute 1 value(s)",
      "attribute 1 values",
      "attribute 1 value",
      "option1 value",
      "option 1 value",
      "size",
    ],
    used
  );
  const option2Name = findMatchingHeader(
    headers,
    ["attribute 2 name", "option2 name", "option 2 name"],
    used
  );
  const option2Value = findMatchingHeader(
    headers,
    [
      "attribute 2 value(s)",
      "attribute 2 values",
      "attribute 2 value",
      "option2 value",
      "option 2 value",
      "color",
      "colour",
    ],
    used
  );
  const option3Name = findMatchingHeader(
    headers,
    ["attribute 3 name", "option3 name", "option 3 name"],
    used
  );
  const option3Value = findMatchingHeader(
    headers,
    [
      "attribute 3 value(s)",
      "attribute 3 values",
      "attribute 3 value",
      "option3 value",
      "option 3 value",
      "material",
      "finish",
      "style",
    ],
    used
  );

  const normalizedSet = new Set(headers.map(normalizeHeaderKey));
  const hasType = normalizedSet.has("type");
  const hasWooCompanion =
    normalizedSet.has("regular price") ||
    normalizedSet.has("parent") ||
    normalizedSet.has("attribute 1 name") ||
    normalizedSet.has("attribute 1 value(s)");

  return {
    mapping: {
      type,
      sku,
      title,
      published,
      description,
      shortDescription,
      regularPrice,
      salePrice,
      compareAtPrice,
      categories,
      tags,
      images,
      parent,
      inventoryQty,
      vendor,
      handle,
      option1Name,
      option1Value,
      option2Name,
      option2Value,
      option3Name,
      option3Value,
    },
    isWooCommerceDetected: hasType && hasWooCompanion,
  };
}

const KNOWN_SHORTCODE_REGEX =
  /\[\/?(?:vc_[a-z0-9_-]+|et_pb_[a-z0-9_-]+|elementor-template|elementor_[a-z0-9_-]+|fusion_[a-z0-9_-]+|av_[a-z0-9_-]+|wpb_[a-z0-9_-]+|fl_builder_[a-z0-9_-]+|woocommerce_[a-z0-9_-]+|su_[a-z0-9_-]+|rev_slider(?:_vc)?|contact-form-7|caption|gallery|playlist|audio|video|embed)(?:\s[^\]]*)?\s*\/?\]/gi;

const GENERIC_ATTR_SHORTCODE_REGEX =
  /\[[a-z][a-z0-9_-]*\s+[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s\]]+)[^\]]*\/?\]/gi;

const GENERIC_CLOSING_SHORTCODE_REGEX = /\[\/([a-z][a-z0-9_-]+)\]/gi;

const SCRIPT_STYLE_REGEX =
  /<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi;

const BUILDER_WRAPPER_ATTR_REGEX =
  /(?:class|id|data-elementor-[a-z-]+)\s*=\s*["'][^"']*(?:elementor|vc_|wpb_|et_pb_)[^"']*["']/i;

const EMPTY_WRAPPER_REGEX = /<(div|span|section)\b[^>]*>\s*<\/\1>/gi;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function unwrapBuilderWrapperElements(html: string): {
  html: string;
  unwrappedCount: number;
} {
  const tagTokenRegex = /<(\/?)(div|section)\b([^>]*)>/gi;
  const stacks: Record<"div" | "section", boolean[]> = {
    div: [],
    section: [],
  };
  let unwrappedCount = 0;

  const result = html.replace(
    tagTokenRegex,
    (fullMatch, slash: string, rawTagName: string, attrs: string) => {
      const tagName = rawTagName.toLowerCase() as "div" | "section";
      const stack = stacks[tagName];

      if (slash === "/") {
        const shouldStrip = stack.pop();
        return shouldStrip ? "" : fullMatch;
      }

      const isSelfClosing = attrs.trim().endsWith("/");
      const isBuilderWrapper = BUILDER_WRAPPER_ATTR_REGEX.test(attrs);

      if (isBuilderWrapper) {
        unwrappedCount += 1;
        if (!isSelfClosing) {
          stack.push(true);
        }
        return "";
      }

      if (!isSelfClosing) {
        stack.push(false);
      }
      return fullMatch;
    }
  );

  return { html: result, unwrappedCount };
}

export function cleanWooHtml(raw: string): {
  cleaned: string;
  strippedCount: number;
} {
  if (!raw) {
    return { cleaned: "", strippedCount: 0 };
  }

  let working = raw;
  let strippedCount = 0;

  working = working.replace(SCRIPT_STYLE_REGEX, () => {
    strippedCount += 1;
    return "";
  });

  working = working.replace(KNOWN_SHORTCODE_REGEX, () => {
    strippedCount += 1;
    return "";
  });

  working = working.replace(GENERIC_ATTR_SHORTCODE_REGEX, () => {
    strippedCount += 1;
    return "";
  });

  // Collect any remaining closing shortcode tags so we strip their paired opening tags too (e.g. [custom_box]...[/custom_box])
  const closingShortcodeNames = new Set<string>();
  working = working.replace(GENERIC_CLOSING_SHORTCODE_REGEX, (_match, name: string) => {
    closingShortcodeNames.add(name.toLowerCase());
    strippedCount += 1;
    return "";
  });

  for (const name of closingShortcodeNames) {
    const openRegex = new RegExp(
      `\\[${escapeRegExp(name)}(?:\\s[^\\]]*)?\\s*\\/?\\]`,
      "gi"
    );
    working = working.replace(openRegex, () => {
      strippedCount += 1;
      return "";
    });
  }

  const unwrapped = unwrapBuilderWrapperElements(working);
  working = unwrapped.html;
  strippedCount += unwrapped.unwrappedCount;

  // Strip empty wrapper elements iteratively
  let prev = "";
  while (prev !== working) {
    prev = working;
    working = working.replace(EMPTY_WRAPPER_REGEX, "");
  }

  const cleaned = working
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { cleaned, strippedCount };
}

function parsePriceValue(raw: string): number | null {
  if (!raw || raw.trim() === "") {
    return null;
  }

  let s = replaceSmartQuotes(raw).trim();
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    s = s.slice(1, -1).trim();
  }

  s = s
    .replace(/[$€£¥₹\s]/g, "")
    .replace(/^(USD|EUR|GBP|CAD|AUD|INR)/i, "")
    .replace(/(USD|EUR|GBP|CAD|AUD|INR)$/i, "");

  if (s.includes(",") && s.includes(".")) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
      // European format: 1.234,56
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      // US format: 1,234.56
      s = s.replace(/,/g, "");
    }
  } else if (s.includes(",")) {
    const parts = s.split(",");
    if (parts.length === 2 && parts[1].length >= 1 && parts[1].length <= 2) {
      s = `${parts[0]}.${parts[1]}`;
    } else if (
      parts.length > 1 &&
      parts.slice(1).every((segment) => segment.length === 3)
    ) {
      s = s.replace(/,/g, "");
    } else {
      s = s.replace(",", ".");
    }
  }

  if (!/^-?\d+(\.\d+)?$/.test(s)) {
    return null;
  }

  const parsed = Number.parseFloat(s);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return parsed;
}

function formatPrice(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2);
}

function parseInventoryQty(raw: string): number | null {
  if (!raw || raw.trim() === "") {
    return null;
  }
  const cleaned = raw.trim().replace(/,/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }
  const num = Number.parseFloat(cleaned);
  if (!Number.isFinite(num)) {
    return null;
  }
  return Math.max(0, Math.round(num));
}

function parsePublishedStatus(raw: string): {
  published: "TRUE" | "FALSE";
  status: "active" | "draft" | "archived";
} {
  const norm = raw.trim().toLowerCase();
  if (norm === "trash" || norm === "trashed" || norm === "archived") {
    return { published: "FALSE", status: "archived" };
  }
  // In WooCommerce CSV exports: 1 = published, 0 = private, -1 = draft
  if (
    norm === "-1" ||
    norm === "0" ||
    norm === "false" ||
    norm === "no" ||
    norm === "draft" ||
    norm === "private" ||
    norm === "pending" ||
    norm === "unpublished"
  ) {
    return { published: "FALSE", status: "draft" };
  }
  return { published: "TRUE", status: "active" };
}

function parseWooTypeTokens(rawType: string): Set<string> {
  return new Set(
    rawType
      .split(",")
      .map((token) => token.trim().toLowerCase())
      .filter(Boolean)
  );
}

function isVariableParentType(tokens: Set<string>): boolean {
  return tokens.has("variable") || tokens.has("variable-subscription");
}

function isVariationType(tokens: Set<string>): boolean {
  return tokens.has("variation") || tokens.has("subscription_variation");
}

function parseWeightToGrams(raw: string, unitHeader: string): string {
  const trimmed = raw.trim().replace(/,/g, "");
  if (!trimmed) return "0";
  const match = trimmed.match(/^(-?\d*(?:\.\d+)?)\s*(kg|g|grams|lb|lbs|oz)?$/i);
  if (!match || !match[1]) return "0";
  const numeric = Number.parseFloat(match[1]);
  if (!Number.isFinite(numeric) || numeric <= 0) return "0";

  const inlineUnit = (match[2] ?? "").toLowerCase();
  const headerLower = unitHeader.toLowerCase();
  let multiplier = 1;
  if (inlineUnit === "kg" || (!inlineUnit && headerLower.includes("(kg)"))) {
    multiplier = 1000;
  } else if (
    inlineUnit === "lb" ||
    inlineUnit === "lbs" ||
    (!inlineUnit && (headerLower.includes("(lbs)") || headerLower.includes("(lb)")))
  ) {
    multiplier = 453.59237;
  } else if (inlineUnit === "oz" || (!inlineUnit && headerLower.includes("(oz)"))) {
    multiplier = 28.34952;
  }

  return String(Math.round(numeric * multiplier));
}

function parseBackordersPolicy(raw: string): "deny" | "continue" {
  const norm = raw.trim().toLowerCase();
  if (norm === "1" || norm === "yes" || norm === "true" || norm === "notify" || norm === "continue") {
    return "continue";
  }
  return "deny";
}

function parseTaxableFlag(raw: string): "TRUE" | "FALSE" {
  const norm = raw.trim().toLowerCase();
  if (norm === "none" || norm === "0" || norm === "false" || norm === "no" || norm === "exempt") {
    return "FALSE";
  }
  return "TRUE";
}

interface ExtractedImages {
  urls: string[];
  upgradedProtocolRelativeCount: number;
  skippedInvalidUrls: string[];
}

function extractImageUrls(raw: string): ExtractedImages {
  if (!raw || raw.trim() === "") {
    return {
      urls: [],
      upgradedProtocolRelativeCount: 0,
      skippedInvalidUrls: [],
    };
  }

  const urls: string[] = [];
  const skippedInvalidUrls: string[] = [];
  let upgradedProtocolRelativeCount = 0;

  // Only split on commas when followed by the start of another URL, preserving commas inside CDN transform paths (e.g., Cloudinary w_800,h_800)
  const segments = raw
    .split(/[\n|]/)
    .flatMap((part) => part.split(/,\s*(?=(?:https?:\/\/|\/\/|\/))/i));

  for (const segment of segments) {
    const trimmed = segment.trim().replace(/,+$/, "").trim();
    if (!trimmed) continue;

    if (/^https?:\/\/[^/\s]+\S*/i.test(trimmed)) {
      urls.push(trimmed.replace(/ /g, "%20"));
    } else if (/^\/\/[^/\s]+\S*/.test(trimmed)) {
      urls.push(`https:${trimmed.replace(/ /g, "%20")}`);
      upgradedProtocolRelativeCount += 1;
    } else {
      skippedInvalidUrls.push(trimmed);
    }
  }

  return {
    urls,
    upgradedProtocolRelativeCount,
    skippedInvalidUrls,
  };
}

function extractPrimaryCategory(rawCategories: string): string {
  if (!rawCategories || rawCategories.trim() === "") {
    return "";
  }
  const first = rawCategories.split(",")[0]?.trim() ?? "";
  return first;
}

const SHOPIFY_MAX_VARIANTS_PER_PRODUCT = 2048;
const SHOPIFY_MAX_MEDIA_PER_PRODUCT = 250;
const SHOPIFY_MAX_IMAGE_ALT_LENGTH = 512;
const SHOPIFY_MAX_TAGS_PER_PRODUCT = 250;
const SHOPIFY_MAX_TAG_LENGTH = 255;

interface NormalizedTagsResult {
  tags: string;
  droppedOverflowCount: number;
  truncatedTagCount: number;
}

function normalizeTags(rawTags: string): NormalizedTagsResult {
  if (!rawTags || rawTags.trim() === "") {
    return { tags: "", droppedOverflowCount: 0, truncatedTagCount: 0 };
  }
  const seen = new Set<string>();
  const tags: string[] = [];
  let droppedOverflowCount = 0;
  let truncatedTagCount = 0;

  for (const part of rawTags.split(",")) {
    let trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.length > SHOPIFY_MAX_TAG_LENGTH) {
      trimmed = trimmed.slice(0, SHOPIFY_MAX_TAG_LENGTH).trim();
      truncatedTagCount += 1;
    }
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      if (tags.length >= SHOPIFY_MAX_TAGS_PER_PRODUCT) {
        droppedOverflowCount += 1;
        continue;
      }
      seen.add(key);
      tags.push(trimmed);
    }
  }

  return {
    tags: tags.join(", "),
    droppedOverflowCount,
    truncatedTagCount,
  };
}

function getCell(row: Record<string, string> | undefined, colName: string): string {
  if (!row || !colName) return "";
  return (row[colName] ?? "").trim();
}

function resolveFallbackOptionName(mappedValueHeader: string, index: number): string {
  if (!mappedValueHeader) {
    return `Option ${index}`;
  }
  const norm = normalizeHeaderKey(mappedValueHeader);
  if (
    norm.startsWith("attribute ") ||
    norm.startsWith("option")
  ) {
    return `Option ${index}`;
  }
  return mappedValueHeader.trim();
}

interface IndexedInputRow {
  row: Record<string, string>;
  rowIndex: number; // 1-based data row index
}

interface ExtraImageCell {
  raw: string;
  rowIndex: number;
}

interface ProductGroup {
  parentRow?: IndexedInputRow;
  variants: IndexedInputRow[];
  extraImageCells: ExtraImageCell[];
  fallbackParentKey?: string;
}

function buildEmptyShopifyRow(headers: string[]): ShopifyProductRow {
  const record: ShopifyProductRow = {};
  for (const header of headers) {
    record[header] = "";
  }
  return record;
}

export function convertToShopifyProducts(
  table: ParsedTable,
  mapping: ColumnMapping,
  options: ConversionOptions
): ConversionResult {
  const { isWooCommerceDetected } = autoDetectMapping(table.headers);
  const outputHeaders = options.stripImageColumns
    ? [...SHOPIFY_HEADERS_NO_IMAGES]
    : [...SHOPIFY_HEADERS];

  const warnings: MigrationWarning[] = [];
  let warningSeq = 0;

  const pushWarning = (
    warning: Omit<MigrationWarning, "id">
  ): void => {
    warningSeq += 1;
    warnings.push({
      id: `warn-${warningSeq}`,
      ...warning,
    });
  };

  // Detect optional WooCommerce / Shopify / Magento metadata columns
  const idHeader =
    table.headers.find((h) => {
      const n = normalizeHeaderKey(h);
      return n === "id" || n === "product id" || n === "post id";
    }) ?? "";

  const weightHeader =
    table.headers.find((h) => {
      const n = normalizeHeaderKey(h);
      return (
        n === "variant grams" ||
        n === "weight value (grams)" ||
        n === "weight (g)" ||
        n === "weight (kg)" ||
        n === "weight (lbs)" ||
        n === "weight (lb)" ||
        n === "weight (oz)" ||
        n === "weight"
      );
    }) ?? "";

  const backordersHeader =
    table.headers.find((h) => {
      const n = normalizeHeaderKey(h);
      return (
        n === "backorders allowed?" ||
        n === "backorders allowed" ||
        n === "allow backorders" ||
        n === "variant inventory policy" ||
        n === "continue selling when out of stock"
      );
    }) ?? "";

  const taxStatusHeader =
    table.headers.find((h) => {
      const n = normalizeHeaderKey(h);
      return (
        n === "tax status" ||
        n === "variant taxable" ||
        n === "charge tax"
      );
    }) ?? "";

  const requiresShippingHeader =
    table.headers.find((h) => {
      const n = normalizeHeaderKey(h);
      return n === "variant requires shipping" || n === "requires shipping";
    }) ?? "";

  const indexedRows: IndexedInputRow[] = table.rows.map((row, idx) => ({
    row,
    rowIndex: idx + 1,
  }));

  const hasWooTypes =
    mapping.type !== "" &&
    indexedRows.some((item) => {
      const tokens = parseWooTypeTokens(getCell(item.row, mapping.type));
      return isVariableParentType(tokens) || isVariationType(tokens);
    });

  const groups: ProductGroup[] = [];

  if (hasWooTypes) {
    const parentLookup = new Map<string, ProductGroup>();
    const parentNameLookup = new Map<string, ProductGroup>();
    const orphanLookup = new Map<string, ProductGroup>();

    // Pass 1: Register simple products and variable parents in sheet order
    for (const item of indexedRows) {
      const typeTokens = parseWooTypeTokens(getCell(item.row, mapping.type));

      if (isVariableParentType(typeTokens)) {
        const group: ProductGroup = {
          parentRow: item,
          variants: [],
          extraImageCells: [],
        };
        groups.push(group);

        const parentSku = getCell(item.row, mapping.sku);
        if (parentSku) {
          parentLookup.set(parentSku.toLowerCase(), group);
        }

        const parentId = getCell(item.row, idHeader);
        if (parentId) {
          parentLookup.set(parentId.toLowerCase(), group);
          parentLookup.set(`id:${parentId.toLowerCase()}`, group);
        }

        // Fallback index by parent Name / slug for exports where variations reference parent title
        const parentName = getCell(item.row, mapping.title);
        if (parentName) {
          const normName = parentName.toLowerCase();
          if (!parentNameLookup.has(normName)) {
            parentNameLookup.set(normName, group);
          }
          const slugName = slugifyHandle(parentName);
          if (!parentNameLookup.has(slugName)) {
            parentNameLookup.set(slugName, group);
          }
        }
      } else if (!isVariationType(typeTokens)) {
        groups.push({
          variants: [item],
          extraImageCells: [],
        });
      }
    }

    // Pass 2: Attach variation rows to their parent variable products
    for (const item of indexedRows) {
      const typeTokens = parseWooTypeTokens(getCell(item.row, mapping.type));
      if (!isVariationType(typeTokens)) {
        continue;
      }

      const rawParent = getCell(item.row, mapping.parent);
      const normParent = rawParent.toLowerCase();
      const strippedIdParent = normParent.startsWith("id:")
        ? normParent.slice(3).trim()
        : normParent;

      const matchedGroup =
        (normParent ? parentLookup.get(normParent) : undefined) ??
        (strippedIdParent ? parentLookup.get(strippedIdParent) : undefined) ??
        (normParent ? parentNameLookup.get(normParent) : undefined) ??
        (rawParent ? parentNameLookup.get(slugifyHandle(rawParent)) : undefined);

      if (matchedGroup) {
        matchedGroup.variants.push(item);
      } else {
        const sku = getCell(item.row, mapping.sku);
        pushWarning({
          rowIndex: item.rowIndex,
          ...(sku ? { sku } : {}),
          code: "ORPHAN_VARIATION",
          message: rawParent
            ? `Variation on row ${item.rowIndex} references unknown parent "${rawParent}"; converted as standalone product.`
            : `Variation on row ${item.rowIndex} has no Parent value; converted as standalone product.`,
        });

        const orphanKey = normParent || `__orphan_${item.rowIndex}`;
        const existingOrphan = orphanLookup.get(orphanKey);
        if (existingOrphan) {
          existingOrphan.variants.push(item);
        } else {
          const orphanGroup: ProductGroup = {
            variants: [item],
            extraImageCells: [],
            fallbackParentKey: rawParent || undefined,
          };
          orphanLookup.set(orphanKey, orphanGroup);
          groups.push(orphanGroup);
        }
      }
    }

    // Ensure any variable parent with zero variations is still represented cleanly
    for (const group of groups) {
      if (group.parentRow && group.variants.length === 0) {
        const pSku = getCell(group.parentRow.row, mapping.sku);
        const pTitle = getCell(group.parentRow.row, mapping.title);
        pushWarning({
          rowIndex: group.parentRow.rowIndex,
          ...(pSku ? { sku: pSku } : {}),
          code: "GENERAL",
          message: `Variable parent "${pTitle || pSku || `Row ${group.parentRow.rowIndex}`}" had no variation rows; converted as standalone product.`,
        });
        group.variants.push(group.parentRow);
      }
    }
  } else {
    // Generic / distributor / Shopify sheet mode: group by mapped parent, handle, or identical title with options
    const groupByKey = new Map<string, ProductGroup>();

    for (const item of indexedRows) {
      const parentVal = getCell(item.row, mapping.parent);
      const handleVal = getCell(item.row, mapping.handle);
      const titleVal = getCell(item.row, mapping.title);
      const skuVal = getCell(item.row, mapping.sku);
      const priceVal =
        getCell(item.row, mapping.regularPrice) ||
        getCell(item.row, mapping.salePrice) ||
        getCell(item.row, mapping.compareAtPrice);
      const imgVal = getCell(item.row, mapping.images);
      const hasAnyOption =
        getCell(item.row, mapping.option1Value) !== "" ||
        getCell(item.row, mapping.option2Value) !== "" ||
        getCell(item.row, mapping.option3Value) !== "";

      let groupKey = "";
      if (parentVal) {
        groupKey = `parent:${parentVal.toLowerCase()}`;
      } else if (handleVal) {
        const extractedHandle = extractSlugFromHandleOrUrl(handleVal);
        if (extractedHandle) {
          groupKey = `handle:${slugifyHandle(extractedHandle)}`;
        }
      } else if (titleVal && hasAnyOption) {
        groupKey = `title:${titleVal.toLowerCase()}`;
      }

      if (groupKey && groupByKey.has(groupKey)) {
        const existing = groupByKey.get(groupKey);
        if (existing) {
          // Detect Shopify-style image-only continuation rows (Handle + Image Src only, no variant fields)
          const isImageOnlyContinuation =
            Boolean(imgVal) &&
            !titleVal &&
            !skuVal &&
            !priceVal &&
            !hasAnyOption;

          if (isImageOnlyContinuation) {
            existing.extraImageCells.push({
              raw: imgVal,
              rowIndex: item.rowIndex,
            });
          } else {
            existing.variants.push(item);
          }
        }
      } else {
        const group: ProductGroup = {
          variants: [item],
          extraImageCells: [],
        };
        groups.push(group);
        if (groupKey) {
          groupByKey.set(groupKey, group);
        }
      }
    }
  }

  const outputRows: ShopifyProductRow[] = [];
  const redirectSeeds: ProductRedirectSeed[] = [];
  const usedHandles = new Set<string>();
  const usedSkus = new Set<string>();
  let totalVariants = 0;
  let extraImageRows = 0;

  const findFirstGroupCell = (
    parentRow: Record<string, string> | undefined,
    variants: IndexedInputRow[],
    colName: string
  ): string => {
    const fromParent = getCell(parentRow, colName);
    if (fromParent) return fromParent;
    for (const v of variants) {
      const val = getCell(v.row, colName);
      if (val) return val;
    }
    return "";
  };

  for (const group of groups) {
    if (group.variants.length === 0) {
      continue;
    }

    const parentRow = group.parentRow?.row;
    const firstVariant = group.variants[0];
    const primarySourceRow = parentRow ?? firstVariant.row;
    const primaryRowIndex = group.parentRow?.rowIndex ?? firstVariant.rowIndex;

    // Resolve Title
    let title = findFirstGroupCell(parentRow, group.variants, mapping.title);
    const parentSku = getCell(parentRow, mapping.sku);
    const firstSku = getCell(firstVariant.row, mapping.sku);
    const primarySku = parentSku || firstSku;

    if (!title) {
      title = group.fallbackParentKey || primarySku || `Product ${primaryRowIndex}`;
      pushWarning({
        rowIndex: primaryRowIndex,
        ...(primarySku ? { sku: primarySku } : {}),
        code: "MISSING_TITLE",
        message: `Missing product title on row ${primaryRowIndex}; defaulted to "${title}".`,
      });
    }

    // Resolve Handle & disambiguate collisions
    const explicitHandle = extractSlugFromHandleOrUrl(
      findFirstGroupCell(parentRow, group.variants, mapping.handle)
    );
    const baseSlug = slugifyHandle(explicitHandle || title || primarySku);
    let uniqueHandle = baseSlug;

    if (usedHandles.has(uniqueHandle)) {
      let suffix = 2;
      while (usedHandles.has(`${baseSlug}-${suffix}`)) {
        suffix += 1;
      }
      uniqueHandle = `${baseSlug}-${suffix}`;
      pushWarning({
        rowIndex: primaryRowIndex,
        ...(primarySku ? { sku: primarySku } : {}),
        handle: uniqueHandle,
        code: "DUPLICATE_HANDLE",
        message: `Duplicate handle "${baseSlug}" on row ${primaryRowIndex}; renamed to "${uniqueHandle}".`,
      });
    }
    usedHandles.add(uniqueHandle);

    redirectSeeds.push({
      title,
      oldSlug: baseSlug,
      shopifyHandle: uniqueHandle,
      ...(primarySku ? { sku: primarySku } : {}),
    });

    // Resolve Body (HTML) with shortcode cleanup
    const rawBody =
      findFirstGroupCell(parentRow, group.variants, mapping.description) ||
      findFirstGroupCell(parentRow, group.variants, mapping.shortDescription);

    let bodyHtml = rawBody;
    if (options.cleanShortcodes && rawBody) {
      const cleanedResult = cleanWooHtml(rawBody);
      bodyHtml = cleanedResult.cleaned;
      if (cleanedResult.strippedCount > 0) {
        pushWarning({
          rowIndex: primaryRowIndex,
          ...(primarySku ? { sku: primarySku } : {}),
          handle: uniqueHandle,
          code: "STRIPPED_SHORTCODE",
          message: `Stripped ${cleanedResult.strippedCount} shortcode/builder tag(s) from "${title}".`,
        });
      }
    }

    // Resolve Vendor, Type, Tags, Published, Status
    const vendor =
      findFirstGroupCell(parentRow, group.variants, mapping.vendor) ||
      options.defaultVendor.trim();

    const productType = extractPrimaryCategory(
      findFirstGroupCell(parentRow, group.variants, mapping.categories)
    );

    const normalizedTags = normalizeTags(
      findFirstGroupCell(parentRow, group.variants, mapping.tags)
    );
    const tags = normalizedTags.tags;
    if (normalizedTags.truncatedTagCount > 0) {
      pushWarning({
        rowIndex: primaryRowIndex,
        ...(primarySku ? { sku: primarySku } : {}),
        handle: uniqueHandle,
        code: "GENERAL",
        message: `Truncated ${normalizedTags.truncatedTagCount} tag(s) on "${title}" to Shopify's ${SHOPIFY_MAX_TAG_LENGTH}-character tag limit.`,
      });
    }
    if (normalizedTags.droppedOverflowCount > 0) {
      pushWarning({
        rowIndex: primaryRowIndex,
        ...(primarySku ? { sku: primarySku } : {}),
        handle: uniqueHandle,
        code: "GENERAL",
        message: `Dropped ${normalizedTags.droppedOverflowCount} overflow tag(s) on "${title}" to stay within Shopify's ${SHOPIFY_MAX_TAGS_PER_PRODUCT}-tag product limit.`,
      });
    }

    const publishedRaw =
      getCell(parentRow, mapping.published) ||
      getCell(firstVariant.row, mapping.published);
    const parsedPub = parsePublishedStatus(publishedRaw);
    let published = parsedPub.published;
    let status = parsedPub.status;

    const productTypeTokens = parseWooTypeTokens(
      getCell(parentRow, mapping.type) || getCell(firstVariant.row, mapping.type)
    );
    if (productTypeTokens.has("grouped")) {
      published = "FALSE";
      status = "draft";
      pushWarning({
        rowIndex: primaryRowIndex,
        ...(primarySku ? { sku: primarySku } : {}),
        handle: uniqueHandle,
        code: "GENERAL",
        message: `WooCommerce "grouped" product "${title}" set to draft—Shopify requires recreating grouped bundles with Shopify Bundles.`,
      });
    } else if (productTypeTokens.has("external")) {
      pushWarning({
        rowIndex: primaryRowIndex,
        ...(primarySku ? { sku: primarySku } : {}),
        handle: uniqueHandle,
        code: "GENERAL",
        message: `WooCommerce "external" affiliate product "${title}" converted as standard product; review external link behavior in Shopify.`,
      });
    }

    if (group.variants.length > SHOPIFY_MAX_VARIANTS_PER_PRODUCT) {
      pushWarning({
        rowIndex: primaryRowIndex,
        ...(primarySku ? { sku: primarySku } : {}),
        handle: uniqueHandle,
        code: "GENERAL",
        message: `"${title}" has ${group.variants.length} variants, exceeding Shopify's ${SHOPIFY_MAX_VARIANTS_PER_PRODUCT}-variant product limit.`,
      });
    }

    // Resolve & compact active Options left-to-right so Shopify never sees Option gaps (e.g. Option1 blank with Option2 populated)
    const isMultiVariant =
      Boolean(group.parentRow) || group.variants.length > 1;

    interface ActiveOptionSlot {
      name: string;
      valueCol: string;
    }

    const rawOptionSlots = [
      {
        index: 1,
        nameCol: mapping.option1Name,
        valueCol: mapping.option1Value,
      },
      {
        index: 2,
        nameCol: mapping.option2Name,
        valueCol: mapping.option2Value,
      },
      {
        index: 3,
        nameCol: mapping.option3Name,
        valueCol: mapping.option3Value,
      },
    ];

    const activeOptionSlots: ActiveOptionSlot[] = [];
    for (const slot of rawOptionSlots) {
      if (!slot.valueCol) continue;
      const hasAnyValue = group.variants.some(
        (v) => getCell(v.row, slot.valueCol) !== ""
      );
      if (!hasAnyValue) continue;
      const resolvedName =
        findFirstGroupCell(parentRow, group.variants, slot.nameCol) ||
        resolveFallbackOptionName(slot.valueCol, activeOptionSlots.length + 1);
      activeOptionSlots.push({
        name: resolvedName,
        valueCol: slot.valueCol,
      });
    }

    const useDefaultOption = !isMultiVariant && activeOptionSlots.length === 0;

    const opt1Name = useDefaultOption
      ? "Title"
      : activeOptionSlots[0]?.name ||
        findFirstGroupCell(parentRow, group.variants, mapping.option1Name) ||
        "Option 1";
    const opt2Name = activeOptionSlots[1]?.name ?? "";
    const opt3Name = activeOptionSlots[2]?.name ?? "";

    // Collect deduplicated ordered images (parent images first, then variant images, then folded image-only continuation rows)
    const productImages: string[] = [];
    const seenImages = new Set<string>();
    const addProductImage = (url: string): void => {
      if (!seenImages.has(url)) {
        seenImages.add(url);
        productImages.push(url);
      }
    };

    const collectImageCell = (
      raw: string,
      rowIndex: number,
      rowSku?: string
    ): string[] => {
      const extracted = extractImageUrls(raw);
      for (const url of extracted.urls) {
        addProductImage(url);
      }
      if (!options.stripImageColumns) {
        if (extracted.upgradedProtocolRelativeCount > 0) {
          pushWarning({
            rowIndex,
            ...(rowSku ? { sku: rowSku } : {}),
            handle: uniqueHandle,
            code: "INVALID_IMAGE_URL",
            message: `Upgraded ${extracted.upgradedProtocolRelativeCount} protocol-relative image URL(s) (//...) to https:// on row ${rowIndex} for Shopify compatibility.`,
          });
        }
        if (extracted.skippedInvalidUrls.length > 0) {
          const sample = extracted.skippedInvalidUrls[0];
          const extra =
            extracted.skippedInvalidUrls.length > 1
              ? ` (+${extracted.skippedInvalidUrls.length - 1} more)`
              : "";
          pushWarning({
            rowIndex,
            ...(rowSku ? { sku: rowSku } : {}),
            handle: uniqueHandle,
            code: "INVALID_IMAGE_URL",
            message: `Skipped non-HTTP image URL "${sample}"${extra} on row ${rowIndex}—Shopify CSV imports require full http:// or https:// URLs.`,
          });
        }
      }
      return extracted.urls;
    };

    if (group.parentRow) {
      collectImageCell(
        getCell(parentRow, mapping.images),
        group.parentRow.rowIndex,
        parentSku || undefined
      );
    }

    const variantSpecificImages: string[] = group.variants.map((variant) => {
      const variantSku = getCell(variant.row, mapping.sku) || primarySku;
      const urls = collectImageCell(
        getCell(variant.row, mapping.images),
        variant.rowIndex,
        variantSku || undefined
      );
      return urls[0] ?? "";
    });

    for (const extraCell of group.extraImageCells) {
      collectImageCell(
        extraCell.raw,
        extraCell.rowIndex,
        primarySku || undefined
      );
    }

    let imageAltText = title;
    if (
      !options.stripImageColumns &&
      productImages.length > 0 &&
      title.length > SHOPIFY_MAX_IMAGE_ALT_LENGTH
    ) {
      imageAltText = title.slice(0, SHOPIFY_MAX_IMAGE_ALT_LENGTH).trim();
      pushWarning({
        rowIndex: primaryRowIndex,
        ...(primarySku ? { sku: primarySku } : {}),
        handle: uniqueHandle,
        code: "GENERAL",
        message: `Truncated Image Alt Text on "${title.slice(0, 60)}..." to Shopify's ${SHOPIFY_MAX_IMAGE_ALT_LENGTH}-character limit.`,
      });
    }

    if (!options.stripImageColumns && productImages.length > SHOPIFY_MAX_MEDIA_PER_PRODUCT) {
      pushWarning({
        rowIndex: primaryRowIndex,
        ...(primarySku ? { sku: primarySku } : {}),
        handle: uniqueHandle,
        code: "GENERAL",
        message: `"${title}" has ${productImages.length} images; Shopify caps product media at ${SHOPIFY_MAX_MEDIA_PER_PRODUCT} and silently drops overflow.`,
      });
    }

    // Track emitted (Option1, Option2, Option3) combinations per product to prevent Shopify duplicate-variant rejections
    const seenVariantCombos = new Set<string>();

    // Emit Shopify variant rows
    for (let vIdx = 0; vIdx < group.variants.length; vIdx += 1) {
      const variant = group.variants[vIdx];
      const isFirstVariant = vIdx === 0;
      const outRow = buildEmptyShopifyRow(outputHeaders);

      outRow["Handle"] = uniqueHandle;

      // Shopify CSV Spec: Parent-level product metadata ONLY on first variant row
      if (isFirstVariant) {
        outRow["Title"] = title;
        outRow["Body (HTML)"] = bodyHtml;
        outRow["Vendor"] = vendor;
        outRow["Product Category"] = "";
        outRow["Type"] = productType;
        outRow["Tags"] = tags;
        outRow["Published"] = published;
        outRow["Status"] = status;
        outRow["Option1 Name"] = opt1Name;
        outRow["Option2 Name"] = opt2Name;
        outRow["Option3 Name"] = opt3Name;
      }

      // SKU handling (auto-fix missing SKUs with deterministic fallback)
      let sku = getCell(variant.row, mapping.sku);
      if (!sku) {
        const skuBase = (parentSku || uniqueHandle)
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") || "SKU";
        let seq = vIdx + 1;
        let candidate = `${skuBase}-${String(seq).padStart(2, "0")}`;
        while (usedSkus.has(candidate.toLowerCase())) {
          seq += 1;
          candidate = `${skuBase}-${String(seq).padStart(2, "0")}`;
        }
        sku = candidate;
        pushWarning({
          rowIndex: variant.rowIndex,
          sku,
          handle: uniqueHandle,
          code: "MISSING_SKU",
          message: `Missing SKU on row ${variant.rowIndex}; auto-generated "${sku}".`,
        });
      }
      usedSkus.add(sku.toLowerCase());
      outRow["Variant SKU"] = sku;

      // Option values on every variant row (auto-fill blank active options & deduplicate variant tuples per Shopify spec)
      if (useDefaultOption) {
        outRow["Option1 Value"] = "Default Title";
      } else {
        const resolvedValues: [string, string, string] = ["", "", ""];

        if (activeOptionSlots.length === 0) {
          resolvedValues[0] = `Variant ${vIdx + 1}`;
        } else {
          for (let sIdx = 0; sIdx < activeOptionSlots.length; sIdx += 1) {
            const slot = activeOptionSlots[sIdx];
            let val = getCell(variant.row, slot.valueCol);
            if (!val) {
              val = sIdx === 0 ? `Variant ${vIdx + 1}` : "Default";
              pushWarning({
                rowIndex: variant.rowIndex,
                sku,
                handle: uniqueHandle,
                code: "GENERAL",
                message: `Blank "${slot.name}" option value on row ${variant.rowIndex}; auto-filled "${val}" to prevent Shopify import rejection.`,
              });
            }
            resolvedValues[sIdx] = val;
          }
        }

        // Prevent duplicate (Option1, Option2, Option3) variant combinations under the same Handle
        const lastActiveSlotIdx = Math.max(0, activeOptionSlots.length - 1);
        const makeComboKey = (vals: [string, string, string]): string =>
          vals.map((v) => v.trim().toLowerCase()).join("\u0000");

        let comboKey = makeComboKey(resolvedValues);
        if (seenVariantCombos.has(comboKey)) {
          const originalTuple = resolvedValues.filter(Boolean).join(" / ");
          const baseVal = resolvedValues[lastActiveSlotIdx] || `Variant ${vIdx + 1}`;
          let disambiguated = `${baseVal} (${sku})`;
          resolvedValues[lastActiveSlotIdx] = disambiguated;
          comboKey = makeComboKey(resolvedValues);
          let dupSeq = 2;
          while (seenVariantCombos.has(comboKey)) {
            disambiguated = `${baseVal} (${sku}-${dupSeq})`;
            resolvedValues[lastActiveSlotIdx] = disambiguated;
            comboKey = makeComboKey(resolvedValues);
            dupSeq += 1;
          }
          pushWarning({
            rowIndex: variant.rowIndex,
            sku,
            handle: uniqueHandle,
            code: "GENERAL",
            message: `Duplicate variant option combination "${originalTuple}" on row ${variant.rowIndex}; disambiguated to "${resolvedValues.filter(Boolean).join(" / ")}".`,
          });
        }
        seenVariantCombos.add(comboKey);

        outRow["Option1 Value"] = resolvedValues[0];
        if (opt2Name) {
          outRow["Option2 Value"] = resolvedValues[1];
        }
        if (opt3Name) {
          outRow["Option3 Value"] = resolvedValues[2];
        }
      }

      // Inventory, weight, shipping, backorders & tax metadata (aligned with Shopify 2026 CSV spec)
      const qtyRaw =
        getCell(variant.row, mapping.inventoryQty) ||
        getCell(parentRow, mapping.inventoryQty);
      const parsedQty = parseInventoryQty(qtyRaw);

      const weightRaw =
        getCell(variant.row, weightHeader) || getCell(parentRow, weightHeader);
      const backordersRaw =
        getCell(variant.row, backordersHeader) ||
        getCell(parentRow, backordersHeader);
      const taxStatusRaw =
        getCell(variant.row, taxStatusHeader) ||
        getCell(parentRow, taxStatusHeader);
      const reqShipRaw =
        getCell(variant.row, requiresShippingHeader) ||
        getCell(parentRow, requiresShippingHeader);

      const variantTypeTokens = parseWooTypeTokens(
        getCell(variant.row, mapping.type)
      );
      const isDigitalOrVirtual =
        productTypeTokens.has("virtual") ||
        productTypeTokens.has("downloadable") ||
        variantTypeTokens.has("virtual") ||
        variantTypeTokens.has("downloadable");

      const reqShipNorm = reqShipRaw.trim().toLowerCase();
      const requiresShipping: "TRUE" | "FALSE" =
        isDigitalOrVirtual ||
        reqShipNorm === "false" ||
        reqShipNorm === "0" ||
        reqShipNorm === "no"
          ? "FALSE"
          : "TRUE";

      outRow["Variant Grams"] = parseWeightToGrams(weightRaw, weightHeader);
      outRow["Variant Inventory Tracker"] = parsedQty !== null ? "shopify" : "";
      outRow["Variant Inventory Qty"] =
        parsedQty !== null ? String(parsedQty) : "0";
      outRow["Variant Inventory Policy"] = parseBackordersPolicy(backordersRaw);
      outRow["Variant Fulfillment Service"] = "manual";
      outRow["Variant Requires Shipping"] = requiresShipping;
      outRow["Variant Taxable"] = parseTaxableFlag(taxStatusRaw);

      // Strict Pricing Rule (supports both WooCommerce Regular/Sale and Distributor Price/Compare At)
      const regRaw =
        getCell(variant.row, mapping.regularPrice) ||
        getCell(parentRow, mapping.regularPrice);
      const saleRaw =
        getCell(variant.row, mapping.salePrice) ||
        getCell(parentRow, mapping.salePrice);
      const compareAtRaw =
        getCell(variant.row, mapping.compareAtPrice) ||
        getCell(parentRow, mapping.compareAtPrice);

      const regPrice = parsePriceValue(regRaw);
      const salePrice = parsePriceValue(saleRaw);
      const compareAtPrice = parsePriceValue(compareAtRaw);
      let emittedInvalidPrice = false;

      if (regRaw !== "" && regPrice === null) {
        emittedInvalidPrice = true;
        pushWarning({
          rowIndex: variant.rowIndex,
          sku,
          handle: uniqueHandle,
          code: "INVALID_PRICE",
          message: `Invalid regular price "${regRaw}" on row ${variant.rowIndex}; auto-fixed.`,
        });
      }
      if (saleRaw !== "" && salePrice === null) {
        emittedInvalidPrice = true;
        pushWarning({
          rowIndex: variant.rowIndex,
          sku,
          handle: uniqueHandle,
          code: "INVALID_PRICE",
          message: `Invalid sale price "${saleRaw}" on row ${variant.rowIndex}; ignored.`,
        });
      }
      if (compareAtRaw !== "" && compareAtPrice === null) {
        emittedInvalidPrice = true;
        pushWarning({
          rowIndex: variant.rowIndex,
          sku,
          handle: uniqueHandle,
          code: "INVALID_PRICE",
          message: `Invalid compare-at price "${compareAtRaw}" on row ${variant.rowIndex}; ignored.`,
        });
      }

      if (salePrice !== null && regPrice !== null && salePrice < regPrice) {
        const finalCompareAt =
          compareAtPrice !== null && compareAtPrice > salePrice
            ? compareAtPrice
            : regPrice;
        outRow["Variant Price"] = formatPrice(salePrice);
        outRow["Variant Compare At Price"] = formatPrice(finalCompareAt);
      } else if (regPrice !== null) {
        if (salePrice !== null && salePrice >= regPrice) {
          pushWarning({
            rowIndex: variant.rowIndex,
            sku,
            handle: uniqueHandle,
            code: "INVALID_PRICE",
            message: `Ignored non-discounted sale price (${formatPrice(salePrice)} >= regular ${formatPrice(regPrice)}) on row ${variant.rowIndex}; kept regular price.`,
          });
        }
        outRow["Variant Price"] = formatPrice(regPrice);
        if (compareAtPrice !== null && compareAtPrice > regPrice) {
          outRow["Variant Compare At Price"] = formatPrice(compareAtPrice);
        } else {
          if (compareAtPrice !== null && compareAtPrice <= regPrice) {
            pushWarning({
              rowIndex: variant.rowIndex,
              sku,
              handle: uniqueHandle,
              code: "INVALID_PRICE",
              message: `Ignored compare-at price (${formatPrice(compareAtPrice)} <= price ${formatPrice(regPrice)}) on row ${variant.rowIndex}; left Compare At blank.`,
            });
          }
          outRow["Variant Compare At Price"] = "";
        }
      } else if (salePrice !== null) {
        outRow["Variant Price"] = formatPrice(salePrice);
        if (compareAtPrice !== null && compareAtPrice > salePrice) {
          outRow["Variant Compare At Price"] = formatPrice(compareAtPrice);
        } else {
          if (compareAtPrice !== null && compareAtPrice <= salePrice) {
            pushWarning({
              rowIndex: variant.rowIndex,
              sku,
              handle: uniqueHandle,
              code: "INVALID_PRICE",
              message: `Ignored compare-at price (${formatPrice(compareAtPrice)} <= price ${formatPrice(salePrice)}) on row ${variant.rowIndex}; left Compare At blank.`,
            });
          }
          outRow["Variant Compare At Price"] = "";
        }
      } else if (compareAtPrice !== null) {
        outRow["Variant Price"] = formatPrice(compareAtPrice);
        outRow["Variant Compare At Price"] = "";
      } else {
        outRow["Variant Price"] = "0.00";
        outRow["Variant Compare At Price"] = "";
        if (!emittedInvalidPrice) {
          pushWarning({
            rowIndex: variant.rowIndex,
            sku,
            handle: uniqueHandle,
            code: "INVALID_PRICE",
            message: `Missing price on row ${variant.rowIndex}; defaulted to 0.00.`,
          });
        }
      }

      // Images on variant rows (when not stripped)
      if (!options.stripImageColumns) {
        if (vIdx < productImages.length) {
          outRow["Image Src"] = productImages[vIdx];
          outRow["Image Position"] = String(vIdx + 1);
          outRow["Image Alt Text"] = isFirstVariant ? imageAltText : "";
        }
        if (isMultiVariant && variantSpecificImages[vIdx]) {
          outRow["Variant Image"] = variantSpecificImages[vIdx];
        }
      }

      // Suppress unused variable notice for primarySourceRow if needed
      void primarySourceRow;

      outputRows.push(outRow);
      totalVariants += 1;
    }

    // Extra Image-Only Rows when product has more images than variants
    if (!options.stripImageColumns && productImages.length > group.variants.length) {
      for (
        let imgIdx = group.variants.length;
        imgIdx < productImages.length;
        imgIdx += 1
      ) {
        const extraRow = buildEmptyShopifyRow(outputHeaders);
        extraRow["Handle"] = uniqueHandle;
        extraRow["Image Src"] = productImages[imgIdx];
        extraRow["Image Position"] = String(imgIdx + 1);
        outputRows.push(extraRow);
        extraImageRows += 1;
      }
    }
  }

  return {
    headers: outputHeaders,
    rows: outputRows,
    stats: {
      products: redirectSeeds.length,
      variants: totalVariants,
      extraImageRows,
      autoFixedWarnings: warnings.length,
      totalOutputRows: outputRows.length,
      inputRows: table.rows.length,
    },
    warnings,
    redirectSeeds,
    isWooCommerceDetected,
  };
}
