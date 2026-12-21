import {
  Activity,
  ArrowDownToLine,
  BadgeDollarSign,
  BarChart3,
  CircleHelp,
  MousePointer2,
  MousePointerClick,
  Percent,
  Target,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { downloadAnalysis, downloadCampaignCsv, downloadPerformanceImage } from "./exports";
import type { PeriodComparison } from "./metrics";
import type { GoogleAdsMetrics, PeriodFilter } from "./types";
import GoogleAdsFilters from "./GoogleAdsFilters";
import GoogleAdsFunnels from "./GoogleAdsFunnels";
import { useGoogleAdsReport } from "./useGoogleAdsReport";

interface MetricCardProps {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  accent?: boolean;
  wide?: boolean;
  comparisonChange?: number;
  comparisonLabel?: string;
}

function MetricCard({ label, value, note, icon: Icon, accent = false, wide = false, comparisonChange, comparisonLabel }: MetricCardProps) {
  return (
    <article className={`metric-card${wide ? " metric-card-wide" : ""}${accent ? " metric-card-accent" : ""}`}>
      <div className="metric-card-head">
        <span>{label}</span>
        <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
      </div>
      <strong className="metric-value">{value}</strong>
      <p className="metric-note">{note}</p>
      {comparisonChange !== undefined && comparisonLabel && (
        <p className="metric-comparison">
          {new Intl.NumberFormat("pt-BR", { style: "percent", signDisplay: "always", maximumFractionDigits: 1 }).format(comparisonChange)} {comparisonLabel}
        </p>
      )}
    </article>
  );
}

function formatNumber(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: digits }).format(value);
}

function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 }).format(value);
}

function formatRoas(value: number | null): string {
  return value === null || !Number.isFinite(value) ? "—" : `${formatNumber(value)}×`;
}

function metricsToCards(metrics: GoogleAdsMetrics, comparison: PeriodComparison | null): MetricCardProps[] {
  const comparisonFor = (key: keyof GoogleAdsMetrics): Pick<MetricCardProps, "comparisonChange" | "comparisonLabel"> => {
    const change = comparison?.changes[key];
    if (!comparison || change === null || change === undefined) return {};
    return { comparisonChange: change, comparisonLabel: comparison.label };
  };
  return [
    { label: "Investimento", value: formatNumber(metrics.investment), note: "Conforme os dados do arquivo", icon: Wallet, accent: true, wide: true, ...comparisonFor("investment") },
    { label: "Impressões", value: formatNumber(metrics.impressions, 0), note: "Exibições registradas", icon: Activity, ...comparisonFor("impressions") },
    { label: "Cliques", value: formatNumber(metrics.clicks, 0), note: "Cliques registrados", icon: MousePointer2, ...comparisonFor("clicks") },
    { label: "CTR", value: formatPercent(metrics.ctr), note: "Cliques ÷ impressões", icon: Percent, wide: true, ...comparisonFor("ctr") },
    { label: "CPC médio", value: formatNumber(metrics.averageCpc), note: "Investimento ÷ cliques", icon: MousePointerClick, wide: true, ...comparisonFor("averageCpc") },
    { label: "Conversões", value: formatNumber(metrics.conversions), note: "Coluna Conversões do relatório", icon: Target, ...comparisonFor("conversions") },
    { label: "Custo por conversão", value: formatNumber(metrics.costPerConversion), note: "Investimento ÷ conversões", icon: BadgeDollarSign, ...comparisonFor("costPerConversion") },
    { label: "ROAS", value: formatRoas(metrics.roas), note: "Valor de conversão ÷ investimento", icon: BarChart3, accent: true, wide: true, ...comparisonFor("roas") },
  ];
}

function periodLabel(period: PeriodFilter): string {
  return period === "last7" ? "Últimos 7 dias" : period === "last30" ? "Últimos 30 dias" : "Arquivo inteiro";
}

function displayCampaign(campaign: string | null): string {
  return campaign ?? "Campanha não identificada";
}

export default function GoogleAdsPage() {
  const {
    files,
    importError,
    clearError,
    period,
    setPeriod,
    campaign,
    setCampaign,
    allRows,
    hasDateFilter,
    campaigns,
    filteredRows,
    metrics,
    comparison,
    campaignRows,
  } = useGoogleAdsReport();
  const [exportError, setExportError] = useState<string | null>(null);
  const captureRef = useRef<HTMLDivElement>(null);

  const cards = metricsToCards(metrics, comparison);
  const hasData = files.length > 0 && filteredRows.length > 0;

  async function exportImage() {
    if (!captureRef.current) return;
    setExportError(null);
    try {
      await downloadPerformanceImage(captureRef.current);
    } catch {
      setExportError("Não foi possível gerar a imagem neste navegador. Tente novamente.");
    }
  }

  return (
    <div className="google-ads-page">
      <GoogleAdsFilters
        period={period}
        setPeriod={setPeriod}
        campaign={campaign}
        setCampaign={setCampaign}
        hasDateFilter={hasDateFilter}
        campaigns={campaigns}
      />

      {importError && (
        <div className="alert alert-error" role="alert">
          <span>{importError}</span>
          <button type="button" onClick={clearError} aria-label="Fechar aviso">×</button>
        </div>
      )}
      {exportError && (
        <div className="alert alert-error" role="alert">
          <span>{exportError}</span>
          <button type="button" onClick={() => setExportError(null)} aria-label="Fechar aviso">×</button>
        </div>
      )}

      <div className="report-capture" ref={captureRef}>
        <section className="source-strip">
          <div className="source-mark"><BarChart3 size={17} /></div>
          <div className="source-copy">
            <span className="source-label">Fonte do relatório</span>
            <strong>Google Ads</strong>
          </div>
          <span className="source-separator" />
          <span className="source-status">
            {files.length === 0
              ? "Aguardando arquivo do Google Ads"
              : `${files.length} ${files.length === 1 ? "arquivo" : "arquivos"} · ${allRows.length} linhas`}
          </span>
          <span className="source-only">Dados isolados</span>
        </section>

        {!hasDateFilter && files.length > 0 && (
          <div className="notice-inline">
            <CircleHelp size={15} />
            <span>Sem datas suficientes nos arquivos: filtros por período estão indisponíveis.</span>
          </div>
        )}

        <GoogleAdsFunnels metrics={metrics} rows={filteredRows} hasFile={files.length > 0} />

        <section className="metrics-grid" aria-label="Indicadores do Google Ads">
          {cards.map(card => <MetricCard key={card.label} {...card} />)}
        </section>

        <section className="campaign-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">DESEMPENHO</p>
              <h2>Resultados por campanha</h2>
              <p className="section-subtitle">
                {hasData
                  ? `${filteredRows.length} ${filteredRows.length === 1 ? "linha incluída" : "linhas incluídas"} · ${periodLabel(period)}${campaign === "all" ? "" : ` · ${campaign || "Campanha não identificada"}`}`
                  : "Importe relatórios Google Ads para preencher a tabela."}
              </p>
            </div>
            <div className="export-actions" aria-label="Exportar relatório">
              <button type="button" className="button-secondary" disabled={!hasData} onClick={() => downloadCampaignCsv(campaignRows)}>
                <ArrowDownToLine size={15} /> CSV
              </button>
              <button type="button" className="button-secondary" disabled={!hasData} onClick={() => downloadAnalysis(metrics, { period, campaign })}>
                <ArrowDownToLine size={15} /> Análise .txt
              </button>
              <button type="button" className="button-primary" disabled={!hasData} onClick={exportImage}>
                <ArrowDownToLine size={15} /> Imagem PNG
              </button>
            </div>
          </div>

          <div className="table-card">
            <div className="table-scroll">
              <table className="campaign-table">
                <thead>
                  <tr>
                    <th>Campanha</th>
                    <th>Investimento</th>
                    <th>Impressões</th>
                    <th>Cliques</th>
                    <th>CTR</th>
                    <th>CPC médio</th>
                    <th>Conversões</th>
                    <th>Custo / conversão</th>
                    <th>Valor de conversão</th>
                    <th>ROAS</th>
                  </tr>
                </thead>
                <tbody>
                  {campaignRows.length > 0 ? campaignRows.map((item, index) => (
                    <tr key={`${item.campaign ?? "unknown"}-${index}`}>
                      <td className="campaign-cell">{displayCampaign(item.campaign)}</td>
                      <td>{formatNumber(item.metrics.investment)}</td>
                      <td>{formatNumber(item.metrics.impressions, 0)}</td>
                      <td>{formatNumber(item.metrics.clicks, 0)}</td>
                      <td>{formatPercent(item.metrics.ctr)}</td>
                      <td>{formatNumber(item.metrics.averageCpc)}</td>
                      <td>{formatNumber(item.metrics.conversions)}</td>
                      <td>{formatNumber(item.metrics.costPerConversion)}</td>
                      <td>{formatNumber(item.metrics.conversionValue)}</td>
                      <td>{formatRoas(item.metrics.roas)}</td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={10}>
                        <div className="table-empty">
                          <div className="empty-symbol"><MousePointerClick size={19} /></div>
                          <strong>{files.length === 0 ? "Nenhum relatório importado" : "Sem dados para estes filtros"}</strong>
                          <span>{files.length === 0 ? "Use “Importar Google Ads” na barra lateral para começar." : "Tente outro período ou campanha."}</span>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <footer className="table-footer">
              <span>{campaignRows.length} {campaignRows.length === 1 ? "campanha" : "campanhas"}</span>
              <span>Conversões usa somente a coluna Conversões do arquivo.</span>
            </footer>
          </div>
        </section>
      </div>

      <div className="privacy-note">
        <span className="privacy-dot" /> Os arquivos são processados localmente. Nenhum dado Meta Ads é carregado nesta página.
      </div>
    </div>
  );
}
