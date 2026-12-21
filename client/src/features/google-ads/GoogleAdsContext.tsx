import { createContext, useContext, useMemo, useState } from "react";
import { parseGoogleAdsFile } from "./importer";
import type { ParsedGoogleAdsFile, PeriodFilter } from "./types";

interface GoogleAdsContextValue {
  files: ParsedGoogleAdsFile[];
  isImporting: boolean;
  importError: string | null;
  importFiles: (files: File[]) => Promise<void>;
  removeFile: (index: number) => void;
  clearFiles: () => void;
  clearError: () => void;
  period: PeriodFilter;
  setPeriod: React.Dispatch<React.SetStateAction<PeriodFilter>>;
  campaign: string;
  setCampaign: React.Dispatch<React.SetStateAction<string>>;
  clientName: string;
  setClientName: React.Dispatch<React.SetStateAction<string>>;
}

const GoogleAdsContext = createContext<GoogleAdsContextValue | null>(null);

export function GoogleAdsProvider({ children }: { children: React.ReactNode }) {
  const [files, setFiles] = useState<ParsedGoogleAdsFile[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [campaign, setCampaign] = useState("all");
  const [clientName, setClientName] = useState("");

  async function importFiles(selectedFiles: File[]) {
    setImportError(null);
    if (selectedFiles.length === 0) return;
    setIsImporting(true);
    const parsed: ParsedGoogleAdsFile[] = [];
    const errors: string[] = [];

    for (const file of selectedFiles) {
      try {
        parsed.push(await parseGoogleAdsFile(file));
      } catch (error) {
        const message = error instanceof Error ? error.message : "Falha ao ler arquivo.";
        errors.push(`${file.name}: ${message}`);
      }
    }

    if (parsed.length > 0) setFiles(current => [...current, ...parsed]);
    setImportError(errors.length > 0 ? errors.join(" ") : null);
    setIsImporting(false);
  }

  const value = useMemo<GoogleAdsContextValue>(() => ({
    files,
    isImporting,
    importError,
    importFiles,
    removeFile: index => setFiles(current => current.filter((_, currentIndex) => currentIndex !== index)),
    clearFiles: () => setFiles([]),
    clearError: () => setImportError(null),
    period,
    setPeriod,
    campaign,
    setCampaign,
    clientName,
    setClientName,
  }), [files, isImporting, importError, period, campaign, clientName]);

  return <GoogleAdsContext.Provider value={value}>{children}</GoogleAdsContext.Provider>;
}

export function useGoogleAdsData(): GoogleAdsContextValue {
  const value = useContext(GoogleAdsContext);
  if (!value) throw new Error("useGoogleAdsData deve ser usado dentro de GoogleAdsProvider.");
  return value;
}
