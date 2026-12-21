import {
  ArrowDownToLine,
  BarChart3,
  CircleHelp,
  MousePointerClick,
} from "lucide-react";
import { useRef, useState } from "react";
import { downloadAnalysis, downloadCampaignCsv, downloadPerformanceImage } from "./exports";
import type { PeriodFilter } from "./types";
import GoogleAdsFilters from "./GoogleAdsFilters";
import GoogleAdsFunnels from "./GoogleAdsFunnels";
import { useGoogleAdsReport } from "./useGoogleAdsReport";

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
    clientName,
    setClientName,
    allRows,
    hasDateFilter,
    campaigns,
    filteredRows,
    metrics,
    campaignRows,
  } = useGoogleAdsReport();
  const [exportError, setExportError] = useState<string | null>(null);
  const captureRef = useRef<HTMLDivElement>(null);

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

        <label className="report-client">
          <span>Nome da conta ou cliente</span>
          <input
            type="text"
            value={clientName}
            onChange={event => setClientName(event.currentTarget.value)}
            placeholder="Digite o nome"
            maxLength={120}
            autoComplete="off"
          />
        </label>

        {!hasDateFilter && files.length > 0 && (
          <div className="notice-inline">
            <CircleHelp size={15} />
            <span>Sem datas suficientes nos arquivos: filtros por período estão indisponíveis.</span>
          </div>
        )}

        <GoogleAdsFunnels metrics={metrics} rows={filteredRows} hasFile={files.length > 0} />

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
