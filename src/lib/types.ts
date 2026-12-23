export interface ParsedTable {
  fileName: string;
  sheetName?: string;
  headers: string[];
  rows: Record<string, string>[];
  rowCount: number;
}

export interface ColumnMapping {
  type: string;
  sku: string;
  title: string;
  published: string;
  description: string;
  shortDescription: string;
  regularPrice: string;
  salePrice: string;
  compareAtPrice: string;
  categories: string;
  tags: string;
  images: string;
  parent: string;
  inventoryQty: string;
  vendor: string;
  handle: string;
  option1Name: string;
  option1Value: string;
  option2Name: string;
  option2Value: string;
  option3Name: string;
  option3Value: string;
}

export interface ConversionOptions {
  stripImageColumns: boolean;
  cleanShortcodes: boolean;
  defaultVendor: string;
}

export interface MigrationWarning {
  id: string;
  rowIndex: number;
  sku?: string;
  handle?: string;
  code:
    | "MISSING_SKU"
    | "INVALID_PRICE"
    | "INVALID_IMAGE_URL"
    | "STRIPPED_SHORTCODE"
    | "ORPHAN_VARIATION"
    | "DUPLICATE_HANDLE"
    | "MISSING_TITLE"
    | "GENERAL";
  message: string;
}

export interface ProductRedirectSeed {
  title: string;
  oldSlug: string;
  shopifyHandle: string;
  sku?: string;
}

export interface ConversionStats {
  products: number;
  variants: number;
  extraImageRows: number;
  autoFixedWarnings: number;
  totalOutputRows: number;
  inputRows: number;
}

export type ShopifyProductRow = Record<string, string>;

export interface ConversionResult {
  headers: string[];
  rows: ShopifyProductRow[];
  stats: ConversionStats;
  warnings: MigrationWarning[];
  redirectSeeds: ProductRedirectSeed[];
  isWooCommerceDetected: boolean;
}

export interface RedirectInputRow {
  from: string;
  to: string;
  sourceRow?: number;
}

export interface RedirectWarning {
  id: string;
  rowIndex: number;
  from: string;
  to: string;
  code:
    | "RESERVED_PATH"
    | "SELF_REDIRECT_DROPPED"
    | "DUPLICATE_REMOVED"
    | "INVALID_ROW"
    | "REDIRECT_CHAIN"
    | "REDIRECT_LOOP";
  message: string;
}

export interface RedirectOutputRow {
  from: string;
  to: string;
  hasReservedWarning: boolean;
  warningMessage?: string;
}

export interface RedirectStats {
  validRedirects: number;
  duplicatesRemoved: number;
  selfRedirectsDropped: number;
  chainsFlattened: number;
  loopsDropped: number;
  warnings: number;
}

export interface RedirectResult {
  rows: RedirectOutputRow[];
  stats: RedirectStats;
  warnings: RedirectWarning[];
}
