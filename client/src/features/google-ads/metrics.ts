import type { DistributionField, GoogleAdsMetrics, GoogleAdsRow, NumericField, PeriodFilter } from "./types";

export function canFilterByPeriod(rows: GoogleAdsRow[]): boolean {
  return rows.length > 0 && rows.every(row => row.date !== null);
}

export function filterGoogleAdsRows(
  rows: GoogleAdsRow[],
  period: PeriodFilter,
  campaign: string,
  today = new Date(),
): GoogleAdsRow[] {
  const campaignRows = campaign === "all"
    ? rows
    : rows.filter(row => (row.campaign ?? "") === campaign);

  if (period === "all") return campaignRows;
  if (!canFilterByPeriod(campaignRows)) return [];

  const days = period === "last7" ? 7 : 30;
  const endKey = toDateKey(today);
  const startKey = shiftDateKey(endKey, -(days - 1));
  return campaignRows.filter(row => row.date !== null && row.date >= startKey && row.date <= endKey);
}

function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function shiftDateKey(dateKey: string, offset: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + offset);
  return toDateKey(date);
}

function sumField(
  rows: GoogleAdsRow[],
  field: NumericField,
): number | null {
  if (rows.length === 0 || rows.some(row => !row.available[field] || row[field] === null)) return null;
  return rows.reduce((total, row) => total + (row[field] ?? 0), 0);
}

export function sumDistributionMetric(rows: GoogleAdsRow[], field: DistributionField): number | null {
  if (rows.length === 0 || rows.some(row => row[field] == null)) return null;
  return rows.reduce((total, row) => total + (row[field] ?? 0), 0);
}

export function calculateMetrics(rows: GoogleAdsRow[]): GoogleAdsMetrics {
  const investment = sumField(rows, "investment");
  const impressions = sumField(rows, "impressions");
  const clicks = sumField(rows, "clicks");
  const conversions = sumField(rows, "conversions");
  const conversionValue = sumField(rows, "conversionValue");

  return {
    investment,
    impressions,
    clicks,
    ctr: clicks !== null && impressions !== null && impressions > 0 ? clicks / impressions : null,
    averageCpc: investment !== null && clicks !== null && clicks > 0 ? investment / clicks : null,
    conversions,
    costPerConversion: investment !== null && conversions !== null && conversions > 0
      ? investment / conversions
      : null,
    conversionValue,
    roas: conversionValue !== null && investment !== null && investment > 0
      ? conversionValue / investment
      : null,
  };
}

export interface PeriodComparison {
  previousMetrics: GoogleAdsMetrics;
  changes: Record<keyof GoogleAdsMetrics, number | null>;
  label: string;
}

function hasDailyCoverage(rows: GoogleAdsRow[], startKey: string, days: number): boolean {
  const dates = new Set(rows.map(row => row.date).filter((date): date is string => date !== null));
  return Array.from({ length: days }, (_, index) => shiftDateKey(startKey, index)).every(date => dates.has(date));
}

function relativeChange(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous <= 0) return null;
  return current / previous - 1;
}

/**
 * Compare the selected 7/30-day interval with the immediately preceding interval only
 * when every calendar day in both ranges has at least one imported row.
 */
export function compareWithPreviousPeriod(
  rows: GoogleAdsRow[],
  period: PeriodFilter,
  campaign: string,
  today = new Date(),
): PeriodComparison | null {
  if (period === "all" || !canFilterByPeriod(rows)) return null;
  const scopedRows = campaign === "all"
    ? rows
    : rows.filter(row => (row.campaign ?? "") === campaign);
  if (!canFilterByPeriod(scopedRows)) return null;

  const days = period === "last7" ? 7 : 30;
  const currentEnd = toDateKey(today);
  const currentStart = shiftDateKey(currentEnd, -(days - 1));
  const previousEnd = shiftDateKey(currentStart, -1);
  const previousStart = shiftDateKey(previousEnd, -(days - 1));
  const rowsInRange = (start: string, end: string) => scopedRows.filter(
    row => row.date !== null && row.date >= start && row.date <= end,
  );
  const currentRows = rowsInRange(currentStart, currentEnd);
  const previousRows = rowsInRange(previousStart, previousEnd);

  if (!hasDailyCoverage(currentRows, currentStart, days) || !hasDailyCoverage(previousRows, previousStart, days)) {
    return null;
  }

  const current = calculateMetrics(currentRows);
  const previousMetrics = calculateMetrics(previousRows);
  const changes: Record<keyof GoogleAdsMetrics, number | null> = {
    investment: relativeChange(current.investment, previousMetrics.investment),
    impressions: relativeChange(current.impressions, previousMetrics.impressions),
    clicks: relativeChange(current.clicks, previousMetrics.clicks),
    ctr: relativeChange(current.ctr, previousMetrics.ctr),
    averageCpc: relativeChange(current.averageCpc, previousMetrics.averageCpc),
    conversions: relativeChange(current.conversions, previousMetrics.conversions),
    costPerConversion: relativeChange(current.costPerConversion, previousMetrics.costPerConversion),
    conversionValue: relativeChange(current.conversionValue, previousMetrics.conversionValue),
    roas: relativeChange(current.roas, previousMetrics.roas),
  };

  if (Object.values(changes).every(change => change === null)) return null;
  return {
    previousMetrics,
    changes,
    label: period === "last7" ? "vs. 7 dias anteriores" : "vs. 30 dias anteriores",
  };
}

export interface CampaignMetrics {
  campaign: string | null;
  metrics: GoogleAdsMetrics;
}

export function groupByCampaign(rows: GoogleAdsRow[]): CampaignMetrics[] {
  const grouped = new Map<string, GoogleAdsRow[]>();
  for (const row of rows) {
    const key = row.campaign ?? "";
    const current = grouped.get(key) ?? [];
    current.push(row);
    grouped.set(key, current);
  }

  return [...grouped.entries()]
    .map(([campaign, campaignRows]) => ({
      campaign: campaign || null,
      metrics: calculateMetrics(campaignRows),
    }))
    .sort((a, b) => (b.metrics.investment ?? -Infinity) - (a.metrics.investment ?? -Infinity));
}
