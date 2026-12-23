import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  exportToCsvString,
  parseCsvString,
  parseSpreadsheetFile,
} from "../fileParser";
import {
  SHOPIFY_HEADERS,
  SHOPIFY_HEADERS_NO_IMAGES,
  autoDetectMapping,
  cleanWooHtml,
  convertToShopifyProducts,
  slugifyHandle,
} from "../productConverter";
import {
  OLD_URL_PREFIX_PRESETS,
  SHOPIFY_REDIRECT_HEADERS,
  SHOPIFY_RESERVED_PREFIXES,
  buildRedirectsFromProducts,
  exportRedirectsCsv,
  extractRedirectsFromTable,
  normalizeRedirectPath,
  parseBulkRedirectPaste,
  processRedirects,
} from "../redirectEngine";
import { SAMPLE_WOO_FILENAME, getSampleWooTable } from "../sampleWooData";
import type { ColumnMapping, ConversionOptions, ParsedTable } from "../types";

const DEFAULT_OPTIONS: ConversionOptions = {
  stripImageColumns: false,
  cleanShortcodes: true,
  defaultVendor: "Nordic Atelier",
};

describe("Sample WooCommerce 12-row dataset & Shopify conversion", () => {
  it("converts the 12-row WooCommerce dataset into strict Shopify CSV structure", () => {
    const table = getSampleWooTable();
    expect(table.fileName).toBe(SAMPLE_WOO_FILENAME);
    expect(table.rowCount).toBe(12);
    expect(table.rows).toHaveLength(12);

    const { mapping, isWooCommerceDetected } = autoDetectMapping(table.headers);
    expect(isWooCommerceDetected).toBe(true);

    const result = convertToShopifyProducts(table, mapping, DEFAULT_OPTIONS);

    expect(result.isWooCommerceDetected).toBe(true);
    expect(result.headers).toEqual(SHOPIFY_HEADERS);
    expect(result.stats.inputRows).toBe(12);
    expect(result.stats.products).toBe(5);
    expect(result.stats.variants).toBe(10);
    expect(result.stats.extraImageRows).toBe(5);
    expect(result.stats.totalOutputRows).toBe(15);
    expect(result.stats.autoFixedWarnings).toBe(result.warnings.length);
    expect(result.stats.autoFixedWarnings).toBeGreaterThanOrEqual(4);
    expect(result.redirectSeeds).toHaveLength(5);

    // Parent variable placeholder rows must be dropped (not emitted as SKU MERINO-CREW or CANVAS-WKND)
    const emittedSkus = result.rows
      .map((r) => r["Variant SKU"])
      .filter(Boolean);
    expect(emittedSkus).not.toContain("MERINO-CREW");
    expect(emittedSkus).not.toContain("CANVAS-WKND");
    expect(emittedSkus).toContain("MERINO-CREW-S-CHR");
    expect(emittedSkus).toContain("CANVAS-WKND-45-OLV");

    // Check Merino variable product: 4 variants + 1 extra image row = 5 rows
    const merinoRows = result.rows.filter(
      (r) => r["Handle"] === "heavyweight-merino-crewneck-sweater"
    );
    expect(merinoRows).toHaveLength(5);

    // First child variant has full parent metadata populated
    const merinoFirst = merinoRows[0];
    expect(merinoFirst["Title"]).toBe("Heavyweight Merino Crewneck Sweater");
    expect(merinoFirst["Body (HTML)"]).toContain("19.5-micron");
    expect(merinoFirst["Body (HTML)"]).not.toContain("[vc_row]");
    expect(merinoFirst["Vendor"]).toBe("Nordic Atelier");
    expect(merinoFirst["Type"]).toBe("Apparel > Knitwear");
    expect(merinoFirst["Tags"]).toBe("merino, sweater, knitwear, winter");
    expect(merinoFirst["Published"]).toBe("TRUE");
    expect(merinoFirst["Status"]).toBe("active");
    expect(merinoFirst["Option1 Name"]).toBe("Size");
    expect(merinoFirst["Option1 Value"]).toBe("S");
    expect(merinoFirst["Option2 Name"]).toBe("Color");
    expect(merinoFirst["Option2 Value"]).toBe("Charcoal");
    expect(merinoFirst["Variant Price"]).toBe("119.00");
    expect(merinoFirst["Variant Compare At Price"]).toBe("148.00");

    // Subsequent child variants MUST have blank parent-level fields
    for (const subRow of merinoRows.slice(1, 4)) {
      expect(subRow["Title"]).toBe("");
      expect(subRow["Body (HTML)"]).toBe("");
      expect(subRow["Vendor"]).toBe("");
      expect(subRow["Type"]).toBe("");
      expect(subRow["Tags"]).toBe("");
      expect(subRow["Published"]).toBe("");
      expect(subRow["Status"]).toBe("");
      expect(subRow["Option1 Name"]).toBe("");
      expect(subRow["Option2 Name"]).toBe("");
      expect(subRow["Option1 Value"]).not.toBe("");
      expect(subRow["Option2 Value"]).not.toBe("");
    }

    // 5th Merino row is an extra image-only row
    const merinoExtraImg = merinoRows[4];
    expect(merinoExtraImg["Handle"]).toBe(
      "heavyweight-merino-crewneck-sweater"
    );
    expect(merinoExtraImg["Image Src"]).toBe(
      "https://migrate.skupatch.com/sample-images/merino-fit-guide.jpg"
    );
    expect(merinoExtraImg["Image Position"]).toBe("5");
    for (const header of SHOPIFY_HEADERS) {
      if (
        header !== "Handle" &&
        header !== "Image Src" &&
        header !== "Image Position"
      ) {
        expect(merinoExtraImg[header]).toBe("");
      }
    }

    // Draft simple product check (Published = 0 -> FALSE / draft, invalid price TBD -> 0.00)
    const deskRow = result.rows.find(
      (r) => r["Handle"] === "walnut-brass-desk-organizer"
    );
    expect(deskRow).toBeDefined();
    expect(deskRow?.["Published"]).toBe("FALSE");
    expect(deskRow?.["Status"]).toBe("draft");
    expect(deskRow?.["Variant Price"]).toBe("0.00");
    expect(deskRow?.["Option1 Name"]).toBe("Title");
    expect(deskRow?.["Option1 Value"]).toBe("Default Title");

    // Warnings include MISSING_SKU, INVALID_PRICE, and STRIPPED_SHORTCODE
    const warningCodes = new Set(result.warnings.map((w) => w.code));
    expect(warningCodes.has("MISSING_SKU")).toBe(true);
    expect(warningCodes.has("INVALID_PRICE")).toBe(true);
    expect(warningCodes.has("STRIPPED_SHORTCODE")).toBe(true);
  });

  it("strips all image columns and skips extra image rows when stripImageColumns is true", () => {
    const table = getSampleWooTable();
    const { mapping } = autoDetectMapping(table.headers);
    const result = convertToShopifyProducts(table, mapping, {
      ...DEFAULT_OPTIONS,
      stripImageColumns: true,
    });

    expect(result.headers).toEqual(SHOPIFY_HEADERS_NO_IMAGES);
    expect(result.headers).not.toContain("Image Src");
    expect(result.headers).not.toContain("Image Position");
    expect(result.headers).not.toContain("Image Alt Text");
    expect(result.headers).not.toContain("Variant Image");
    expect(result.stats.extraImageRows).toBe(0);
    expect(result.stats.totalOutputRows).toBe(10);

    for (const row of result.rows) {
      expect("Image Src" in row).toBe(false);
      expect("Image Position" in row).toBe(false);
      expect("Image Alt Text" in row).toBe(false);
      expect("Variant Image" in row).toBe(false);
    }
  });
});

describe("Pricing rules & edge cases", () => {
  it("handles sale < regular, sale >= regular, regular only, currency symbols, and invalid prices", () => {
    const csv = [
      "Type,SKU,Name,Regular price,Sale price",
      'simple,SKU-SALE,Sale Item,"$1,200.00","$999.50"',
      "simple,SKU-EQ,Equal Sale,50,50",
      "simple,SKU-HIGH,Higher Sale,50,65",
      "simple,SKU-REG,Regular Only,€45,90",
      "simple,SKU-BAD,Bad Price,N/A,",
      "simple,SKU-NEG,Negative Price,-12.00,",
    ].join("\n");

    // Note: row with €45,90 needs CSV quoting so comma isn't split
    const quotedCsv = csv.replace("€45,90", '"€45,90",');
    const table = parseCsvString(quotedCsv, "pricing.csv");
    const { mapping } = autoDetectMapping(table.headers);
    const result = convertToShopifyProducts(table, mapping, DEFAULT_OPTIONS);

    const bySku = new Map(result.rows.map((r) => [r["Variant SKU"], r]));

    // Sale < Regular
    expect(bySku.get("SKU-SALE")?.["Variant Price"]).toBe("999.50");
    expect(bySku.get("SKU-SALE")?.["Variant Compare At Price"]).toBe("1200.00");

    // Sale === Regular -> Compare At blank
    expect(bySku.get("SKU-EQ")?.["Variant Price"]).toBe("50.00");
    expect(bySku.get("SKU-EQ")?.["Variant Compare At Price"]).toBe("");

    // Sale > Regular -> Regular wins, Compare At blank
    expect(bySku.get("SKU-HIGH")?.["Variant Price"]).toBe("50.00");
    expect(bySku.get("SKU-HIGH")?.["Variant Compare At Price"]).toBe("");

    // Regular only (European decimal comma)
    expect(bySku.get("SKU-REG")?.["Variant Price"]).toBe("45.90");
    expect(bySku.get("SKU-REG")?.["Variant Compare At Price"]).toBe("");

    // Invalid, negative, and non-discounted (sale >= regular) prices all emit INVALID_PRICE warnings
    expect(bySku.get("SKU-BAD")?.["Variant Price"]).toBe("0.00");
    expect(bySku.get("SKU-NEG")?.["Variant Price"]).toBe("0.00");

    const invalidPriceWarnings = result.warnings.filter(
      (w) => w.code === "INVALID_PRICE"
    );
    expect(invalidPriceWarnings).toHaveLength(4);
  });

  it("supports WooCommerce id:<parentId> variation linking, duplicate handles, and orphan variations", () => {
    const csv = [
      "ID,Type,SKU,Name,Regular price,Parent,Attribute 1 name,Attribute 1 value(s)",
      "500,variable,,Linen Shirt,, ,Size,\"S, M\"",
      "501,variation,LINEN-S,,68.00,id:500,Size,S",
      "502,variation,LINEN-M,,68.00,500,Size,M",
      "503,simple,LINEN-ALT,Linen Shirt,70.00,,,",
      "504,variation,ORPHAN-1,Mystery Cap,25.00,UNKNOWN-PARENT,Size,One Size",
    ].join("\n");

    const table = parseCsvString(csv, "id-parent.csv");
    const { mapping } = autoDetectMapping(table.headers);
    const result = convertToShopifyProducts(table, mapping, DEFAULT_OPTIONS);

    // Linen Shirt variable has 2 variants linked by id:500 and 500
    const linenRows = result.rows.filter((r) => r["Handle"] === "linen-shirt");
    expect(linenRows).toHaveLength(2);
    expect(linenRows[0]["Title"]).toBe("Linen Shirt");
    expect(linenRows[1]["Title"]).toBe("");

    // Second product with same title gets disambiguated handle linen-shirt-2
    const dupRow = result.rows.find((r) => r["Variant SKU"] === "LINEN-ALT");
    expect(dupRow?.["Handle"]).toBe("linen-shirt-2");
    expect(result.warnings.some((w) => w.code === "DUPLICATE_HANDLE")).toBe(
      true
    );

    // Orphan variation produces ORPHAN_VARIATION warning and still converts cleanly
    const orphanRow = result.rows.find((r) => r["Variant SKU"] === "ORPHAN-1");
    expect(orphanRow).toBeDefined();
    expect(result.warnings.some((w) => w.code === "ORPHAN_VARIATION")).toBe(
      true
    );
  });
});

describe("HTML & shortcode cleaning", () => {
  it("strips Visual Composer, Divi, Elementor shortcodes and scripts while preserving semantic HTML", () => {
    const dirty =
      '[vc_row full_width="stretch_row"][vc_column][vc_column_text]' +
      '<div class="elementor-widget-container"><h2>Crafted to Last</h2>' +
      "<p>Made with <strong>100% brass</strong>.</p>" +
      "<ul><li>Heavy gauge</li><li>Hand-finished</li></ul></div>" +
      "[/vc_column_text][/vc_column][/vc_row]" +
      '[et_pb_section][et_pb_text]Extra note[/et_pb_text][/et_pb_section]' +
      '[elementor-template id="99"]<script>alert("xss")</script>';

    const { cleaned, strippedCount } = cleanWooHtml(dirty);
    expect(strippedCount).toBeGreaterThanOrEqual(8);
    expect(cleaned).not.toContain("[vc_row");
    expect(cleaned).not.toContain("[et_pb_");
    expect(cleaned).not.toContain("[elementor-template");
    expect(cleaned).not.toContain("<script>");
    expect(cleaned).not.toContain("elementor-widget-container");
    expect(cleaned).toContain("<h2>Crafted to Last</h2>");
    expect(cleaned).toContain("<p>Made with <strong>100% brass</strong>.</p>");
    expect(cleaned).toContain("<ul><li>Heavy gauge</li><li>Hand-finished</li></ul>");
    expect(cleaned).toContain("Extra note");
  });

  it("slugifies handles safely with diacritics and fallback", () => {
    expect(slugifyHandle("Café Crème — Ceramic Mug #2!")).toBe(
      "cafe-creme-ceramic-mug-2"
    );
    expect(slugifyHandle("   !!!   ")).toBe("product");
  });
});

describe("Custom distributor column mapping override", () => {
  it("supports distributor spreadsheet headers and custom mapping overrides", () => {
    const table: ParsedTable = {
      fileName: "distributor-catalog.xlsx",
      sheetName: "Wholesale Q4",
      headers: [
        "Item Code",
        "Item Name",
        "Brand",
        "MSRP",
        "Wholesale Promo",
        "Qty",
        "Size",
        "Color",
        "Photo URL",
        "Details",
      ],
      rows: [
        {
          "Item Code": "DIST-01-S",
          "Item Name": "Trail Shell Jacket",
          Brand: "Alpine Co",
          MSRP: "220.00",
          "Wholesale Promo": "179.00",
          Qty: "15",
          Size: "S",
          Color: "Slate",
          "Photo URL":
            "https://cdn.alpine.test/jacket-1.jpg, https://cdn.alpine.test/jacket-2.jpg, https://cdn.alpine.test/jacket-3.jpg",
          Details: "<p>3-layer waterproof membrane.</p>",
        },
        {
          "Item Code": "DIST-01-M",
          "Item Name": "Trail Shell Jacket",
          Brand: "Alpine Co",
          MSRP: "220.00",
          "Wholesale Promo": "179.00",
          Qty: "8",
          Size: "M",
          Color: "Slate",
          "Photo URL": "",
          Details: "<p>3-layer waterproof membrane.</p>",
        },
      ],
      rowCount: 2,
    };

    const detected = autoDetectMapping(table.headers);
    expect(detected.isWooCommerceDetected).toBe(false);
    expect(detected.mapping.sku).toBe("Item Code");
    expect(detected.mapping.title).toBe("Item Name");
    expect(detected.mapping.vendor).toBe("Brand");
    expect(detected.mapping.regularPrice).toBe("MSRP");
    expect(detected.mapping.inventoryQty).toBe("Qty");
    expect(detected.mapping.option1Value).toBe("Size");
    expect(detected.mapping.option2Value).toBe("Color");

    // Override salePrice to "Wholesale Promo"
    const customMapping: ColumnMapping = {
      ...detected.mapping,
      salePrice: "Wholesale Promo",
    };

    const result = convertToShopifyProducts(
      table,
      customMapping,
      DEFAULT_OPTIONS
    );

    expect(result.stats.products).toBe(1);
    expect(result.stats.variants).toBe(2);
    expect(result.stats.extraImageRows).toBe(1);
    expect(result.rows[0]["Vendor"]).toBe("Alpine Co");
    expect(result.rows[0]["Option1 Name"]).toBe("Size");
    expect(result.rows[0]["Option1 Value"]).toBe("S");
    expect(result.rows[0]["Option2 Name"]).toBe("Color");
    expect(result.rows[0]["Option2 Value"]).toBe("Slate");
    expect(result.rows[0]["Variant Price"]).toBe("179.00");
    expect(result.rows[0]["Variant Compare At Price"]).toBe("220.00");
    expect(result.rows[1]["Title"]).toBe("");
    expect(result.rows[1]["Option1 Value"]).toBe("M");
    expect(result.rows[2]["Image Src"]).toBe(
      "https://cdn.alpine.test/jacket-3.jpg"
    );
    expect(result.rows[2]["Image Position"]).toBe("3");
  });

  it("auto-detects Price + Compare At Price and RRP + Price, and respects compareAtPrice <= price and manual overrides", () => {
    const csv = [
      "SKU,Title,Price,Compare At Price",
      "CMP-1,Espresso Cup,19.99,29.99",
      "CMP-2,No Discount Cup,25.00,25.00",
      "CMP-3,Lower Compare At,30.00,20.00",
      "CMP-4,Compare Only,,45.00",
    ].join("\n");

    const table = parseCsvString(csv, "distributor-compare.csv");
    const detected = autoDetectMapping(table.headers);
    expect(detected.mapping.regularPrice).toBe("Price");
    expect(detected.mapping.compareAtPrice).toBe("Compare At Price");
    expect(detected.mapping.salePrice).toBe("");

    const result = convertToShopifyProducts(
      table,
      detected.mapping,
      DEFAULT_OPTIONS
    );
    const bySku = new Map(result.rows.map((r) => [r["Variant SKU"], r]));

    expect(bySku.get("CMP-1")?.["Variant Price"]).toBe("19.99");
    expect(bySku.get("CMP-1")?.["Variant Compare At Price"]).toBe("29.99");

    // Compare At <= Price -> Compare At blank
    expect(bySku.get("CMP-2")?.["Variant Price"]).toBe("25.00");
    expect(bySku.get("CMP-2")?.["Variant Compare At Price"]).toBe("");
    expect(bySku.get("CMP-3")?.["Variant Price"]).toBe("30.00");
    expect(bySku.get("CMP-3")?.["Variant Compare At Price"]).toBe("");

    // Only Compare At present -> falls back to Variant Price
    expect(bySku.get("CMP-4")?.["Variant Price"]).toBe("45.00");
    expect(bySku.get("CMP-4")?.["Variant Compare At Price"]).toBe("");

    // RRP + Price auto-detection
    const rrpTable = parseCsvString(
      "SKU,Title,RRP,Price\nRRP-1,Kettle,89.00,69.00",
      "uk-supplier.csv"
    );
    const rrpDetected = autoDetectMapping(rrpTable.headers);
    expect(rrpDetected.mapping.regularPrice).toBe("Price");
    expect(rrpDetected.mapping.compareAtPrice).toBe("RRP");

    const rrpResult = convertToShopifyProducts(
      rrpTable,
      rrpDetected.mapping,
      DEFAULT_OPTIONS
    );
    expect(rrpResult.rows[0]["Variant Price"]).toBe("69.00");
    expect(rrpResult.rows[0]["Variant Compare At Price"]).toBe("89.00");

    // Manual override mapping custom columns into regularPrice + compareAtPrice
    const manualTable = parseCsvString(
      "SKU,Title,Net Cost,List Value\nMAN-1,Lamp,40.00,75.00",
      "manual.csv"
    );
    const manualBase = autoDetectMapping(manualTable.headers).mapping;
    const manualResult = convertToShopifyProducts(
      manualTable,
      {
        ...manualBase,
        regularPrice: "Net Cost",
        compareAtPrice: "List Value",
      },
      DEFAULT_OPTIONS
    );
    expect(manualResult.rows[0]["Variant Price"]).toBe("40.00");
    expect(manualResult.rows[0]["Variant Compare At Price"]).toBe("75.00");
  });

  it("extracts the last path segment when mapped Handle / Permalink contains a full URL or path", () => {
    const csv = [
      "SKU,Title,Price,Permalink,Size",
      "MUG-1,Blue Mug,18.00,https://oldstore.com/product/blue-mug/,Small",
      "MUG-2,Blue Mug,22.00,https://oldstore.com/product/blue-mug/,Large",
      "VASE-1,Ceramic Vase,45.00,/shop/ceramic-vase/?ref=nav,",
    ].join("\n");

    const table = parseCsvString(csv, "permalinks.csv");
    const { mapping } = autoDetectMapping(table.headers);
    expect(mapping.handle).toBe("Permalink");

    const result = convertToShopifyProducts(table, mapping, DEFAULT_OPTIONS);
    expect(result.stats.products).toBe(2);
    expect(result.rows[0]["Handle"]).toBe("blue-mug");
    expect(result.rows[1]["Handle"]).toBe("blue-mug");
    expect(result.rows[1]["Title"]).toBe("");
    expect(result.rows[2]["Handle"]).toBe("ceramic-vase");
  });
});

describe("File parsing & CSV serialization", () => {
  it("parses CSV with BOM, blank/duplicate headers, and exports RFC 4180 CSV", () => {
    const raw = "\uFEFFSKU,Name,SKU,,Price\nA-1,Mug,A-1-ALT,Extra,19.99\n,,,,\n";
    const parsed = parseCsvString(raw, "test.csv");
    expect(parsed.headers).toEqual(["SKU", "Name", "SKU (2)", "Column 4", "Price"]);
    expect(parsed.rowCount).toBe(1);
    expect(parsed.rows[0]["SKU"]).toBe("A-1");
    expect(parsed.rows[0]["SKU (2)"]).toBe("A-1-ALT");

    const exported = exportToCsvString(parsed.headers, parsed.rows);
    expect(exported.split(/\r?\n/)[0]).toBe("SKU,Name,SKU (2),Column 4,Price");
  });

  it("auto-selects the first non-empty sheet in a multi-sheet .xlsx workbook", async () => {
    const wb = XLSX.utils.book_new();
    const emptySheet = XLSX.utils.aoa_to_sheet([]);
    const dataSheet = XLSX.utils.aoa_to_sheet([
      ["SKU", "Product Title", "Price"],
      ["XL-100", "Steel Kettle", 64.5],
      ["XL-101", "Glass Carafe", 32],
    ]);
    XLSX.utils.book_append_sheet(wb, emptySheet, "EmptyCover");
    XLSX.utils.book_append_sheet(wb, dataSheet, "Catalog");

    const bytes = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const mockFile = {
      name: "supplier.xlsx",
      arrayBuffer: async () => bytes,
      text: async () => "",
    } as unknown as File;

    const table = await parseSpreadsheetFile(mockFile);
    expect(table.sheetName).toBe("Catalog");
    expect(table.headers).toEqual(["SKU", "Product Title", "Price"]);
    expect(table.rowCount).toBe(2);
    expect(table.rows[0]["SKU"]).toBe("XL-100");
    expect(table.rows[0]["Price"]).toBe("64.5");
  });
});

describe("Shopify 301 Redirect Engine", () => {
  it("normalizes full URLs, domains, slashes, file-extension paths, and root path accurately", () => {
    expect(
      normalizeRedirectPath("https://oldstore.com/product/blue-mug/")
    ).toBe("/product/blue-mug");
    expect(
      normalizeRedirectPath("http://www.oldstore.com//shop//tea-pot/")
    ).toBe("/shop/tea-pot");
    expect(
      normalizeRedirectPath("//oldstore.com/p/brass-tray/")
    ).toBe("/p/brass-tray");
    expect(
      normalizeRedirectPath("oldstore.com/product/blue-mug/")
    ).toBe("/product/blue-mug");
    expect(
      normalizeRedirectPath("oldstore.com/blue-mug.html")
    ).toBe("/blue-mug.html");
    expect(normalizeRedirectPath("blue-mug.html")).toBe("/blue-mug.html");
    expect(normalizeRedirectPath("product.php?id=42")).toBe(
      "/product.php?id=42"
    );
    expect(normalizeRedirectPath("product/blue-mug/")).toBe(
      "/product/blue-mug"
    );
    expect(normalizeRedirectPath("/")).toBe("/");
    expect(normalizeRedirectPath("https://oldstore.com/")).toBe("/");
    expect(normalizeRedirectPath("   ")).toBe("");
  });

  it("builds redirects from product seeds using preset or custom prefixes", () => {
    expect(OLD_URL_PREFIX_PRESETS).toEqual(["/product/", "/shop/", "/p/"]);
    const built = buildRedirectsFromProducts(
      [
        {
          title: "Blue Mug",
          oldSlug: "blue-mug",
          shopifyHandle: "blue-mug",
        },
      ],
      "shop"
    );
    expect(built).toEqual([
      {
        from: "/shop/blue-mug",
        to: "/products/blue-mug",
        sourceRow: 1,
      },
    ]);
  });

  it("parses bulk comma/tab paste and extracts redirects from tables", () => {
    const pasted = [
      "old_url, new_url",
      "https://old.com/product/a/, /products/a",
      "/shop/b/\t/products/b",
      "",
    ].join("\n");

    const rows = parseBulkRedirectPaste(pasted);
    expect(rows).toHaveLength(2);
    expect(rows[0].from).toBe("https://old.com/product/a/");
    expect(rows[1].to).toBe("/products/b");

    const table = parseCsvString(
      "Source,Destination\n/old-1,/new-1\n/old-2,/new-2",
      "redirects.csv"
    );
    const extracted = extractRedirectsFromTable(table);
    expect(extracted).toHaveLength(2);
    expect(extracted[0]).toEqual({
      from: "/old-1",
      to: "/new-1",
      sourceRow: 1,
    });
  });

  it("deduplicates, drops self-redirects, flags reserved Shopify paths, and exports exact CSV headers", () => {
    expect(SHOPIFY_REDIRECT_HEADERS).toEqual(["Redirect from", "Redirect to"]);
    expect(SHOPIFY_RESERVED_PREFIXES).toEqual([
      "/admin",
      "/cart",
      "/checkout",
      "/orders",
    ]);

    const result = processRedirects([
      {
        from: "https://oldstore.com/product/blue-mug/",
        to: "/products/blue-mug",
        sourceRow: 1,
      },
      // Duplicate of row 1 (different domain/casing/trailing slash)
      {
        from: "/PRODUCT/blue-mug",
        to: "/products/blue-mug-alt",
        sourceRow: 2,
      },
      // Self-redirect
      {
        from: "https://oldstore.com/about/",
        to: "/about",
        sourceRow: 3,
      },
      // Reserved Shopify paths
      { from: "/admin/login", to: "/account/login", sourceRow: 4 },
      { from: "/cart", to: "/collections/all", sourceRow: 5 },
      { from: "/checkout/step-1", to: "/pages/help", sourceRow: 6 },
      { from: "/orders/history", to: "/account", sourceRow: 7 },
      // Incomplete row
      { from: "/broken-row", to: "", sourceRow: 8 },
    ]);

    expect(result.stats.validRedirects).toBe(5);
    expect(result.stats.duplicatesRemoved).toBe(1);
    expect(result.stats.selfRedirectsDropped).toBe(1);
    expect(result.stats.warnings).toBe(result.warnings.length);

    // First occurrence wins on duplicate
    expect(result.rows[0]).toEqual({
      from: "/product/blue-mug",
      to: "/products/blue-mug",
      hasReservedWarning: false,
    });

    // All 4 reserved Shopify paths flagged
    const reservedRows = result.rows.filter((r) => r.hasReservedWarning);
    expect(reservedRows).toHaveLength(4);
    for (const r of reservedRows) {
      expect(r.warningMessage).toContain("Shopify reserves");
    }

    const warningCodes = result.warnings.map((w) => w.code);
    expect(warningCodes).toContain("DUPLICATE_REMOVED");
    expect(warningCodes).toContain("SELF_REDIRECT_DROPPED");
    expect(warningCodes).toContain("RESERVED_PATH");
    expect(warningCodes).toContain("INVALID_ROW");

    // Exact Shopify CSV export headers
    const csv = exportRedirectsCsv(result.rows);
    const lines = csv.split(/\r?\n/);
    expect(lines[0]).toBe("Redirect from,Redirect to");
    expect(lines[1]).toBe("/product/blue-mug,/products/blue-mug");
  });

  it("strips hashes after query strings, flags exact /products as reserved, flattens chains, and drops multi-hop loops", () => {
    // Hash after query string stripped on full, bare-domain, and relative URLs
    expect(
      normalizeRedirectPath(
        "https://oldstore.com/product/blue-mug/?utm_source=google#reviews"
      )
    ).toBe("/product/blue-mug?utm_source=google");
    expect(
      normalizeRedirectPath("oldstore.com/product/green-mug?color=green#specs")
    ).toBe("/product/green-mug?color=green");
    expect(normalizeRedirectPath("/shop/mug?size=lg#details")).toBe(
      "/shop/mug?size=lg"
    );

    const result = processRedirects([
      {
        from: "oldstore.com/product/green-mug?color=green#specs",
        to: "/products/green-mug#top",
        sourceRow: 1,
      },
      // Redirect chain: /legacy-a -> /mid-b -> /products/final-c
      { from: "/legacy-a", to: "/mid-b", sourceRow: 2 },
      { from: "/mid-b", to: "/products/final-c", sourceRow: 3 },
      // Multi-hop loop: /loop-1 -> /loop-2 -> /loop-1
      { from: "/loop-1", to: "/loop-2", sourceRow: 4 },
      { from: "/loop-2", to: "/loop-1", sourceRow: 5 },
      // Reserved fixed path /products vs allowed deleted-product subpath /products/old-sku
      { from: "/products", to: "/collections/all", sourceRow: 6 },
      { from: "/products/old-sku", to: "/products/new-sku", sourceRow: 7 },
    ]);

    expect(result.stats.chainsFlattened).toBe(1);
    expect(result.stats.loopsDropped).toBe(2);

    const byFrom = new Map(result.rows.map((r) => [r.from, r]));
    // Hash stripped from both from and to
    expect(byFrom.get("/product/green-mug?color=green")?.to).toBe(
      "/products/green-mug"
    );
    // Chain flattened: /legacy-a points directly to /products/final-c
    expect(byFrom.get("/legacy-a")?.to).toBe("/products/final-c");
    expect(byFrom.get("/mid-b")?.to).toBe("/products/final-c");
    // Multi-hop loop dropped completely
    expect(byFrom.has("/loop-1")).toBe(false);
    expect(byFrom.has("/loop-2")).toBe(false);
    // Exact /products flagged as reserved, /products/old-sku stays valid & unflagged
    expect(byFrom.get("/products")?.hasReservedWarning).toBe(true);
    expect(byFrom.get("/products/old-sku")?.hasReservedWarning).toBe(false);

    const codes = new Set(result.warnings.map((w) => w.code));
    expect(codes.has("REDIRECT_CHAIN")).toBe(true);
    expect(codes.has("REDIRECT_LOOP")).toBe(true);
    expect(codes.has("RESERVED_PATH")).toBe(true);

    const csv = exportRedirectsCsv(result.rows);
    expect(csv.split(/\r?\n/)[0]).toBe("Redirect from,Redirect to");
  });
});

describe("Messy real-world Step 1 QA scenarios", () => {
  it("handles 3-attribute WooCommerce variables, Cloudinary comma URLs, nested builders, inverted/$0/blank prices, duplicate tuples, trashed items, and European accents", () => {
    expect(
      slugifyHandle("Édition Spéciale Smørrebrød & Straße Alpine Jacket")
    ).toBe("edition-speciale-smorrebrod-strasse-alpine-jacket");

    const dirtyHtml =
      '[vc_row full_width="stretch_row"][vc_column][vc_row_inner][vc_column_text]' +
      '<div class="elementor-section"><div class="elementor-widget-container">' +
      '<p>Weatherproof shell.</p><div class="specs"><ul><li>20k</li></ul></div>' +
      "</div></div>[/vc_column_text][/vc_row_inner][/vc_column][/vc_row]" +
      "[custom_box]Bonus note[/custom_box]<script>alert(1)</script>";
    const cleaned = cleanWooHtml(dirtyHtml);
    expect(cleaned.cleaned).not.toContain("[custom_box]");
    expect(cleaned.cleaned).not.toContain("[/custom_box]");
    expect(cleaned.cleaned).not.toContain("elementor-section");
    expect(cleaned.cleaned).toContain('<div class="specs"><ul><li>20k</li></ul></div>');
    expect(cleaned.cleaned).toContain("Bonus note");

    const csv = [
      "ID,Type,SKU,Name,Published,Description,Stock,Sale price,Regular price,Categories,Tags,Images,Parent,Attribute 1 name,Attribute 1 value(s),Attribute 2 name,Attribute 2 value(s),Attribute 3 name,Attribute 3 value(s)",
      `900,variable,JACKET-ALP,"Édition Spéciale Smørrebrød & Straße Jacket",1,"${dirtyHtml.replace(/"/g, '""')}",,,,"Outerwear > Jackets","alpine, jacket","https://res.cloudinary.com/demo/image/upload/w_800,h_800,c_fill/jacket-1.jpg, https://cdn.example.com/jacket-2.jpg",,Size,"S, M, L",Color,"Obsidian, Moss",Material,"Ripstop, Waxed"`,
      "901,variation,JKT-S-OBS-RIP,,1,,10,$199.00,$249.00,,,https://cdn.example.com/var-1.jpg,JACKET-ALP,Size,S,Color,Obsidian,Material,Ripstop",
      "902,variation,JKT-M-MOS-ANY,,1,,5,299.00,249.00,,,,id:900,Size,M,Color,Moss,Material,",
      "903,variation,JKT-L-OBS-WAX,,1,,0,,0.00 USD,,,,900,Size,L,Color,Obsidian,Material,Waxed",
      "904,variation,,,1,,3,,,,,,JACKET-ALP,Size,S,Color,Obsidian,Material,Ripstop",
      '910,simple,DRAFT-01,"Café Crème Cup",0,"<p>Draft</p>",15,,28.50 USD,Kitchen,cup,https://cdn.example.com/cup.jpg,,,,,,,',
      '911,simple,TRASH-01,"Old Lamp",-1,"<p>Trashed</p>",0,,120.00,Lighting,lamp,,,,,,,,',
    ].join("\n");

    const table = parseCsvString(csv, "messy-woo.csv");
    const { mapping } = autoDetectMapping(table.headers);
    const result = convertToShopifyProducts(table, mapping, DEFAULT_OPTIONS);

    const jacketRows = result.rows.filter(
      (r) => r["Handle"] === "edition-speciale-smorrebrod-strasse-jacket"
    );
    expect(jacketRows).toHaveLength(4);
    // 3 attributes set on first row only
    expect(jacketRows[0]["Option1 Name"]).toBe("Size");
    expect(jacketRows[0]["Option2 Name"]).toBe("Color");
    expect(jacketRows[0]["Option3 Name"]).toBe("Material");
    // Cloudinary comma URL preserved intact
    expect(jacketRows[0]["Image Src"]).toBe(
      "https://res.cloudinary.com/demo/image/upload/w_800,h_800,c_fill/jacket-1.jpg"
    );
    expect(jacketRows[1]["Image Src"]).toBe("https://cdn.example.com/jacket-2.jpg");
    // Blank Option3 Value auto-filled to "Default"
    expect(jacketRows[1]["Option3 Value"]).toBe("Default");
    // Inverted sale price ignored -> regular 249.00 kept, compare-at blank
    expect(jacketRows[1]["Variant Price"]).toBe("249.00");
    expect(jacketRows[1]["Variant Compare At Price"]).toBe("");
    // Trailing USD $0 price parsed cleanly
    expect(jacketRows[2]["Variant Price"]).toBe("0.00");
    // Duplicate (S, Obsidian, Ripstop) tuple disambiguated so Shopify won't reject
    expect(jacketRows[3]["Option3 Value"]).not.toBe("Ripstop");
    expect(jacketRows[3]["Option3 Value"]).toContain("Ripstop (");

    // Draft (0) & WooCommerce Draft (-1) -> draft; explicit "archived"/"trash" -> archived
    const draftRow = result.rows.find((r) => r["Variant SKU"] === "DRAFT-01");
    expect(draftRow?.["Published"]).toBe("FALSE");
    expect(draftRow?.["Status"]).toBe("draft");
    expect(draftRow?.["Variant Price"]).toBe("28.50");

    const wooDraftRow = result.rows.find((r) => r["Variant SKU"] === "TRASH-01");
    expect(wooDraftRow?.["Published"]).toBe("FALSE");
    expect(wooDraftRow?.["Status"]).toBe("draft");

    // Strict Shopify CSV serialization check: every row has exact SHOPIFY_HEADERS columns + LF line endings
    const exportedCsv = exportToCsvString(result.headers, result.rows);
    expect(exportedCsv).not.toContain("\r\n");
    const reParsed = parseCsvString(exportedCsv, "exported.csv");
    expect(reParsed.headers).toEqual(SHOPIFY_HEADERS);
    expect(reParsed.rowCount).toBe(result.rows.length);
  });

  it("compacts non-contiguous supplier .xlsx options (Color + Material without Size) left-to-right with zero option gaps", async () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([]), "Instructions");
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["Style Code", "Product Name", "Brand", "Color", "Material", "SKU", "Price", "MSRP", "Qty"],
        ["SUP-TOTE", "Ürban Tote", "", "Charcoal", "Canvas", "TOTE-1", 48, 65, 25],
        ["SUP-TOTE", "Ürban Tote", "Fjord Goods", "Olive", "", "TOTE-2", 68, 60, 12],
      ]),
      "Catalog"
    );

    const bytes = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const mockFile = {
      name: "supplier-flat.xlsx",
      arrayBuffer: async () => bytes,
      text: async () => "",
    } as unknown as File;

    const table = await parseSpreadsheetFile(mockFile);
    expect(table.sheetName).toBe("Catalog");

    const { mapping } = autoDetectMapping(table.headers);
    const result = convertToShopifyProducts(table, mapping, DEFAULT_OPTIONS);

    expect(result.stats.products).toBe(1);
    expect(result.stats.variants).toBe(2);
    // Color shifted to Option1 and Material shifted to Option2 (zero Option1 gap!)
    expect(result.rows[0]["Option1 Name"]).toBe("Color");
    expect(result.rows[0]["Option1 Value"]).toBe("Charcoal");
    expect(result.rows[0]["Option2 Name"]).toBe("Material");
    expect(result.rows[0]["Option2 Value"]).toBe("Canvas");
    expect(result.rows[0]["Option3 Name"]).toBe("");
    // Vendor inherited from sibling row 2 because row 1 had blank Brand
    expect(result.rows[0]["Vendor"]).toBe("Fjord Goods");
    // Blank Material on row 2 auto-filled to "Default"
    expect(result.rows[1]["Option1 Value"]).toBe("Olive");
    expect(result.rows[1]["Option2 Value"]).toBe("Default");
    // Inverted MSRP (60 <= 68) ignored with warning
    expect(result.rows[1]["Variant Price"]).toBe("68.00");
    expect(result.rows[1]["Variant Compare At Price"]).toBe("");
  });

  it("handles real WooCommerce multi-types (virtual/downloadable/grouped), parent Name fallback, weight/backorders/tax, and Shopify image-only continuation rows", () => {
    const wooCsv = [
      'ID,Type,SKU,Name,Published,"Tax status","Backorders allowed?","Weight (lbs)","Regular price",Parent,Images,"Attribute 1 name","Attribute 1 value(s)"',
      '1,"simple, downloadable, virtual",DIG-01,"Digital Album",1,none,0,,15.00,,https://cdn.test/album.jpg,,',
      '2,grouped,GRP-01,"Bundle Pack",1,taxable,0,,,,https://cdn.test/bundle.jpg,,',
      '3,variable,ZAK-100,"Custom Shirt (Variable)",1,taxable,1,0.5,,,https://cdn.test/shirt.jpg,Size,"S, M"',
      '4,variation,ZAK-100-S,"Custom Shirt - S",1,taxable,1,0.5,29.99,"Custom Shirt (Variable)",,,S',
      '5,variation,ZAK-100-M,"Custom Shirt - M",1,taxable,0,0.6,29.99,"Custom Shirt (Variable)",,,M',
      '6,simple,ARC-01,"Archived Hat",archived,taxable,0,0.25,20.00,,https://cdn.test/hat.jpg,,',
    ].join("\n");

    const table = parseCsvString(wooCsv, "real-woo.csv");
    const { mapping } = autoDetectMapping(table.headers);
    const res = convertToShopifyProducts(table, mapping, DEFAULT_OPTIONS);

    const bySku = new Map(res.rows.map((r) => [r["Variant SKU"], r]));
    // Digital/virtual -> Requires Shipping FALSE, Tax status none -> Taxable FALSE
    expect(bySku.get("DIG-01")?.["Variant Requires Shipping"]).toBe("FALSE");
    expect(bySku.get("DIG-01")?.["Variant Taxable"]).toBe("FALSE");
    // Grouped -> forced to draft with warning
    expect(bySku.get("GRP-01")?.["Published"]).toBe("FALSE");
    expect(bySku.get("GRP-01")?.["Status"]).toBe("draft");
    // Variations linked by parent Name ("Custom Shirt (Variable)") with 0 orphans!
    expect(res.warnings.some((w) => w.code === "ORPHAN_VARIATION")).toBe(false);
    expect(bySku.get("ZAK-100-S")?.["Handle"]).toBe("custom-shirt-variable");
    expect(bySku.get("ZAK-100-S")?.["Variant Grams"]).toBe("227"); // 0.5 lbs -> 227g
    expect(bySku.get("ZAK-100-S")?.["Variant Inventory Policy"]).toBe("continue");
    expect(bySku.get("ZAK-100-M")?.["Variant Inventory Policy"]).toBe("deny");
    // Explicit "archived" -> archived
    expect(bySku.get("ARC-01")?.["Status"]).toBe("archived");

    // Shopify-style CSV with image-only continuation rows must NOT turn into fake $0.00 variants
    const shopifyCsv = [
      "Handle,Title,Option1 Name,Option1 Value,Variant SKU,Variant Price,Image Src",
      "derby-pack,Derby Backpack,Color,Black,PACK-BLK,89.00,https://cdn.test/pack-1.jpg",
      "derby-pack,,,,,,https://cdn.test/pack-2.jpg",
      "derby-pack,,,,,,https://cdn.test/pack-3.jpg",
    ].join("\n");
    const shopifyTable = parseCsvString(shopifyCsv, "shopify-export.csv");
    const shopifyMap = autoDetectMapping(shopifyTable.headers).mapping;
    const shopifyRes = convertToShopifyProducts(shopifyTable, shopifyMap, DEFAULT_OPTIONS);
    expect(shopifyRes.stats.products).toBe(1);
    expect(shopifyRes.stats.variants).toBe(1);
    expect(shopifyRes.stats.extraImageRows).toBe(2);
    expect(shopifyRes.warnings).toHaveLength(0);
  });

  it("enforces Shopify 2026 redirect rules (App Proxy prefixes, .html-to-extensionless guard, LF linefeeds, and fast O(N) chain resolution)", () => {
    const res = processRedirects([
      { from: "/a/proxy-app", to: "/pages/app", sourceRow: 1 },
      { from: "/community/forum", to: "/blogs/news", sourceRow: 2 },
      { from: "/tools/calculator", to: "/pages/calc", sourceRow: 3 },
      { from: "/collections/vendors", to: "/collections/all", sourceRow: 4 },
      { from: "/about.html", to: "/about", sourceRow: 5 },
    ]);
    expect(res.rows.every((r) => r.hasReservedWarning)).toBe(true);
    const csv = exportRedirectsCsv(res.rows);
    expect(csv).not.toContain("\r\n");

    // 2,000-hop chain resolves linearly in well under 100ms
    const hops = Array.from({ length: 2000 }, (_, i) => ({
      from: `/c-${i}`,
      to: `/c-${i + 1}`,
      sourceRow: i + 1,
    }));
    const t0 = performance.now();
    const chainRes = processRedirects(hops);
    const elapsed = performance.now() - t0;
    expect(chainRes.rows[0].to).toBe("/c-2000");
    expect(chainRes.stats.chainsFlattened).toBe(1999);
    expect(elapsed).toBeLessThan(150);
  });

  it("enforces Shopify image URL rules (upgrades // to https://, skips relative paths) and caps Image Alt Text (512) and Tags (250 tags / 255 chars)", () => {
    const longTitle = "A".repeat(600);
    const oversizedTag = "T".repeat(300);
    const manyTags = [
      oversizedTag,
      ...Array.from({ length: 260 }, (_, i) => `tag-${i + 1}`),
    ].join(", ");

    const csv = [
      "Type,SKU,Name,Regular price,Tags,Images",
      `simple,IMG-01,"${longTitle}",49.99,"${manyTags}","//cdn.store.test/hero.jpg, /wp-content/uploads/local.jpg, https://cdn.store.test/my photo.jpg"`,
      `simple,IMG-02,"Relative Only",19.99,"ok","relative-file.jpg"`,
    ].join("\n");

    const table = parseCsvString(csv, "shopify-guards.csv");
    const { mapping } = autoDetectMapping(table.headers);
    const res = convertToShopifyProducts(table, mapping, DEFAULT_OPTIONS);

    const img01Rows = res.rows.filter((r) => r["Handle"] === res.rows[0]["Handle"]);
    // Protocol-relative upgraded + space-encoded valid HTTPS kept; relative /wp-content/... skipped
    expect(img01Rows).toHaveLength(2);
    expect(img01Rows[0]["Image Src"]).toBe("https://cdn.store.test/hero.jpg");
    expect(img01Rows[1]["Image Src"]).toBe("https://cdn.store.test/my%20photo.jpg");
    // Image Alt Text capped at 512 chars
    expect(img01Rows[0]["Image Alt Text"].length).toBe(512);
    // Tags capped at 250 unique tags and 255 chars per tag
    const emittedTags = img01Rows[0]["Tags"].split(", ");
    expect(emittedTags).toHaveLength(250);
    expect(emittedTags[0].length).toBe(255);

    // Relative-only row emits blank Image Src instead of poisoning Shopify CSV
    const img02Row = res.rows.find((r) => r["Variant SKU"] === "IMG-02");
    expect(img02Row?.["Image Src"]).toBe("");

    // INVALID_IMAGE_URL warnings emitted for protocol upgrade and skipped relative URLs
    const imgWarnings = res.warnings.filter((w) => w.code === "INVALID_IMAGE_URL");
    expect(imgWarnings.length).toBeGreaterThanOrEqual(3);

    // When stripImageColumns is true, image URL warnings are suppressed
    const stripped = convertToShopifyProducts(table, mapping, {
      ...DEFAULT_OPTIONS,
      stripImageColumns: true,
    });
    expect(stripped.warnings.some((w) => w.code === "INVALID_IMAGE_URL")).toBe(
      false
    );
  });
});
