import { CalendarDays } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import type { PeriodFilter } from "./types";

interface GoogleAdsFiltersProps {
  period: PeriodFilter;
  setPeriod: Dispatch<SetStateAction<PeriodFilter>>;
  campaign: string;
  setCampaign: Dispatch<SetStateAction<string>>;
  hasDateFilter: boolean;
  campaigns: string[];
  compact?: boolean;
}

export default function GoogleAdsFilters({
  period,
  setPeriod,
  campaign,
  setCampaign,
  hasDateFilter,
  campaigns,
  compact = false,
}: GoogleAdsFiltersProps) {
  return (
    <section className={compact ? "filter-bar-compact" : "filter-bar"} aria-label="Filtros do relatório Google Ads">
      {!compact && (
        <div className="filter-intro">
          <span className="filter-icon"><CalendarDays size={16} /></span>
          <span>Filtrar relatório</span>
        </div>
      )}
      <label className="filter-control">
        <span>Período</span>
        <select value={period} onChange={event => setPeriod(event.currentTarget.value as PeriodFilter)}>
          <option value="all">Arquivo inteiro</option>
          <option value="last7" disabled={!hasDateFilter}>Últimos 7 dias</option>
          <option value="last30" disabled={!hasDateFilter}>Últimos 30 dias</option>
        </select>
      </label>
      <label className="filter-control campaign-filter">
        <span>Campanha</span>
        <select value={campaign} onChange={event => setCampaign(event.currentTarget.value)}>
          <option value="all">Todas as campanhas</option>
          {campaigns.map(name => (
            <option key={name || "missing-campaign"} value={name}>
              {name || "Campanha não identificada"}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
