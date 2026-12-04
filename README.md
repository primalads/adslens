# Ads Analytics

Painel independente para analisar relat�rios Google Ads importados localmente no navegador. A interface preserva o tema e a estrutura do pacote original, sem depender da configura��o de publica��o ou das credenciais do projeto de origem.

## Execu��o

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

## P�ginas e dados

- `/` - Google Ads.
- `/#/detalhamento` - detalhamento por campanha.

Arquivos CSV, XLS e XLSX s�o lidos no pr�prio navegador. Os relat�rios importados permanecem separados de dados Meta Ads e n�o s�o enviados a servi�os externos. O estado dos arquivos � mantido na sess�o da p�gina; n�o s�o usados valores fict�cios quando o relat�rio n�o cont�m uma m�trica.

Relat�rios P_ADS podem ser importados em CSV UTF-16LE/BE tabulado ou UTF-8 separado por v�rgulas, inclusive com n�meros decimais pt-BR entre aspas e linhas de t�tulo/per�odo antes do cabe�alho. M�tricas segmentadas s�o somadas apenas quando as tr�s categorias est�o presentes; texto de per�odo n�o � usado para inventar datas di�rias. O relat�rio enviado foi conferido localmente e n�o est� inclu�do no c�digo nem no bundle.

Planilhas `.xlsx` tamb�m podem usar o formato vertical do Office Open XML: r�tulos como `Campanha`, `Custo`, `Convers�es`, `Valor conv.`, `Impr.` e `Cliques` em linhas pr�prias, com o valor � direita. O texto de per�odo n�o � convertido em datas di�rias. O arquivo `.xlsx` anexado n�o � um XML avulso; para acrescentar suporte a um `.xml` independente, � necess�rio um exemplo desse formato.
