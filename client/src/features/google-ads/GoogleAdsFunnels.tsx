import { BarChart3, Eye, Filter, MousePointer2, Percent, Target, Wallet } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { calculateMetrics, sumDistributionMetric } from "./metrics";
import type { GoogleAdsMetrics, GoogleAdsRow } from "./types";
import "./googleAdsFunnels.css";

const FUNNEL_MODES = [
  ["marketing", "Marketing", "Funil de Marketing"],
  ["sales", "Vendas", "Funil de Vendas"],
  ["distribution", "Distribuição", "Funil de Distribuição"],
] as const;

type FunnelMode = (typeof FUNNEL_MODES)[number][0];
type MetricFormat = "number" | "amount" | "percent" | "ratio";
type Stage = [icon: LucideIcon, label: string, value: number | null, format?: MetricFormat];
type IndicatorKey = keyof ReturnType<typeof getIndicatorMetrics>;
type Indicator = [key: IndicatorKey, label: string, icon: LucideIcon, format: MetricFormat];

const costPerConversion: Indicator = ["costPerConversion", "Custo por conversão", Wallet, "amount"];
const conversionRate: Indicator = ["conversionRate", "Conversões por clique", Target, "percent"];
const cpm: Indicator = ["cpm", "CPM", Eye, "amount"];
const ctr: Indicator = ["ctr", "CTR", Percent, "percent"];
const cpc: Indicator = ["averageCpc", "CPC médio", MousePointer2, "amount"];

const FUNNEL_INDICATORS: Record<FunnelMode, Indicator[]> = {
  marketing: [costPerConversion, conversionRate, cpm, ctr, cpc],
  sales: [
    ["investment", "Investimento", Wallet, "amount"],
    costPerConversion,
    conversionRate,
    ["averageConversionValue", "Valor médio por conversão", BarChart3, "amount"],
  ],
  distribution: [cpm, ["clicks", "Cliques", MousePointer2, "number"], ctr, cpc],
};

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

function getIndicatorMetrics(metrics: GoogleAdsMetrics) {
  const { investment, impressions, conversions, clicks, conversionValue } = metrics;
  return {
    ...metrics,
    cpm: divide(investment === null ? null : investment * 1000, impressions),
    conversionRate: divide(conversions, clicks),
    averageConversionValue: divide(conversionValue, conversions),
  };
}

function getDailyMetrics(rows: GoogleAdsRow[]) {
  if (rows.some(row => row.date === null)) return [];
  const groups = new Map<string, GoogleAdsRow[]>();
  for (const row of rows) {
    if (!row.date) continue;
    const day = groups.get(row.date);
    if (day) day.push(row);
    else groups.set(row.date, [row]);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([date, day]) => ({
    time: Date.parse(date),
    metrics: getIndicatorMetrics(calculateMetrics(day)),
  }));
}

function IndicatorTrend({ series, metric, label }: {
  series: ReturnType<typeof getDailyMetrics>;
  metric: IndicatorKey;
  label: string;
}) {
  const values = series.map(day => day.metrics[metric]);
  if (values.length < 2 || !values.every(value => value !== null) || !values.every(Number.isFinite)) return null;

  const low = Math.min(...values);
  const high = Math.max(...values);
  const start = series[0].time;
  const duration = series[series.length - 1].time - start;
  const points = values.map((value, index) => {
    const x = 2 + 76 * (series[index].time - start) / duration;
    const y = high === low ? 14 : 24 - 20 * (value - low) / (high - low);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ");

  return (
    <svg className="google-indicator-trend" viewBox="0 0 80 28" role="img" aria-label={`Tendência diária de ${label}`}>
      <polygon points={`2,28 ${points} 78,28`} fill="currentColor" fillOpacity=".09" />
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function getFunnel(mode: FunnelMode, metrics: GoogleAdsMetrics, rows: GoogleAdsRow[]): {
  stages: Stage[];
  note?: string;
} {
  const { investment, impressions, clicks, conversions, conversionValue, roas } = metrics;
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
        note: "Engajamentos e visualizações são exibidos quando as colunas correspondentes têm dados para todo o recorte.",
      };
    default:
      return {
        stages: [spend, delivery, traffic, results],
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
  const { stages, note } = getFunnel(mode, metrics, rows);
  const indicatorMetrics = getIndicatorMetrics(metrics);
  const dailyMetrics = useMemo(() => getDailyMetrics(rows), [rows]);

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
          <h2><BarChart3 size={18} aria-hidden="true" />Custos e taxas</h2>
          <dl className="google-funnel-indicators">
            {FUNNEL_INDICATORS[mode].map(([metric, label, Icon, format]) => (
              <div key={metric} className={metric === "costPerConversion" ? "google-indicator-cost" : undefined}>
                <dt><span className="google-indicator-icon"><Icon size={15} aria-hidden="true" /></span>{label}</dt>
                <dd>
                  <IndicatorTrend series={dailyMetrics} metric={metric} label={label} />
                  <strong>{formatValue(indicatorMetrics[metric], format)}</strong>
                </dd>
              </div>
            ))}
          </dl>
          {rows.length > 0 && (
            <p className="google-funnel-note">{note ?? "Valores monetários na moeda do relatório."}</p>
          )}
          {rows.length > 0 && dailyMetrics.length < 2 && (
            <p className="google-funnel-note">Importe dados de pelo menos dois dias com a coluna Dia ou Data para ver as tendências.</p>
          )}
        </article>
      </div>
    </section>
  );
}
