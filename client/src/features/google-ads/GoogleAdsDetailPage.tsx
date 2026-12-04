import { ArrowDownToLine, BarChart3, CircleHelp, MousePointerClick } from "lucide-react";
import GoogleAdsFilters from "./GoogleAdsFilters";
import { downloadDetailCsv } from "./exports";
import { useGoogleAdsReport } from "./useGoogleAdsReport";
import type { PeriodFilter } from "./types";

function formatNumber(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value);
}

function periodLabel(period: PeriodFilter): string {
  return period === "last7" ? "Últimos 7 dias" : period === "last30" ? "Últimos 30 dias" : "Arquivo inteiro";
}

export default function GoogleAdsDetailPage() {
  const {
    files,
    importError,
    clearError,
    period,
    setPeriod,
    campaign,
    setCampaign,
    hasDateFilter,
    campaigns,
    filteredRows,
    metrics,
    campaignRows,
  } = useGoogleAdsReport();
  const hasData = files.length > 0 && filteredRows.length > 0;

  return (
    <div className="google-ads-page detail-page">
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
      {!hasDateFilter && files.length > 0 && (
        <div className="notice-inline">
          <CircleHelp size={15} />
          <span>Sem datas suficientes nos arquivos: filtros por período estão indisponíveis.</span>
        </div>
      )}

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
            : `${files.length} ${files.length === 1 ? "arquivo" : "arquivos"} · ${filteredRows.length} linhas filtradas`}
        </span>
        <span className="source-only">Dados isolados</span>
      </section>

      <section className="campaign-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DETALHAMENTO</p>
            <h2>Resultados por campanha</h2>
            <p className="section-subtitle">
              {hasData
                ? `${campaignRows.length} ${campaignRows.length === 1 ? "campanha" : "campanhas"} · ${periodLabel(period)}${campaign === "all" ? "" : ` · ${campaign || "Campanha não identificada"}`}`
                : "Importe um relatório Google Ads para preencher os resultados."}
            </p>
          </div>
          <div className="export-actions" aria-label="Exportar detalhamento">
            <button type="button" className="button-secondary" disabled={!hasData} onClick={() => downloadDetailCsv(campaignRows, metrics)}>
              <ArrowDownToLine size={15} /> Exportar CSV
            </button>
          </div>
        </div>

        <div className="table-card">
          <div className="table-scroll">
            <table className="campaign-table detail-table">
              <thead>
                <tr>
                  <th>Nome da campanha</th>
                  <th>Valor gasto</th>
                  <th>Conversões</th>
                </tr>
              </thead>
              <tbody>
                {campaignRows.length > 0 ? campaignRows.map((item, index) => (
                  <tr key={`${item.campaign ?? "unknown"}-${index}`}>
                    <td className="campaign-cell">{item.campaign ?? "Campanha não identificada"}</td>
                    <td>{formatNumber(item.metrics.investment)}</td>
                    <td>{formatNumber(item.metrics.conversions)}</td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={3}>
                      <div className="table-empty">
                        <div className="empty-symbol"><MousePointerClick size={19} /></div>
                        <strong>{files.length === 0 ? "Nenhum relatório importado" : "Sem dados para estes filtros"}</strong>
                        <span>{files.length === 0 ? "Use “Importar Google Ads” na barra lateral para começar." : "Tente outro período ou campanha."}</span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total filtrado</th>
                  <td>{formatNumber(metrics.investment)}</td>
                  <td>{formatNumber(metrics.conversions)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <footer className="table-footer">
            <span>{campaignRows.length} {campaignRows.length === 1 ? "campanha" : "campanhas"}</span>
            <span>Totais aplicados apenas às linhas filtradas; Conversões usa a coluna principal do arquivo.</span>
          </footer>
        </div>
      </section>

      <div className="privacy-note">
        <span className="privacy-dot" /> Os arquivos são processados localmente. Nenhum dado Meta Ads é carregado nesta página.
      </div>
    </div>
  );
}
