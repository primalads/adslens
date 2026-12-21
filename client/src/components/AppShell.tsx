import {
  ChevronDown,
  FileSpreadsheet,
  ListFilter,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { Link } from "wouter";
import { useGoogleAdsData } from "@/features/google-ads/GoogleAdsContext";

const navigation = [
  { label: "Google Ads", href: "/", icon: FileSpreadsheet },
  { label: "Detalhamento", href: "/detalhamento", icon: ListFilter },
];

interface AppShellProps {
  activePath: string;
  title: string;
  brand?: string;
  logoSrc?: string;
  children: React.ReactNode;
}

export default function AppShell({ activePath, title, brand = "Ads Analytics", logoSrc, children }: AppShellProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { files, isImporting, importFiles, removeFile, clearFiles } = useGoogleAdsData();

  useEffect(() => {
    document.title = `${brand} · Google Ads`;
  }, [brand]);

  async function onSelectFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const selected = Array.from(input.files ?? []);
    await importFiles(selected);
    input.value = "";
  }

  return (
    <div className="app-shell">
      <header className="workspace-header">
        <div className="workspace-header-inner">
          <Link href="/" className="brand-lockup" aria-label={`${brand} — início`}>
            {logoSrc ? (
              <img className="brand-logo" src={logoSrc} alt="" width={44} height={44} />
            ) : (
              <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
            )}
            <span className="brand-copy">
              <strong>{brand}</strong>
            </span>
          </Link>

          <nav className="header-nav" aria-label="Navegação principal">
            {navigation.map(item => {
              const Icon = item.icon;
              const active = activePath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-link ${active ? "is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {files.length > 0 && (
            <details className="header-files">
              <summary className="header-files-toggle">
                Arquivos ({files.length})
                <ChevronDown size={15} aria-hidden="true" />
              </summary>
              <section className="active-files" aria-label="Arquivos importados">
                <div className="active-files-heading">
                  <strong>Arquivos importados</strong>
                  <button type="button" className="text-action" onClick={clearFiles}>Limpar arquivos</button>
                </div>
                <ul className="file-list">
                  {files.map((file, index) => (
                    <li key={`${file.fileName}-${index}`}>
                      <FileSpreadsheet size={14} aria-hidden="true" />
                      <span title={file.fileName}>{file.fileName}</span>
                      <button
                        type="button"
                        className="remove-file"
                        onClick={() => removeFile(index)}
                        aria-label={`Remover ${file.fileName}`}
                      ><X size={13} /></button>
                    </li>
                  ))}
                </ul>
              </section>
            </details>
          )}

          <div className="header-import">
            <input
              ref={inputRef}
              className="visually-hidden"
              type="file"
              accept=".csv,.xls,.xlsx,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              multiple
              tabIndex={-1}
              onChange={onSelectFiles}
              aria-label="Selecionar relatórios Google Ads"
            />
            <button
              type="button"
              className="import-button"
              onClick={() => inputRef.current?.click()}
              disabled={isImporting}
            >
              <Upload size={17} aria-hidden="true" />
              {isImporting ? "Lendo arquivos…" : "Importar Google Ads"}
            </button>
          </div>
        </div>
      </header>

      <main className="workspace-main">
        <h1 className="visually-hidden">{title}</h1>
        {children}
      </main>
    </div>
  );
}
