# G2O Valida — Ponto e folha

Aplicação Angular 22 para comparar, no navegador, os lançamentos das planilhas
de folha de pagamento e de ponto. Os arquivos selecionados permanecem em
memória local durante a validação: não há envio para API, backend ou
armazenamento de arquivos.

## Requisitos

- Node.js compatível com Angular 22 (Node.js 24 LTS recomendado).
- npm.

## Executar localmente

```powershell
npm install
npm start
```

Abra o endereço mostrado pelo Angular CLI. Selecione dois arquivos `.xlsx`:
primeiro a folha, depois o espelho de ponto. Pressione **Validar arquivos** para
ver o resultado na própria tela.

## Regras aplicadas

- Lê a primeira planilha de cada arquivo.
- Folha: começa na linha 3; matrícula na coluna A, código do evento na F,
  descrição na G e valor na H.
- Ponto: começa na linha 7; matrícula na coluna B, nome na C e campos
  comparados nas colunas D a P.
- Compara somente os códigos de evento definidos no validador atual: HN (2),
  DSR (3), HE60 (194), HE100 (82), ADNoturno (1252), ADNoturno60 (1479),
  HE Noturno60 (1431), HE Noturno100 (1430), He Intervalo (1470),
  HeInterjornada (1471), Falta (1445), DsrFalta (1447) e Atrazo (38).
- Normaliza valores numéricos para duas casas decimais, arredondando meio para
  cima; interpreta valores no formato `HH:mm` como `HH.mm`, conforme a regra
  existente.
- Ignora valores vazios e zero no ponto. Reporta diferenças e eventos
  existentes na folha, mas ausentes/zerados no ponto.
- Exibe o relatório na página; copiar o texto é opcional e também é feito no
  navegador.

## Verificações

```powershell
npm test
npm run build
```
