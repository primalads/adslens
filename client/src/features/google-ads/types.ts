export const NUMERIC_FIELDS = [
  "investment",
  "impressions",
  "clicks",
  "conversions",
  "conversionValue",
] as const;

export type NumericField = (typeof NUMERIC_FIELDS)[number];
export type GoogleAdsField = NumericField | "campaign" | "date";

export type Availability = Record<NumericField, boolean>;

export interface GoogleAdsRow {
  campaign: string | null;
  date: string | null;
  investment: number | null;
  impressions: number | null;
  clicks: number | null;
  conversions: number | null;
  conversionValue: number | null;
  available: Availability;
}

export type ColumnMap = Partial<Record<GoogleAdsField, number>>;

export interface ParsedGoogleAdsFile {
  fileName: string;
  rows: GoogleAdsRow[];
  columnMap: ColumnMap;
}

export interface GoogleAdsMetrics {
  investment: number | null;
  impressions: number | null;
  clicks: number | null;
  ctr: number | null;
  averageCpc: number | null;
  conversions: number | null;
  costPerConversion: number | null;
  conversionValue: number | null;
  roas: number | null;
}

export type PeriodFilter = "all" | "last7" | "last30";
