import { describe, expect, it } from "vitest";
import { buildDetailCsv } from "./exports";
import { calculateMetrics, filterGoogleAdsRows, groupByCampaign } from "./metrics";
import type { GoogleAdsRow } from "./types";

const available = {
  investment: true,
  impressions: true,
  clicks: true,
  conversions: true,
  conversionValue: true,
};

function reportRow(campaign: string, investment: number, conversions: number): GoogleAdsRow {
  return {
    campaign,
    date: "2026-10-19",
    investment,
    impressions: 100,
    clicks: 10,
    conversions,
    conversionValue: investment * 2,
    available: { ...available },
  };
}

describe("Detalhamento Google Ads", () => {
  it("respeita o filtro e exporta nome, valor gasto, conversões e total no final", () => {
    const rows = [reportRow("Campanha A", 100, 5), reportRow("Campanha B", 250, 8)];
    const filtered = filterGoogleAdsRows(rows, "all", "Campanha A");
    const campaigns = groupByCampaign(filtered);
    const totals = calculateMetrics(filtered);
    const csv = buildDetailCsv(campaigns, totals);

    expect(csv).toContain('"Nome da campanha","Valor gasto","Conversões"');
    expect(csv).toContain('"Campanha A","100","5"');
    expect(csv).toContain('"Total filtrado","100","5"');
    expect(csv).not.toContain("Campanha B");
  });
});
