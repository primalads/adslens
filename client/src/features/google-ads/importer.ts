import type * as XLSXTypes from "xlsx";
import { DISTRIBUTION_FIELDS, NUMERIC_FIELDS } from "./types";
import type {
  Availability,
  ColumnMap,
  GoogleAdsField,
  GoogleAdsRow,
  NumericField,
  ParsedGoogleAdsFile,
} from "./types";

const FIELD_ALIASES: Record<GoogleAdsField, string[]> = {
  campaign: ["campaign", "campaign name", "campanha", "nome da campanha"],
  date: ["day", "date", "data", "dia"],
  investment: ["cost", "custo", "investment", "investimento", "spend", "valor gasto"],
  impressions: ["impressions", "impr", "impr.", "impressoes", "exibicoes"],
  clicks: ["clicks", "cliques"],
  // Deliberately exclude "all conversions", "all conv." and conversion subtypes.
  conversions: ["conversions", "conversoes"],
  conversionValue: [
    "conversion value",
    "conv. value",
    "conv value",
    "valor de conversao",
    "valor da conversao",
    "valor conv",
    "valor de conversao total",
  ],
  engagements: ["engagements", "engajamentos", "engajamento", "interacoes de engajamento"],
  videoViews: ["trueview views", "visualizacoes trueview", "video views", "visualizacoes de video", "views", "visualizacoes"],
};

const SEGMENT_KEYS = ["male", "female", "unknown"] as const;
type SegmentKey = (typeof SEGMENT_KEYS)[number];
type SegmentableField = "impressions" | "clicks" | "conversions" | "conversionValue";
type SegmentIndexes = Partial<Record<SegmentKey, number>>;
interface SegmentedColumns {
  metrics: Partial<Record<SegmentableField, SegmentIndexes>>;
}

const SEGMENT_PREFIXES: Record<string, SegmentKey> = {
  masculino: "male",
  male: "male",
  feminino: "female",
  female: "female",
  desconhecida: "unknown",
  desconhecido: "unknown",
  unknown: "unknown",
};

const SEGMENT_METRIC_ALIASES: Record<SegmentableField, string[]> = {
  impressions: ["impressions", "impr", "impressoes", "exibicoes"],
  clicks: ["clicks", "cliques"],
  conversions: ["conversions", "conversoes"],
  conversionValue: ["conversion value", "conv value", "valor conv", "valor de conversao", "valor da conversao"],
};

export function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .replace(/^\uFEFF/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function identifyColumns(headers: unknown[]): ColumnMap {
  const normalized = headers.map(normalizeHeader);
  const result: ColumnMap = {};

  for (const field of Object.keys(FIELD_ALIASES) as GoogleAdsField[]) {
    const aliases = FIELD_ALIASES[field].map(normalizeHeader);
    let bestIndex = -1;
    let bestRank = Number.POSITIVE_INFINITY;

    normalized.forEach((header, index) => {
      const rank = aliases.indexOf(header);
      if (rank !== -1 && rank < bestRank) {
        bestIndex = index;
        bestRank = rank;
      }
    });

    if (bestIndex !== -1) result[field] = bestIndex;
  }

  return result;
}

function identifySegmentedColumns(headers: unknown[]): SegmentedColumns {
  const result: SegmentedColumns = { metrics: {} };

  headers.forEach((rawHeader, index) => {
    const [prefix, ...suffixParts] = normalizeHeader(rawHeader).split(" ");
    const segment = SEGMENT_PREFIXES[prefix];
    if (!segment || suffixParts.length === 0) return;
    const suffix = suffixParts.join(" ");

    for (const field of Object.keys(SEGMENT_METRIC_ALIASES) as SegmentableField[]) {
      const aliases = SEGMENT_METRIC_ALIASES[field].map(normalizeHeader);
      if (!aliases.includes(suffix)) continue;
      const indexes = result.metrics[field] ?? {};
      if (indexes[segment] === undefined) indexes[segment] = index;
      result.metrics[field] = indexes;
      break;
    }
  });

  return result;
}

function hasCompleteSegments(indexes: SegmentIndexes | undefined): boolean {
  return SEGMENT_KEYS.every(segment => indexes?.[segment] !== undefined);
}

function supportsMetric(field: NumericField, columns: ColumnMap, segments: SegmentedColumns): boolean {
  if (columns[field] !== undefined) return true;
  if (field === "investment") return false;
  return hasCompleteSegments(segments.metrics[field]);
}

export function inferNumberLocale(headers: unknown[]): "pt-BR" | "en-US" | undefined {
  const segmentPrefixPattern = /^(?:masculino|masculina|feminino|feminina|desconhecida|desconhecido|male|female|unknown)\s+/;
  const normalized = new Set(headers.map(header => normalizeHeader(header).replace(segmentPrefixPattern, "")));
  const portugueseHints = ["campanha", "impressoes", "cliques", "conversoes", "custo", "investimento", "valor de conversao", "data", "dia"];
  const englishHints = ["campaign", "impressions", "clicks", "conversions", "cost", "investment", "spend", "conversion value", "date", "day"];
  const hasPortuguese = portugueseHints.some(header => normalized.has(header));
  const hasEnglish = englishHints.some(header => normalized.has(header));
  if (hasPortuguese && !hasEnglish) return "pt-BR";
  if (hasEnglish && !hasPortuguese) return "en-US";
  return undefined;
}

export function parseNumber(value: unknown, locale?: "pt-BR" | "en-US"): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;

  let text = value.trim().replace(/[\u00A0\u202F\s]/g, "");
  if (!text || text === "—" || text === "–" || text === "-") return null;

  const negativeByParentheses = /^\(.*\)$/.test(text);
  text = text
    .replace(/[()]/g, "")
    .replace(/[^0-9,\.\-+]/g, "");
  if (!text || !/[0-9]/.test(text)) return null;

  const lastComma = text.lastIndexOf(",");
  const lastDot = text.lastIndexOf(".");
  if (lastComma !== -1 && lastDot !== -1) {
    const decimalSeparator = lastComma > lastDot ? "," : ".";
    const groupingSeparator = decimalSeparator === "," ? "." : ",";
    text = text.split(groupingSeparator).join("");
    if (decimalSeparator === ",") text = text.replace(",", ".");
  } else {
    const separator = lastComma !== -1 ? "," : lastDot !== -1 ? "." : null;
    if (separator) {
      const parts = text.split(separator);
      const trailingGroups = parts.slice(1);
      const isRepeatedThousands = parts.length > 2 && trailingGroups.every(part => /^\d{3}$/.test(part));
      if (isRepeatedThousands) {
        text = parts.join("");
      } else {
        const integer = parts.slice(0, -1).join("");
        const fraction = parts.at(-1) ?? "";
        const fractionLength = fraction.length;
        const integerMagnitude = integer.replace(/^[-+]/, "");
        const isDecimal = fractionLength > 3
          || (locale === "pt-BR"
            ? separator === ","
            : locale === "en-US"
              ? separator === "."
              : fractionLength > 0 && (fractionLength <= 2 || integerMagnitude === "0" || integerMagnitude.length > 3));
        text = isDecimal ? `${integer}.${fraction}` : parts.join("");
      }
    }
  }

  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return null;
  return negativeByParentheses ? -Math.abs(parsed) : parsed;
}

export function parseDate(value: unknown, locale?: "pt-BR" | "en-US"): string | null {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return [value.getFullYear(), String(value.getMonth() + 1).padStart(2, "0"), String(value.getDate()).padStart(2, "0")].join("-");
  }

  const text = String(value ?? "").trim();
  if (!text || text === "—" || text === "-") return null;

  const iso = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    return validDateKey(year, month, day);
  }

  const numeric = text.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/);
  if (numeric) {
    const first = Number(numeric[1]);
    const second = Number(numeric[2]);
    let year = Number(numeric[3]);
    if (year < 100) year += year >= 70 ? 1900 : 2000;

    // Use an unambiguous component when possible; otherwise follow the report's header language.
    const month = first > 12 ? second : second > 12 ? first : locale === "en-US" ? first : second;
    const day = first > 12 ? first : second > 12 ? second : locale === "en-US" ? second : first;
    return validDateKey(year, month, day);
  }

  const parsed = new Date(text);
  if (!Number.isFinite(parsed.getTime())) return null;
  return [parsed.getFullYear(), String(parsed.getMonth() + 1).padStart(2, "0"), String(parsed.getDate()).padStart(2, "0")].join("-");
}

function validDateKey(year: number, month: number, day: number): string | null {
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getCell(row: unknown[], index: number | undefined): unknown {
  return index === undefined ? null : row[index];
}

function getCellText(value: unknown): string | null {
  const text = String(value ?? "").trim();
  return text ? text : null;
}

function findHeaderRow(rows: unknown[][]): { index: number; columns: ColumnMap; segments: SegmentedColumns } | null {
  for (let index = 0; index < Math.min(rows.length, 50); index += 1) {
    const headers = rows[index] ?? [];
    const columns = identifyColumns(headers);
    const segments = identifySegmentedColumns(headers);
    const hasMetric = NUMERIC_FIELDS.some(field => supportsMetric(field, columns, segments))
      || DISTRIBUTION_FIELDS.some(field => columns[field] !== undefined);
    if (hasMetric) return { index, columns, segments };
  }
  return null;
}

function isSummaryRow(row: unknown[], campaignIndex: number | undefined): boolean {
  const candidateIndexes = new Set([0, 1, 2, campaignIndex].filter((index): index is number => index !== undefined));
  return [...candidateIndexes].some(index => {
    const label = String(row[index] ?? "").trim();
    return /^(?:grand\s+total|sub\s*total|total)(?:\b|:|$)/i.test(label);
  });
}

function sumSegmentedMetric(
  row: unknown[],
  field: SegmentableField,
  segments: SegmentedColumns,
  locale?: "pt-BR" | "en-US",
): number | null {
  const indexes = segments.metrics[field];
  if (!hasCompleteSegments(indexes)) return null;

  let total = 0;
  for (const segment of SEGMENT_KEYS) {
    const index = indexes?.[segment];
    if (index === undefined) return null;
    const value = parseNumber(row[index], locale);
    if (value === null) return null;
    total += value;
  }
  return Number.isFinite(total) ? total : null;
}

function parseMetricValue(
  row: unknown[],
  field: NumericField,
  columns: ColumnMap,
  segments: SegmentedColumns,
  locale?: "pt-BR" | "en-US",
): number | null {
  const directIndex = columns[field];
  if (directIndex !== undefined) return parseNumber(row[directIndex], locale);
  if (field === "investment") return null;
  return sumSegmentedMetric(row, field, segments, locale);
}

function parseVerticalSummary(rows: unknown[][], fileName: string): ParsedGoogleAdsFile | null {
  const entries: Array<{ field: GoogleAdsField; label: unknown; value: unknown; valueColumn: number }> = [];

  for (const row of rows) {
    const labels = row.flatMap((cell, column) => {
      const mapped = identifyColumns([cell]);
      const field = Object.keys(mapped)[0] as GoogleAdsField | undefined;
      return field ? [{ field, label: cell, column }] : [];
    });
    if (labels.length === 0) continue;
    if (labels.length !== 1) return null;

    const label = labels[0];
    const valueOffset = row.slice(label.column + 1).findIndex(cell => String(cell ?? "").trim() !== "");
    const valueColumn = valueOffset < 0 ? -1 : label.column + 1 + valueOffset;
    entries.push({ field: label.field, label: label.label, value: valueColumn < 0 ? null : row[valueColumn], valueColumn });
  }

  const fields = new Set(entries.map(entry => entry.field));
  const metricCount = [...NUMERIC_FIELDS, ...DISTRIBUTION_FIELDS].filter(field => fields.has(field)).length;
  if (!fields.has("campaign") || metricCount < 2) return null;
  if (fields.size !== entries.length) {
    throw new Error("A planilha vertical contém campos repetidos e não pode ser mapeada sem ambiguidades.");
  }

  const byField = new Map(entries.map(entry => [entry.field, entry]));
  const valueFor = (field: GoogleAdsField): unknown => byField.get(field)?.value ?? null;
  const numberLocale = inferNumberLocale(entries.map(entry => entry.label));
  const available = Object.fromEntries(
    NUMERIC_FIELDS.map(field => [field, fields.has(field)]),
  ) as Availability;
  const row: GoogleAdsRow = {
    campaign: getCellText(valueFor("campaign")),
    date: parseDate(valueFor("date"), numberLocale),
    investment: parseNumber(valueFor("investment"), numberLocale),
    impressions: parseNumber(valueFor("impressions"), numberLocale),
    clicks: parseNumber(valueFor("clicks"), numberLocale),
    conversions: parseNumber(valueFor("conversions"), numberLocale),
    conversionValue: parseNumber(valueFor("conversionValue"), numberLocale),
    engagements: parseNumber(valueFor("engagements"), numberLocale),
    videoViews: parseNumber(valueFor("videoViews"), numberLocale),
    available,
  };
  const columnMap = Object.fromEntries(
    entries.filter(entry => entry.valueColumn >= 0).map(entry => [entry.field, entry.valueColumn]),
  ) as ColumnMap;

  return { fileName, rows: [row], columnMap };
}

function parseSheetRows(rows: unknown[][], fileName: string): ParsedGoogleAdsFile {
  const verticalSummary = parseVerticalSummary(rows, fileName);
  if (verticalSummary) return verticalSummary;

  const header = findHeaderRow(rows);
  if (!header) {
    throw new Error("Não encontrei cabeçalhos de métricas do Google Ads neste arquivo.");
  }

  const available = Object.fromEntries(
    NUMERIC_FIELDS.map(field => [field, supportsMetric(field, header.columns, header.segments)]),
  ) as Availability;
  const numberLocale = inferNumberLocale(rows[header.index] ?? []);

  const records: GoogleAdsRow[] = rows
    .slice(header.index + 1)
    .filter(row => row.some(cell => String(cell ?? "").trim() !== ""))
    .filter(row => !isSummaryRow(row, header.columns.campaign))
    .map(row => ({
      campaign: getCellText(getCell(row, header.columns.campaign)),
      date: parseDate(getCell(row, header.columns.date), numberLocale),
      investment: parseMetricValue(row, "investment", header.columns, header.segments, numberLocale),
      impressions: parseMetricValue(row, "impressions", header.columns, header.segments, numberLocale),
      clicks: parseMetricValue(row, "clicks", header.columns, header.segments, numberLocale),
      conversions: parseMetricValue(row, "conversions", header.columns, header.segments, numberLocale),
      conversionValue: parseMetricValue(row, "conversionValue", header.columns, header.segments, numberLocale),
      engagements: parseNumber(getCell(row, header.columns.engagements), numberLocale),
      videoViews: parseNumber(getCell(row, header.columns.videoViews), numberLocale),
      available,
    }));

  if (records.length === 0) {
    throw new Error("O arquivo contém cabeçalhos reconhecíveis, mas não contém linhas de dados.");
  }

  return { fileName, rows: records, columnMap: header.columns };
}

function decodeCsv(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  }

  const sampleLength = Math.min(bytes.length, 512);
  let evenNulls = 0;
  let oddNulls = 0;
  for (let index = 0; index < sampleLength; index += 1) {
    if (bytes[index] !== 0) continue;
    if (index % 2 === 0) evenNulls += 1;
    else oddNulls += 1;
  }
  if (oddNulls > sampleLength / 5 && evenNulls < sampleLength / 20) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (evenNulls > sampleLength / 5 && oddNulls < sampleLength / 20) {
    return new TextDecoder("utf-16be").decode(bytes);
  }
  return new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, "");
}

export async function parseGoogleAdsFile(file: Pick<File, "name" | "arrayBuffer">): Promise<ParsedGoogleAdsFile> {
  const extension = file.name.split(".").at(-1)?.toLocaleLowerCase("en-US");
  if (!extension || !["csv", "xls", "xlsx"].includes(extension)) {
    throw new Error("Formato não suportado. Selecione um arquivo CSV, XLS ou XLSX.");
  }

  let workbook: XLSXTypes.WorkBook;
  let xlsx: typeof import("xlsx");
  try {
    xlsx = await import("xlsx");
    const data = await file.arrayBuffer();
    const input = extension === "csv"
      ? decodeCsv(data)
      : data;
    workbook = xlsx.read(input, {
      type: extension === "csv" ? "string" : "array",
      cellDates: true,
      raw: true,
    });
  } catch {
    throw new Error("Não foi possível ler o arquivo. Verifique se ele é um CSV ou Excel válido.");
  }

  const sheetName = workbook.SheetNames.find(name => {
    const sheet = workbook.Sheets[name];
    return sheet && xlsx.utils.sheet_to_json(sheet, { header: 1, blankrows: false }).length > 0;
  });
  if (!sheetName) throw new Error("O arquivo não contém uma planilha com dados.");

  const sheet = workbook.Sheets[sheetName];
  const rows = xlsx.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: true,
    blankrows: false,
  });
  return parseSheetRows(rows, file.name);
}
