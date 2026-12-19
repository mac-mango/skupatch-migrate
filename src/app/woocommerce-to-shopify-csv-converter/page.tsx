import type { Metadata } from "next";
import {
  SeoLandingShell,
  type LandingFaqItem,
  type LandingFeatureItem,
} from "@/components/SeoLandingShell";

const TITLE =
  "WooCommerce & Supplier .xlsx to Shopify CSV Converter | SkuPatch Migrate";
const DESCRIPTION =
  "Convert WooCommerce product exports and supplier .xlsx spreadsheets into strict Shopify Product CSVs in your browser. Strips VC/Divi/Elementor shortcodes, maps 3-option variants, splits Cloudinary image galleries, and fixes sale pricing.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/woocommerce-to-shopify-csv-converter",
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "https://migrate.skupatch.com/woocommerce-to-shopify-csv-converter",
    siteName: "SkuPatch Migrate",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

const SPEC_PILLS = [
  ".csv / .xlsx / .xls",
  "3-Option Variants",
  "VC / Divi / Elementor Strip",
  "Strict Shopify CSV Spec",
] as const;

const FEATURES: readonly LandingFeatureItem[] = [
  {
    badge: "PARENT / VARIATION",
    title: "Strict parent inheritance without placeholder rows",
    problem:
      "WooCommerce exports emit a separate variable parent row plus child variation rows. Importing them raw into Shopify creates phantom SKUs or fails with duplicated parent metadata.",
    solution:
      "Links variations by Parent SKU or id:<parentId>, copies Title, Body (HTML), Tags, Type, Vendor, Published, and Status onto the first child variant only, blanks parent-only columns on subsequent rows, and drops the placeholder parent row.",
  },
  {
    badge: "3-OPTION VARIANTS",
    title: "3-attribute WooCommerce & flat supplier .xlsx compaction",
    problem:
      "Distributor spreadsheets often expose Color and Material without Size, or leave blank attribute cells ('Any Material') and duplicate option combinations that Shopify rejects.",
    solution:
      "Compacts active options left-to-right into contiguous Option1–Option3 slots, auto-fills blank active option cells with 'Default', and disambiguates duplicate option tuples under the same Handle with logged warnings.",
  },
  {
    badge: "SHORTCODE CLEANER",
    title: "Strip VC, Divi, and Elementor shortcodes cleanly",
    problem:
      "Legacy WooCommerce descriptions leak [vc_row], [et_pb_section], [elementor-template], and nested builder <div> wrappers directly onto Shopify product pages.",
    solution:
      "Strips Visual Composer, Divi, Elementor, and paired custom shortcodes plus builder wrapper tags using a tag-depth stack so inner semantic HTML (<p>, <ul>, <strong>, specs tables) remains intact.",
  },
  {
    badge: "IMAGES & CLOUDINARY",
    title: "Multi-image gallery splitting & safe re-import mode",
    problem:
      "Naive comma splitting breaks Cloudinary/Imgix transform URLs (w_800,h_800,c_fill), and re-importing product CSVs with image columns can wipe existing Shopify media.",
    solution:
      "Splits image lists only on URL boundaries, assigns sequential Image Position (1, 2, 3…) with Handle-only overflow image rows, and offers a 1-click Strip Image Columns toggle for safe re-imports.",
  },
  {
    badge: "PRICING & STATUS",
    title: "Sale vs. Compare At pricing, currency cleanup & drafts",
    problem:
      "Inverted sale prices (Sale >= Regular), trailing currency codes (28.50 USD), blank prices, or trashed rows (Published = -1) silently break storefront pricing or publish discontinued stock.",
    solution:
      "Maps Sale < Regular to Variant Price / Variant Compare At Price, supports distributor Price + MSRP/RRP columns, flags inverted or invalid prices, and maps Published = 0 to draft and -1 to archived.",
  },
  {
    badge: "CUSTOM .XLSX MAPPER",
    title: "SheetJS workbook parsing + 22-field column drawer",
    problem:
      "Supplier workbooks ship with blank cover tabs and arbitrary headers like Style Code, Item Code, RRP, or Photo URL that standard WooCommerce importers cannot read.",
    solution:
      "Auto-selects the first non-empty .xlsx/.xls worksheet in your browser, auto-maps common distributor headers, and lets you override all 22 Shopify target fields before downloading.",
  },
];

const FAQS: readonly LandingFaqItem[] = [
  {
    question:
      "How does SkuPatch Migrate handle WooCommerce variable and variation rows?",
    answer:
      "It groups child variation rows under their parent SKU or numeric/id:<ID> reference, generates one URL-safe Handle per product (with European accent transliteration), inherits Title, Body (HTML), Tags, Type, Vendor, Published, and Status onto the first variant row only, leaves those parent-level columns blank on subsequent variant rows per Shopify's CSV spec, and drops the variable parent placeholder row.",
  },
  {
    question:
      "Can I convert a flat distributor .xlsx or .xls file that is not from WooCommerce?",
    answer:
      "Yes. SheetJS reads the first non-empty worksheet in .xlsx or .xls files strictly in your browser. SkuPatch Migrate auto-detects common supplier headers (Style Code, SKU, Price, MSRP/RRP, Size, Color, Material, Qty, Image URL) and exposes a 22-field Column Mapping Drawer so you can map any column to Shopify fields.",
  },
  {
    question:
      "Will comma-separated Cloudinary or Imgix image URLs get corrupted during splitting?",
    answer:
      "No. The image parser splits on commas only when followed by a new URL prefix (http://, https://, //, or /), preserving commas inside transform parameters like w_800,h_800,c_fill. Products with more images than variants automatically receive Handle-only extra image rows with sequential Image Position values.",
  },
  {
    question: "How are Sale price and Compare At Price mapped to Shopify?",
    answer:
      "For WooCommerce files, if Sale price is strictly less than Regular price, Sale price maps to Variant Price and Regular price maps to Variant Compare At Price. If Sale price is blank or greater than or equal to Regular price, Regular price maps to Variant Price and Compare At is left blank (with an auto-fixed warning on inverted prices). For supplier files with Price + Compare At / MSRP / RRP, Compare At is populated whenever it exceeds Price.",
  },
  {
    question: "Does my product spreadsheet ever leave my browser?",
    answer:
      "No. All CSV/XLSX parsing, HTML cleaning, variant grouping, and CSV generation run 100% client-side in your browser using PapaParse and SheetJS with zero backend APIs or file uploads.",
  },
];

export default function WooCommerceToShopifyPage() {
  return (
    <SeoLandingShell
      currentPath="/woocommerce-to-shopify-csv-converter"
      eyebrow="Product Migration Spec"
      h1="WooCommerce & Supplier .xlsx to Shopify Product CSV Converter"
      lead="Convert messy WooCommerce exports and flat distributor spreadsheets into import-ready Shopify Product CSVs—strictly in your browser. Strips page-builder shortcodes, compacts 3-option variants, preserves Cloudinary image URLs, and validates sale vs. compare-at pricing before Shopify rejects your upload."
      ctaLabel="Open Product Migration Converter"
      ctaHref="/"
      specPills={SPEC_PILLS}
      features={FEATURES}
      faqs={FAQS}
      crossLinkLabel="Need 301 Redirects too?"
      crossLinkHref="/shopify-301-redirect-csv-generator"
    />
  );
}
