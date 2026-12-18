import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { ParsedTable } from "./types";

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function coerceCellToString(cell: unknown): string {
  if (cell === null || cell === undefined) {
    return "";
  }
  return String(cell);
}

function deduplicateHeaders(rawHeaders: string[]): string[] {
  const counts = new Map<string, number>();
  const used = new Set<string>();

  return rawHeaders.map((raw, index) => {
    const trimmed = raw.trim();
    const base = trimmed !== "" ? trimmed : `Column ${index + 1}`;
    const prevCount = counts.get(base) ?? 0;

    if (prevCount === 0 && !used.has(base)) {
      counts.set(base, 1);
      used.add(base);
      return base;
    }

    let suffix = prevCount + 1;
    let candidate = `${base} (${suffix})`;
    while (used.has(candidate)) {
      suffix += 1;
      candidate = `${base} (${suffix})`;
    }
    counts.set(base, suffix);
    used.add(candidate);
    return candidate;
  });
}

function buildParsedTableFromMatrix(
  matrix: string[][],
  fileName: string,
  sheetName?: string
): ParsedTable {
  const nonEmptyRows = matrix.filter((row) =>
    row.some((cell) => cell.trim() !== "")
  );

  if (nonEmptyRows.length === 0) {
    return {
      fileName,
      ...(sheetName !== undefined ? { sheetName } : {}),
      headers: [],
      rows: [],
      rowCount: 0,
    };
  }

  const rawHeaders = nonEmptyRows[0];
  const headers = deduplicateHeaders(rawHeaders);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < nonEmptyRows.length; i += 1) {
    const rawRow = nonEmptyRows[i];
    const record: Record<string, string> = {};
    let hasAnyContent = false;

    for (let col = 0; col < headers.length; col += 1) {
      const value = col < rawRow.length ? rawRow[col] : "";
      if (value.trim() !== "") {
        hasAnyContent = true;
      }
      record[headers[col]] = value;
    }

    if (hasAnyContent) {
      rows.push(record);
    }
  }

  return {
    fileName,
    ...(sheetName !== undefined ? { sheetName } : {}),
    headers,
    rows,
    rowCount: rows.length,
  };
}

export function parseCsvString(
  csvText: string,
  fileName = "upload.csv"
): ParsedTable {
  const cleaned = stripBom(csvText);
  if (cleaned.trim() === "") {
    return {
      fileName,
      headers: [],
      rows: [],
      rowCount: 0,
    };
  }

  const parsed = Papa.parse<string[]>(cleaned, {
    header: false,
    skipEmptyLines: "greedy",
  });

  const matrix: string[][] = (parsed.data ?? []).map((row) =>
    Array.isArray(row) ? row.map(coerceCellToString) : []
  );

  return buildParsedTableFromMatrix(matrix, fileName);
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedTable> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls")) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });

    let headerOnlyFallback: { sheetName: string; matrix: string[][] } | null =
      null;

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;

      const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: "",
        raw: false,
      });

      const matrix: string[][] = rawMatrix
        .map((row) =>
          Array.isArray(row) ? row.map(coerceCellToString) : []
        )
        .filter((row) => row.some((cell) => cell.trim() !== ""));

      if (matrix.length >= 2) {
        return buildParsedTableFromMatrix(matrix, file.name, sheetName);
      }

      if (matrix.length === 1 && headerOnlyFallback === null) {
        headerOnlyFallback = { sheetName, matrix };
      }
    }

    if (headerOnlyFallback !== null) {
      return buildParsedTableFromMatrix(
        headerOnlyFallback.matrix,
        file.name,
        headerOnlyFallback.sheetName
      );
    }

    return {
      fileName: file.name,
      sheetName: workbook.SheetNames[0],
      headers: [],
      rows: [],
      rowCount: 0,
    };
  }

  const text = await file.text();
  return parseCsvString(text, file.name);
}

export function exportToCsvString(
  headers: string[],
  rows: Record<string, string>[]
): string {
  return Papa.unparse(
    {
      fields: headers,
      data: rows.map((row) => headers.map((header) => row[header] ?? "")),
    },
    {
      quotes: false,
      quoteChar: '"',
      escapeChar: '"',
      delimiter: ",",
      header: true,
      newline: "\r\n",
    }
  );
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  const safeName = filename.toLowerCase().endsWith(".csv")
    ? filename
    : `${filename}.csv`;

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = safeName;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
