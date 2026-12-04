import { useEffect, useMemo } from "react";
import { useGoogleAdsData } from "./GoogleAdsContext";
import {
  canFilterByPeriod,
  calculateMetrics,
  compareWithPreviousPeriod,
  filterGoogleAdsRows,
  groupByCampaign,
} from "./metrics";

export function useGoogleAdsReport() {
  const data = useGoogleAdsData();
  const { files, period, setPeriod, campaign, setCampaign } = data;
  const allRows = useMemo(() => files.flatMap(file => file.rows), [files]);
  const hasDateFilter = canFilterByPeriod(allRows);
  const campaigns = useMemo(() => {
    const values = [...new Set(allRows.map(row => row.campaign ?? ""))];
    return values.sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [allRows]);

  useEffect(() => {
    if (period !== "all" && !hasDateFilter) setPeriod("all");
  }, [hasDateFilter, period, setPeriod]);

  useEffect(() => {
    if (campaign !== "all" && !campaigns.includes(campaign)) setCampaign("all");
  }, [campaign, campaigns, setCampaign]);

  const filteredRows = useMemo(
    () => filterGoogleAdsRows(allRows, period, campaign),
    [allRows, period, campaign],
  );
  const metrics = useMemo(() => calculateMetrics(filteredRows), [filteredRows]);
  const comparison = useMemo(
    () => compareWithPreviousPeriod(allRows, period, campaign),
    [allRows, period, campaign],
  );
  const campaignRows = useMemo(() => groupByCampaign(filteredRows), [filteredRows]);

  return {
    ...data,
    allRows,
    hasDateFilter,
    campaigns,
    filteredRows,
    metrics,
    comparison,
    campaignRows,
  };
}
