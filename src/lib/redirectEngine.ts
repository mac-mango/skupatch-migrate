import Papa from "papaparse";
import type {
  ParsedTable,
  ProductRedirectSeed,
  RedirectInputRow,
  RedirectOutputRow,
  RedirectResult,
  RedirectWarning,
} from "./types";

export const SHOPIFY_REDIRECT_HEADERS = [
  "Redirect from",
  "Redirect to",
] as const;

export const OLD_URL_PREFIX_PRESETS = ["/product/", "/shop/", "/p/"] as const;

export const SHOPIFY_RESERVED_PREFIXES = [
  "/admin",
  "/cart",
  "/checkout",
  "/orders",
] as const;

const EXTRA_SHOPIFY_RESERVED_PREFIXES = [
  "/carts",
  "/checkouts",
  "/apps",
  "/application",
  "/a",
  "/community",
  "/tools",
  "/services",
] as const;

export const SHOPIFY_RESERVED_EXACT_PATHS = [
  "/products",
  "/collections",
  "/collections/all",
  "/collections/vendors",
  "/collections/types",
] as const;

const BARE_DOMAIN_REGEX =
  /^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)(?::\d+)?(\/.*|\?.*|#.*|$)/i;

const FILE_EXTENSION_TLDS = new Set([
  "html",
  "htm",
  "php",
  "asp",
  "aspx",
  "jsp",
  "cfm",
  "xml",
  "json",
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "svg",
  "css",
  "js",
]);

function findReservedShopifyRoute(pathOnlyLower: string): string | null {
  for (const prefix of SHOPIFY_RESERVED_PREFIXES) {
    if (pathOnlyLower === prefix || pathOnlyLower.startsWith(`${prefix}/`)) {
      return prefix;
    }
  }
  for (const prefix of EXTRA_SHOPIFY_RESERVED_PREFIXES) {
    if (pathOnlyLower === prefix || pathOnlyLower.startsWith(`${prefix}/`)) {
      return prefix;
    }
  }
  for (const exactPath of SHOPIFY_RESERVED_EXACT_PATHS) {
    if (pathOnlyLower === exactPath) {
      return exactPath;
    }
  }
  return null;
}

export function normalizeRedirectPath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }

  let extracted = trimmed;

  if (/^https?:\/\//i.test(extracted)) {
    try {
      const parsed = new URL(extracted);
      extracted = `${parsed.pathname}${parsed.search}`;
    } catch {
      extracted = extracted.replace(/^https?:\/\/[^/?#]+/i, "");
    }
  } else if (extracted.startsWith("//")) {
    try {
      const parsed = new URL(`https:${extracted}`);
      extracted = `${parsed.pathname}${parsed.search}`;
    } catch {
      extracted = extracted.replace(/^\/\/[^/?#]+/, "");
    }
  } else if (!extracted.startsWith("/")) {
    const bareMatch = extracted.match(BARE_DOMAIN_REGEX);
    if (bareMatch) {
      const hostCandidate = bareMatch[1];
      const tld = hostCandidate
        .slice(hostCandidate.lastIndexOf(".") + 1)
        .toLowerCase();
      if (!FILE_EXTENSION_TLDS.has(tld)) {
        extracted = bareMatch[2] || "/";
      }
    }
  }

  // Always strip hash fragments FIRST (even when they appear after a query string)
  const hashIndex = extracted.indexOf("#");
  if (hashIndex >= 0) {
    extracted = extracted.slice(0, hashIndex);
  }

  const queryIndex = extracted.indexOf("?");
  let pathPart = queryIndex >= 0 ? extracted.slice(0, queryIndex) : extracted;
  const queryPart = queryIndex >= 0 ? extracted.slice(queryIndex) : "";

  if (!pathPart.startsWith("/")) {
    pathPart = `/${pathPart}`;
  }

  // Collapse duplicate slashes
  pathPart = pathPart.replace(/\/{2,}/g, "/");

  // Strip trailing slash unless path is literally "/"
  if (pathPart.length > 1 && pathPart.endsWith("/")) {
    pathPart = pathPart.replace(/\/+$/, "");
  }

  return `${pathPart}${queryPart}`;
}

export function buildRedirectsFromProducts(
  seeds: ProductRedirectSeed[],
  oldPrefix: string
): RedirectInputRow[] {
  const trimmedPrefix = oldPrefix.trim() || "/product/";
  let normalizedPrefix = trimmedPrefix.startsWith("/")
    ? trimmedPrefix
    : `/${trimmedPrefix}`;
  normalizedPrefix = normalizedPrefix.replace(/\/{2,}/g, "/");
  if (!normalizedPrefix.endsWith("/")) {
    normalizedPrefix = `${normalizedPrefix}/`;
  }

  return seeds.map((seed, index) => {
    const cleanOldSlug = seed.oldSlug.trim().replace(/^\/+/, "");
    const cleanHandle = seed.shopifyHandle.trim().replace(/^\/+/, "");
    return {
      from: `${normalizedPrefix}${cleanOldSlug}`,
      to: `/products/${cleanHandle}`,
      sourceRow: index + 1,
    };
  });
}

const FROM_HEADER_ALIASES = new Set([
  "old_url",
  "old url",
  "from",
  "redirect from",
  "redirect_from",
  "source",
  "source url",
  "source path",
  "old path",
  "old",
]);

const TO_HEADER_ALIASES = new Set([
  "new_url",
  "new url",
  "to",
  "redirect to",
  "redirect_to",
  "target",
  "target url",
  "target path",
  "new path",
  "destination",
  "new",
]);

function isHeaderPair(col0: string, col1: string): boolean {
  const a = col0.trim().toLowerCase();
  const b = col1.trim().toLowerCase();
  return FROM_HEADER_ALIASES.has(a) && TO_HEADER_ALIASES.has(b);
}

export function parseBulkRedirectPaste(text: string): RedirectInputRow[] {
  if (!text || text.trim() === "") {
    return [];
  }

  const lines = text.split(/\r?\n/);
  const results: RedirectInputRow[] = [];
  let checkedHeader = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;

    let cells: string[];
    if (line.includes("\t")) {
      cells = line.split("\t");
    } else {
      const parsed = Papa.parse<string[]>(line, {
        header: false,
        skipEmptyLines: true,
      });
      cells = parsed.data[0] ?? line.split(",");
    }

    const col0 = (cells[0] ?? "").trim();
    const col1 = (cells[1] ?? "").trim();

    if (!checkedHeader) {
      checkedHeader = true;
      if (isHeaderPair(col0, col1)) {
        continue;
      }
    }

    results.push({
      from: col0,
      to: col1,
      sourceRow: i + 1,
    });
  }

  return results;
}

export function extractRedirectsFromTable(
  table: ParsedTable
): RedirectInputRow[] {
  if (table.headers.length === 0 || table.rows.length === 0) {
    return [];
  }

  let fromHeader =
    table.headers.find((h) =>
      FROM_HEADER_ALIASES.has(h.trim().toLowerCase())
    ) ?? "";
  let toHeader =
    table.headers.find((h) =>
      TO_HEADER_ALIASES.has(h.trim().toLowerCase())
    ) ?? "";

  if (!fromHeader && table.headers.length >= 1) {
    fromHeader = table.headers[0];
  }
  if (!toHeader && table.headers.length >= 2) {
    toHeader = table.headers.find((h) => h !== fromHeader) ?? table.headers[1];
  }

  return table.rows.map((row, index) => ({
    from: (fromHeader ? row[fromHeader] : "") ?? "",
    to: (toHeader ? row[toHeader] : "") ?? "",
    sourceRow: index + 1,
  }));
}

interface CandidateRedirect {
  rowIndex: number;
  from: string;
  to: string;
  fromKey: string;
  toKey: string;
}

interface ResolvedChainInfo {
  finalTo: string;
  finalToKey: string;
  hopCount: number;
  isLoop: boolean;
}

export function processRedirects(inputs: RedirectInputRow[]): RedirectResult {
  const candidates: CandidateRedirect[] = [];
  const candidateByFrom = new Map<string, CandidateRedirect>();
  const warnings: RedirectWarning[] = [];

  let duplicatesRemoved = 0;
  let selfRedirectsDropped = 0;
  let chainsFlattened = 0;
  let loopsDropped = 0;
  let warningSeq = 0;

  const pushWarning = (warning: Omit<RedirectWarning, "id">): void => {
    warningSeq += 1;
    warnings.push({
      id: `redir-warn-${warningSeq}`,
      ...warning,
    });
  };

  for (let i = 0; i < inputs.length; i += 1) {
    const input = inputs[i];
    const rowIndex = input.sourceRow ?? i + 1;
    const from = normalizeRedirectPath(input.from);
    const to = normalizeRedirectPath(input.to);

    if (!from && !to) {
      continue;
    }

    if (!from || !to) {
      pushWarning({
        rowIndex,
        from,
        to,
        code: "INVALID_ROW",
        message: `Row ${rowIndex} is missing a "${!from ? "Redirect from" : "Redirect to"}" path and was skipped.`,
      });
      continue;
    }

    const fromKey = from.toLowerCase();
    const toKey = to.toLowerCase();

    if (fromKey === toKey) {
      selfRedirectsDropped += 1;
      pushWarning({
        rowIndex,
        from,
        to,
        code: "SELF_REDIRECT_DROPPED",
        message: `Dropped self-redirect "${from}" -> "${to}" on row ${rowIndex}.`,
      });
      continue;
    }

    if (candidateByFrom.has(fromKey)) {
      duplicatesRemoved += 1;
      pushWarning({
        rowIndex,
        from,
        to,
        code: "DUPLICATE_REMOVED",
        message: `Removed duplicate redirect from "${from}" on row ${rowIndex} (kept first occurrence).`,
      });
      continue;
    }

    const candidate: CandidateRedirect = {
      rowIndex,
      from,
      to,
      fromKey,
      toKey,
    };
    candidateByFrom.set(fromKey, candidate);
    candidates.push(candidate);
  }

  // Pass 2: O(N) memoized redirect graph resolution (detects multi-hop loops & flattens A -> B -> C chains)
  const resolvedCache = new Map<string, ResolvedChainInfo>();

  const resolveCandidate = (startKey: string): ResolvedChainInfo => {
    const cached = resolvedCache.get(startKey);
    if (cached) return cached;

    const pathNodes: CandidateRedirect[] = [];
    const pathIndexByKey = new Map<string, number>();

    let currKey = startKey;
    while (candidateByFrom.has(currKey)) {
      const existingCached = resolvedCache.get(currKey);
      if (existingCached) {
        // Propagate cached destination back through pathNodes in O(1) per node
        for (let k = pathNodes.length - 1; k >= 0; k -= 1) {
          const node = pathNodes[k];
          resolvedCache.set(node.fromKey, {
            finalTo: existingCached.finalTo,
            finalToKey: existingCached.finalToKey,
            hopCount: existingCached.hopCount + (pathNodes.length - k),
            isLoop: existingCached.isLoop,
          });
        }
        return resolvedCache.get(startKey)!;
      }

      if (pathIndexByKey.has(currKey)) {
        // Cycle detected! Every node leading into or within the cycle resolves to isLoop = true
        for (const node of pathNodes) {
          resolvedCache.set(node.fromKey, {
            finalTo: node.to,
            finalToKey: node.toKey,
            hopCount: pathNodes.length,
            isLoop: true,
          });
        }
        return resolvedCache.get(startKey)!;
      }

      const node = candidateByFrom.get(currKey)!;
      pathIndexByKey.set(currKey, pathNodes.length);
      pathNodes.push(node);
      currKey = node.toKey;
    }

    const lastNode = pathNodes[pathNodes.length - 1];
    const finalTo = lastNode.to;
    const finalToKey = lastNode.toKey;

    for (let k = pathNodes.length - 1; k >= 0; k -= 1) {
      const node = pathNodes[k];
      resolvedCache.set(node.fromKey, {
        finalTo,
        finalToKey,
        hopCount: pathNodes.length - k,
        isLoop: false,
      });
    }

    return resolvedCache.get(startKey)!;
  };

  const rows: RedirectOutputRow[] = [];

  for (const candidate of candidates) {
    const resolved = resolveCandidate(candidate.fromKey);

    if (resolved.isLoop) {
      loopsDropped += 1;
      pushWarning({
        rowIndex: candidate.rowIndex,
        from: candidate.from,
        to: candidate.to,
        code: "REDIRECT_LOOP",
        message: `Dropped multi-hop redirect loop starting at "${candidate.from}" -> "${candidate.to}" on row ${candidate.rowIndex}.`,
      });
      continue;
    }

    const currentTo = resolved.finalTo;

    if (resolved.hopCount > 1) {
      chainsFlattened += 1;
      pushWarning({
        rowIndex: candidate.rowIndex,
        from: candidate.from,
        to: currentTo,
        code: "REDIRECT_CHAIN",
        message: `Flattened ${resolved.hopCount}-hop redirect chain from "${candidate.from}" (via "${candidate.to}") directly to "${currentTo}" on row ${candidate.rowIndex}.`,
      });
    }

    const pathOnlyLower = candidate.fromKey.split("?")[0];
    const reservedMatch = findReservedShopifyRoute(pathOnlyLower);

    let hasReservedWarning = false;
    let warningMessage: string | undefined;

    if (reservedMatch) {
      hasReservedWarning = true;
      warningMessage = `Shopify reserves "${reservedMatch}" paths and will ignore redirects from "${candidate.from}".`;
      pushWarning({
        rowIndex: candidate.rowIndex,
        from: candidate.from,
        to: currentTo,
        code: "RESERVED_PATH",
        message: warningMessage,
      });
    }

    // Shopify limitation: URLs ending in .html cannot redirect to the identical path without .html
    const toPathOnlyLower = currentTo.toLowerCase().split("?")[0];
    if (
      pathOnlyLower.endsWith(".html") &&
      pathOnlyLower.slice(0, -5) === toPathOnlyLower
    ) {
      const htmlWarning = `Shopify cannot redirect "${candidate.from}" to the same path without ".html" ("${currentTo}").`;
      if (!warningMessage) {
        warningMessage = htmlWarning;
      }
      hasReservedWarning = true;
      pushWarning({
        rowIndex: candidate.rowIndex,
        from: candidate.from,
        to: currentTo,
        code: "RESERVED_PATH",
        message: htmlWarning,
      });
    }

    rows.push({
      from: candidate.from,
      to: currentTo,
      hasReservedWarning,
      ...(warningMessage ? { warningMessage } : {}),
    });
  }

  return {
    rows,
    stats: {
      validRedirects: rows.length,
      duplicatesRemoved,
      selfRedirectsDropped,
      chainsFlattened,
      loopsDropped,
      warnings: warnings.length,
    },
    warnings,
  };
}

export function exportRedirectsCsv(rows: RedirectOutputRow[]): string {
  return Papa.unparse(
    {
      fields: [...SHOPIFY_REDIRECT_HEADERS],
      data: rows.map((row) => [row.from, row.to]),
    },
    {
      quotes: false,
      quoteChar: '"',
      escapeChar: '"',
      delimiter: ",",
      header: true,
      newline: "\n",
    }
  );
}
