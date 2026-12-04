import { toPng } from "html-to-image";
import type { CampaignMetrics } from "./metrics";
import type { GoogleAdsMetrics, PeriodFilter } from "./types";

export interface ExportLabels {
  period: PeriodFilter;
  campaign: string;
}

const periodLabels: Record<PeriodFilter, string> = {
  all: "Arquivo inteiro",
  last7: "Últimos 7 dias",
  last30: "Últimos 30 dias",
};

function display(value: number | null, mode: "number" | "percent" | "ratio" = "number"): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (mode === "percent") {
    return new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 }).format(value);
  }
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: mode === "ratio" ? 2 : 2 }).format(value);
}

export function buildAnalysisText(metrics: GoogleAdsMetrics, labels: ExportLabels): string {
  const campaignLabel = labels.campaign === "all" ? "Todas as campanhas" : labels.campaign || "Campanha não identificada";
  const rows = [
    "Google Ads · Análise de performance",
    `Período: ${periodLabels[labels.period]}`,
    `Campanha: ${campaignLabel}`,
    "",
    `Investimento: ${display(metrics.investment)}`,
    `Impressões: ${display(metrics.impressions)}`,
    `Cliques: ${display(metrics.clicks)}`,
    `CTR: ${display(metrics.ctr, "percent")}`,
    `CPC médio: ${display(metrics.averageCpc)}`,
    `Conversões: ${display(metrics.conversions)}`,
    `Custo por conversão: ${display(metrics.costPerConversion)}`,
    `Valor de conversão: ${display(metrics.conversionValue)}`,
    `ROAS: ${display(metrics.roas, "ratio")}`,
    "",
    "Fonte: arquivos importados do Google Ads. Não foram usados dados de Meta Ads.",
  ];
  return rows.join("\n");
}

function csvCell(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildCampaignCsv(rows: CampaignMetrics[]): string {
  const header = [
    "Campanha",
    "Investimento",
    "Impressões",
    "Cliques",
    "CTR",
    "CPC médio",
    "Conversões",
    "Custo por conversão",
    "Valor de conversão",
    "ROAS",
  ];
  const lines = rows.map(({ campaign, metrics }) => [
    campaign ?? "Campanha não identificada",
    metrics.investment,
    metrics.impressions,
    metrics.clicks,
    metrics.ctr,
    metrics.averageCpc,
    metrics.conversions,
    metrics.costPerConversion,
    metrics.conversionValue,
    metrics.roas,
  ].map(csvCell).join(","));
  return `\uFEFF${[header.map(csvCell).join(","), ...lines].join("\r\n")}`;
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadAnalysis(metrics: GoogleAdsMetrics, labels: ExportLabels): void {
  downloadBlob(new Blob([buildAnalysisText(metrics, labels)], { type: "text/plain;charset=utf-8" }), "google-ads-analise.txt");
}

export function downloadCampaignCsv(rows: CampaignMetrics[]): void {
  downloadBlob(new Blob([buildCampaignCsv(rows)], { type: "text/csv;charset=utf-8" }), "google-ads-campanhas.csv");
}

export function buildDetailCsv(rows: CampaignMetrics[], totals: GoogleAdsMetrics): string {
  const header = ["Nome da campanha", "Valor gasto", "Conversões"];
  const lines = rows.map(({ campaign, metrics }) => [
    campaign ?? "Campanha não identificada",
    metrics.investment,
    metrics.conversions,
  ].map(csvCell).join(","));
  lines.push(["Total filtrado", totals.investment, totals.conversions].map(csvCell).join(","));
  return `\uFEFF${[header.map(csvCell).join(","), ...lines].join("\r\n")}`;
}

export function downloadDetailCsv(rows: CampaignMetrics[], totals: GoogleAdsMetrics): void {
  downloadBlob(new Blob([buildDetailCsv(rows, totals)], { type: "text/csv;charset=utf-8" }), "google-ads-detalhamento.csv");
}

export async function downloadPerformanceImage(element: HTMLElement): Promise<void> {
  const dataUrl = await toPng(element, {
    backgroundColor: "#f3f5f9",
    pixelRatio: 2,
    cacheBust: true,
  });
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = "google-ads-desempenho.png";
  anchor.click();
}
