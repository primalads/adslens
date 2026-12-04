# Ads Analytics

Painel independente para analisar relatórios Google Ads importados localmente no navegador. A interface preserva o tema e a estrutura do pacote original, sem depender da configuração de publicação ou das credenciais do projeto de origem.

## Execução

[Abrir o painel no GitHub Pages](https://primalads.github.io/adslens/).

```sh
pnpm install --frozen-lockfile
pnpm dev:static
```

`pnpm dev:static` inicia o Vite na porta 3000, respeitando `PORT`. Para validar e compilar:

```sh
pnpm check
pnpm test
pnpm build
```

## Páginas e dados

- `/` — Google Ads.
- `/#/detalhamento` - detalhamento por campanha.

Arquivos CSV, XLS e XLSX são lidos no próprio navegador. Os relatórios importados permanecem separados de dados Meta Ads e não são enviados a serviços externos. O estado dos arquivos é mantido na sessão da página; não são usados valores fictícios quando o relatório não contém uma métrica.

Relatórios P_ADS podem ser importados em CSV UTF-16LE/BE tabulado ou UTF-8 separado por vírgulas, inclusive com números decimais pt-BR entre aspas e linhas de título/período antes do cabeçalho. Métricas segmentadas são somadas apenas quando as três categorias estão presentes; texto de período não é usado para inventar datas diárias. O relatório enviado foi conferido localmente e não está incluído no código nem no bundle.

Planilhas `.xlsx` também podem usar o formato vertical do Office Open XML: rótulos como `Campanha`, `Custo`, `Conversões`, `Valor conv.`, `Impr.` e `Cliques` em linhas próprias, com o valor à direita. O texto de período não é convertido em datas diárias. O arquivo `.xlsx` anexado não é um XML avulso; para acrescentar suporte a um `.xml` independente, é necessário um exemplo desse formato.
