import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { identifyColumns, inferNumberLocale, parseGoogleAdsFile, parseNumber } from "./importer";
import {
  calculateMetrics,
  canFilterByPeriod,
  compareWithPreviousPeriod,
  filterGoogleAdsRows,
  groupByCampaign,
  sumDistributionMetric,
} from "./metrics";
import type { GoogleAdsRow } from "./types";

function fakeFile(name: string, content: ArrayBuffer): Pick<File, "name" | "arrayBuffer"> {
  return { name, arrayBuffer: async () => content };
}

function bufferFromText(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer as ArrayBuffer;
}

function bufferFromUtf16(text: string, littleEndian: boolean): ArrayBuffer {
  const bytes = new Uint8Array(2 + text.length * 2);
  bytes[0] = littleEndian ? 0xff : 0xfe;
  bytes[1] = littleEndian ? 0xfe : 0xff;
  for (let index = 0; index < text.length; index += 1) {
    const codeUnit = text.charCodeAt(index);
    bytes[2 + index * 2] = littleEndian ? codeUnit & 0xff : codeUnit >> 8;
    bytes[3 + index * 2] = littleEndian ? codeUnit >> 8 : codeUnit & 0xff;
  }
  return bytes.buffer;
}

const completeAvailability = {
  investment: true,
  impressions: true,
  clicks: true,
  conversions: true,
  conversionValue: true,
};

function row(overrides: Partial<GoogleAdsRow> = {}): GoogleAdsRow {
  return {
    campaign: "Brand Search",
    date: "2026-10-19",
    investment: 120,
    impressions: 2000,
    clicks: 100,
    conversions: 10,
    conversionValue: 600,
    available: { ...completeAvailability },
    ...overrides,
  };
}

describe("importação Google Ads", () => {
  it("lê engajamentos e visualizações TrueView sem misturar cliques ou visualizações de 75%", async () => {
    const csv = [
      "Campanha,Cliques,Engajamentos,Visualizações TrueView,Vídeo reproduzido até 75%",
      "Video A,20,7,4,25%",
      "Video B,40,0,0,50%",
    ].join("\n");
    const { rows } = await parseGoogleAdsFile(fakeFile("video.csv", bufferFromText(csv)));

    expect(sumDistributionMetric(rows, "engagements")).toBe(7);
    expect(sumDistributionMetric(rows, "videoViews")).toBe(4);
    expect(sumDistributionMetric([rows[1]], "engagements")).toBe(0);
    expect(sumDistributionMetric([...rows, row({ clicks: 10 })], "videoViews")).toBeNull();
  });

  it("lê CSV em português, preserva acentos de campanha e interpreta números pt-BR", async () => {
    const csv = [
      "Campanha;Data;Custo;Impressões;Cliques;Conversões;Todas as conversões;Valor de conversão",
      "Pesquisa Marca;19/10/2026;1.234,50;2.000;100;10;17;2.469,00",
    ].join("\n");

    const parsed = await parseGoogleAdsFile(fakeFile("google-ads.csv", bufferFromText(csv)));

    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]).toMatchObject({
      campaign: "Pesquisa Marca",
      date: "2026-10-19",
      investment: 1234.5,
      impressions: 2000,
      clicks: 100,
      conversions: 10,
      conversionValue: 2469,
    });
    expect(parsed.columnMap.conversions).toBe(5);
  });

  it("lê o cabeçalho segmentado P_ADS em CSV UTF-16LE com BOM e linhas de título", async () => {
    const headers = [
      "Campanha", "Código da moeda",
      "Masculino_Valor conv.", "Masculino_Valor conv. / custo", "Masculino_Conversões", "Masculino_Impr.", "Masculino_Cliques", "Masculino_CPC méd.", "Masculino_CTR",
      "Feminino_Valor conv.", "Feminino_Valor conv. / custo", "Feminino_Conversões", "Feminino_Impr.", "Feminino_Cliques", "Feminino_CPC méd.", "Feminino_CTR",
      "Desconhecida_Valor conv.", "Desconhecida_Valor conv. / custo", "Desconhecida_Conversões", "Desconhecida_Impr.", "Desconhecida_Cliques", "Desconhecida_CPC méd.", "Desconhecida_CTR",
    ];
    const values = [
      "P_ADS | PESQUISA | FORMULÁRIO", "BRL",
      "11,00", "0,05", "11,00", "704", "62", "3,61", "8,81%",
      "9,00", "0,06", "9,00", "372", "41", "3,65", "11,02%",
      "2,00", "0,02", "2,00", "391", "25", "3,54", "6,39%",
    ];
    const report = [
      "P_ADS RELATÓRIO",
      "1 de novembro de 2026 - 6 de novembro de 2026",
      headers.join("\t"),
      values.join("\t"),
    ].join("\r\n");
    const parsed = await parseGoogleAdsFile(fakeFile("P_ADS RELATÓRIO (1).csv", bufferFromUtf16(report, true)));

    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]).toMatchObject({
      campaign: "P_ADS | PESQUISA | FORMULÁRIO",
      date: null,
      investment: null,
      impressions: 1467,
      clicks: 128,
      conversions: 22,
      conversionValue: 22,
    });
    expect(parsed.rows[0].available).toMatchObject({ investment: false, impressions: true, clicks: true, conversions: true });
    expect(inferNumberLocale(headers)).toBe("pt-BR");
    const metrics = calculateMetrics(parsed.rows);
    expect(metrics.ctr).toBeCloseTo(128 / 1467);
    expect(metrics.averageCpc).toBeNull();
    expect(metrics.costPerConversion).toBeNull();
    expect(metrics.roas).toBeNull();
    expect(canFilterByPeriod(parsed.rows)).toBe(false);
  });

  it("lê P_ADS em CSV UTF-8 separado por vírgulas com decimais pt-BR citados", async () => {
    const headers = [
      "Campanha", "Código da moeda",
      "Masculino_Valor conv.", "Masculino_Valor conv. / custo", "Masculino_Conversões", "Masculino_Impr.", "Masculino_Cliques", "Masculino_CPC méd.", "Masculino_CTR",
      "Feminino_Valor conv.", "Feminino_Valor conv. / custo", "Feminino_Conversões", "Feminino_Impr.", "Feminino_Cliques", "Feminino_CPC méd.", "Feminino_CTR",
      "Desconhecida_Valor conv.", "Desconhecida_Valor conv. / custo", "Desconhecida_Conversões", "Desconhecida_Impr.", "Desconhecida_Cliques", "Desconhecida_CPC méd.", "Desconhecida_CTR",
    ];
    const values = [
      "Campanha de teste", "BRL",
      '"10,00"', '"0,05"', '"1,00"', "100", "8", '"1,25"', '"8,00%"',
      '"20,00"', '"0,10"', '"2,00"', "50", "4", '"5,00"', '"8,00%"',
      '"0,00"', '"0,00"', '"0,00"', "25", "3", '"3,33"', '"12,00%"',
    ];
    const csv = [
      "P_ADS RELATÓRIO",
      "Período do relatório (não são datas diárias)",
      headers.join(","),
      values.join(","),
    ].join("\r\n");
    const parsed = await parseGoogleAdsFile(fakeFile("P_ADS-utf8.csv", bufferFromText(csv)));

    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]).toMatchObject({
      campaign: "Campanha de teste",
      date: null,
      investment: null,
      impressions: 175,
      clicks: 15,
      conversions: 3,
      conversionValue: 30,
    });
    expect(parsed.rows[0].available).toMatchObject({ investment: false, impressions: true, clicks: true, conversions: true });

    const metrics = calculateMetrics(parsed.rows);
    expect(metrics.ctr).toBeCloseTo(15 / 175);
    expect(metrics.averageCpc).toBeNull();
    expect(metrics.costPerConversion).toBeNull();
    expect(metrics.roas).toBeNull();
    expect(canFilterByPeriod(parsed.rows)).toBe(false);
  });

  it("lê UTF-16BE com BOM e não reconhece segmentos incompletos como métrica total", async () => {
    const utf16 = "Campaign\tCost\tImpressions\tClicks\tConversions\r\nSearch\t12\t10\t2\t1";
    const parsed = await parseGoogleAdsFile(fakeFile("utf16be.csv", bufferFromUtf16(utf16, false)));
    expect(parsed.rows[0]).toMatchObject({ campaign: "Search", investment: 12, conversions: 1 });

    const incomplete = [
      "Campanha\tMasculino_Conversões\tFeminino_Conversões",
      "Pesquisa\t8,00\t7,00",
    ].join("\n");
    await expect(parseGoogleAdsFile(fakeFile("segmento-incompleto.csv", bufferFromText(incomplete))))
      .rejects.toThrow("Não encontrei cabeçalhos");
  });

  it("prefere a coluna global Conversões e não soma os segmentos nem Todas as conversões", async () => {
    const csv = [
      "Campaign,Cost,Conversions,All conversions,Male_Conversions,Female_Conversions,Unknown_Conversions",
      "Search,50,10,20,8,7,6",
    ].join("\n");
    const parsed = await parseGoogleAdsFile(fakeFile("global-and-segments.csv", bufferFromText(csv)));
    expect(parsed.rows[0].investment).toBe(50);
    expect(parsed.rows[0].conversions).toBe(10);
  });

  it("lê Excel e mapeia os cabeçalhos em inglês", async () => {
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ["Campaign", "Day", "Cost", "Impressions", "Clicks", "Conversions", "All conversions", "Conv. value"],
      ["Search | Core", new Date(2026, 9, 19), 12.5, 1000, 50, 5, 9, 80],
    ]);
    XLSX.utils.book_append_sheet(workbook, sheet, "Campaign report");
    const content = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

    const parsed = await parseGoogleAdsFile(fakeFile("campaigns.xlsx", content));
    expect(parsed.rows[0]).toMatchObject({
      campaign: "Search | Core",
      date: "2026-10-19",
      investment: 12.5,
      impressions: 1000,
      clicks: 50,
      conversions: 5,
      conversionValue: 80,
    });
  });

  it("lê resumo XLSX vertical com um rótulo e o valor adjacente por linha", async () => {
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ["Resumo de campanha"],
      ["", "", "Campanha", "Campanha sintética"],
      ["", "", "Período", "1 a 7 de maio (texto; não são datas diárias)"],
      ["", "", "Custo", 125.5],
      ["", "", "Conversões", 7],
      ["", "", "Valor conv.", 350],
      ["", "", "Impr.", 1250],
      ["", "", "Cliques", 55],
    ]);
    XLSX.utils.book_append_sheet(workbook, sheet, "Resumo");
    const content = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

    const parsed = await parseGoogleAdsFile(fakeFile("resumo-vertical.xlsx", content));

    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]).toMatchObject({
      campaign: "Campanha sintética",
      date: null,
      investment: 125.5,
      impressions: 1250,
      clicks: 55,
      conversions: 7,
      conversionValue: 350,
    });
    expect(parsed.rows[0].available).toEqual({
      investment: true,
      impressions: true,
      clicks: true,
      conversions: true,
      conversionValue: true,
    });
  });

  it("preserva valores decimais de três casas e interpreta agrupamento segundo o idioma do cabeçalho", async () => {
    const csv = [
      "Campaign,Date,Cost,Impressions,Clicks,Conversions,Conversion value",
      "Precision,10/19/2026,0.125,1000,4,0.125,1.234",
    ].join("\n");
    const parsed = await parseGoogleAdsFile(fakeFile("decimal-report.csv", bufferFromText(csv)));

    expect(parsed.rows[0].date).toBe("2026-10-19");
    expect(parsed.rows[0].investment).toBe(0.125);
    expect(parsed.rows[0].conversions).toBe(0.125);
    expect(parsed.rows[0].conversionValue).toBe(1.234);
    expect(parseNumber("1.234", "pt-BR")).toBe(1234);
    expect(parseNumber("1,234", "en-US")).toBe(1234);
    expect(parseNumber("1234.125", "en-US")).toBe(1234.125);
  });

  it("remove subtotais e totais para não contar campanhas duas vezes", async () => {
    const csv = [
      "Campaign,Cost,Impressions,Clicks,Conversions",
      "Search A,10,100,5,1",
      "Search B,20,200,10,2",
      "Subtotal,30,300,15,3",
      "Grand total,30,300,15,3",
    ].join("\n");
    const parsed = await parseGoogleAdsFile(fakeFile("with-totals.csv", bufferFromText(csv)));

    expect(parsed.rows.map(item => item.campaign)).toEqual(["Search A", "Search B"]);
    expect(calculateMetrics(parsed.rows).investment).toBe(30);
  });

  it("não troca Conversões por Todas as conversões nem por alcance/engajamento", () => {
    const onlyOverlapping = identifyColumns(["Campaign", "All conversions", "Reach", "Engagement"]);
    expect(onlyOverlapping.conversions).toBeUndefined();

    const both = identifyColumns(["Campaign", "All conversions", "Conversions", "Conversions from calls"]);
    expect(both.conversions).toBe(2);
  });

  it("reporta formato ou cabeçalhos inválidos sem tratar outros campos como conversões", async () => {
    await expect(parseGoogleAdsFile(fakeFile("report.pdf", bufferFromText("not a csv"))))
      .rejects.toThrow("Formato não suportado");
    await expect(parseGoogleAdsFile(fakeFile("report.csv", bufferFromText("Campaign,Reach,Engagement\nA,10,4"))))
      .rejects.toThrow("Não encontrei cabeçalhos");
  });
});

describe("filtros e cálculos de métricas", () => {
  it("calcula os indicadores derivados apenas quando há denominadores positivos", () => {
    const metrics = calculateMetrics([row()]);
    expect(metrics.ctr).toBe(0.05);
    expect(metrics.averageCpc).toBe(1.2);
    expect(metrics.costPerConversion).toBe(12);
    expect(metrics.roas).toBe(5);
  });

  it("retorna null para dados ausentes ou denominadores iguais a zero", () => {
    const metrics = calculateMetrics([
      row({ investment: 0, impressions: 0, clicks: 0, conversions: 0, conversionValue: null }),
    ]);
    expect(metrics.ctr).toBeNull();
    expect(metrics.averageCpc).toBeNull();
    expect(metrics.costPerConversion).toBeNull();
    expect(metrics.roas).toBeNull();
    expect(metrics.conversionValue).toBeNull();
  });

  it("não soma arquivos sem uma coluna-base presente em todas as linhas selecionadas", () => {
    const metrics = calculateMetrics([
      row(),
      row({ campaign: "Display", conversions: null, available: { ...completeAvailability, conversions: false } }),
    ]);
    expect(metrics.investment).toBe(240);
    expect(metrics.conversions).toBeNull();
  });

  it("não apresenta um total parcial quando qualquer linha não tem o valor da métrica", () => {
    const metrics = calculateMetrics([row(), row({ investment: null })]);
    expect(metrics.investment).toBeNull();
    expect(metrics.averageCpc).toBeNull();
  });

  it("agrupa a tabela por campanha e respeita filtros de período/campanha", () => {
    const rows = [row(), row({ campaign: "Display", date: "2026-10-10", clicks: 10 })];
    expect(canFilterByPeriod(rows)).toBe(true);
    expect(filterGoogleAdsRows(rows, "last7", "all", new Date(2026, 9, 19))).toHaveLength(1);
    expect(filterGoogleAdsRows(rows, "all", "Display")).toHaveLength(1);
    expect(groupByCampaign(rows).map(item => item.campaign)).toEqual(["Brand Search", "Display"]);

    const withoutDates = [row({ date: null })];
    expect(canFilterByPeriod(withoutDates)).toBe(false);
    expect(filterGoogleAdsRows(withoutDates, "last7", "all")).toHaveLength(0);
  });

  it("compara janelas apenas quando cada dia nos dois períodos tem dados", () => {
    const rows = Array.from({ length: 14 }, (_, index) => {
      const date = new Date(2026, 9, 6 + index);
      const isCurrent = index >= 7;
      return row({
        date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
        investment: isCurrent ? 20 : 10,
        impressions: isCurrent ? 200 : 100,
        clicks: isCurrent ? 20 : 10,
        conversions: isCurrent ? 2 : 1,
        conversionValue: isCurrent ? 40 : 20,
      });
    });
    const comparison = compareWithPreviousPeriod(rows, "last7", "all", new Date(2026, 9, 19));
    expect(comparison?.label).toBe("vs. 7 dias anteriores");
    expect(comparison?.changes.investment).toBe(1);
    expect(comparison?.changes.conversions).toBe(1);

    const incomplete = rows.filter(item => item.date !== "2026-10-10");
    expect(compareWithPreviousPeriod(incomplete, "last7", "all", new Date(2026, 9, 19))).toBeNull();
    expect(compareWithPreviousPeriod(rows, "all", "all", new Date(2026, 9, 19))).toBeNull();
  });
});
