import { BarChart3, Eye, Filter, MousePointer2, Target, Wallet } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { sumDistributionMetric } from "./metrics";
import type { GoogleAdsMetrics, GoogleAdsRow } from "./types";
import "./googleAdsFunnels.css";

const FUNNEL_MODES = [
  ["marketing", "Marketing", "Funil de Marketing"],
  ["sales", "Vendas", "Funil de Vendas"],
  ["distribution", "Distribuição", "Funil de Distribuição"],
] as const;

type FunnelMode = (typeof FUNNEL_MODES)[number][0];
type MetricFormat = "number" | "amount" | "percent" | "ratio";
type Indicator = [label: string, value: number | null, format?: MetricFormat];
type Stage = [icon: LucideIcon, ...indicator: Indicator];

const numberFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const amountFormat = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percentFormat = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 });

function formatValue(value: number | null, format: MetricFormat = "number") {
  if (value === null || !Number.isFinite(value)) return "—";
  switch (format) {
    case "amount": return amountFormat.format(value);
    case "percent": return percentFormat.format(value);
    case "ratio": return `${numberFormat.format(value)}×`;
    default: return numberFormat.format(value);
  }
}

function divide(value: number | null, base: number | null) {
  return value !== null && base !== null && base > 0 ? value / base : null;
}

function getFunnel(mode: FunnelMode, metrics: GoogleAdsMetrics, rows: GoogleAdsRow[]): {
  stages: Stage[];
  indicators: Indicator[];
  note?: string;
} {
  const { investment, impressions, clicks, conversions, conversionValue, roas } = metrics;
  const cpm = divide(investment === null ? null : investment * 1000, impressions);
  const ctr: Indicator = ["CTR", metrics.ctr, "percent"];
  const cpc: Indicator = ["CPC médio", metrics.averageCpc, "amount"];
  const cpa: Indicator = ["Custo por conversão", metrics.costPerConversion, "amount"];
  const conversionRate: Indicator = ["Conversões por clique", divide(conversions, clicks), "percent"];
  const spend: Stage = [Wallet, "Investimento", investment, "amount"];
  const delivery: Stage = [Eye, "Impressões", impressions];
  const traffic: Stage = [MousePointer2, "Cliques", clicks];
  const results: Stage = [Target, "Conversões", conversions];

  switch (mode) {
    case "sales":
      return {
        stages: [
          traffic,
          results,
          [Wallet, "Valor de conversão", conversionValue, "amount"],
          [BarChart3, "ROAS", roas, "ratio"],
        ],
        indicators: [
          ["Investimento", investment, "amount"],
          cpa,
          conversionRate,
          ["Valor médio por conversão", divide(conversionValue, conversions), "amount"],
        ],
        note: "O ROAS usa o valor de conversão informado no arquivo. Quando o relatório inclui leads, esse valor pode representar o valor atribuído a eles.",
      };
    case "distribution":
      return {
        stages: [
          spend,
          delivery,
          [Target, "Engajamentos", sumDistributionMetric(rows, "engagements")],
          [BarChart3, "Visualizações de vídeo", sumDistributionMetric(rows, "videoViews")],
        ],
        indicators: [["CPM", cpm, "amount"], ["Cliques", clicks], ctr, cpc],
        note: "Engajamentos e visualizações são exibidos quando as colunas correspondentes têm dados para todo o recorte.",
      };
    default:
      return {
        stages: [spend, delivery, traffic, results],
        indicators: [ctr, cpc, cpa, conversionRate],
      };
  }
}

interface GoogleAdsFunnelsProps {
  metrics: GoogleAdsMetrics;
  rows: GoogleAdsRow[];
  hasFile: boolean;
  filters: ReactNode;
}

export default function GoogleAdsFunnels({ metrics, rows, hasFile, filters }: GoogleAdsFunnelsProps) {
  const [mode, setMode] = useState<FunnelMode>("marketing");
  const title = FUNNEL_MODES.find(([key]) => key === mode)?.[2];
  const { stages, indicators, note } = getFunnel(mode, metrics, rows);

  return (
    <section className="google-funnels" aria-labelledby="google-funnel-title">
      <div className="google-funnel-toolbar">
        <nav className="google-funnel-picker" aria-label="Selecionar funil">
          {FUNNEL_MODES.map(([key, label, fullLabel]) => (
            <button
              key={key}
              type="button"
              aria-label={fullLabel}
              aria-pressed={key === mode}
              onClick={() => setMode(key)}
            >
              {label}
            </button>
          ))}
        </nav>
        {filters}
      </div>
      <div className="google-funnel-grid">
        <article className="google-funnel-panel">
          <h2 id="google-funnel-title"><Filter size={18} aria-hidden="true" />{title}</h2>
          {rows.length === 0 && (
            <p className="google-funnel-note">
              {hasFile ? "Sem dados para este recorte." : "Importe um relatório do Google Ads para preencher o funil."}
            </p>
          )}
          <ol className="google-funnel-stages" aria-label="Etapas do funil">
            {stages.map(([Icon, label, value, format]) => (
              <li key={label}>
                <span className="google-funnel-stage-label">
                  <Icon size={16} aria-hidden="true" />
                  <span>{label}</span>
                </span>
                <strong>{formatValue(value, format)}</strong>
              </li>
            ))}
          </ol>
        </article>
        <article className="google-funnel-panel">
          <h2><BarChart3 size={18} aria-hidden="true" />Indicadores do funil</h2>
          <dl className="google-funnel-indicators">
            {indicators.map(([label, value, format]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{formatValue(value, format)}</dd>
              </div>
            ))}
          </dl>
          {rows.length > 0 && (
            <p className="google-funnel-note">{note ?? "Valores monetários na moeda do relatório."}</p>
          )}
        </article>
      </div>
    </section>
  );
}
