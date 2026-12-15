# SESTRD v2 — casca React/Vite no padrão gov.br

Desde dez/2026 o SESTRD existe **só em `/v2`**: o `index.html` da raiz virou um redirecionamento para `./v2/`.
As telas que ainda não foram reescritas em React rodam o código legado, que agora mora em
`legado-fonte/sestrd.html` (o antigo `index.html` da raiz). A migração para React continua gradual:

| Parte | Onde está |
|---|---|
| Login, cabeçalho, menu, Painel, Lista de ROIs/AROs | React — `src/` |
| Revisão das etapas antigas (no Painel) | React — `src/RevisaoEtapas.jsx` |
| Detalhe, notificação, despacho SEI, RO, IdME, mapa, relatórios, arquivo, log, usuários, modais | código legado (`legado-fonte/sestrd.html`), extraído por `scripts/gerar-legado.mjs` para `public/legado/` e mostrado dentro da casca com o CSS gov.br (`public/legado/legado-govbr.css`) |

- `src/ponte.js` liga as duas partes: redireciona `showView('dashboard'|'rois')` para as telas React e avisa a casca quando os dados mudam.
- `src/regras.js` tem as regras das telas novas (funções puras, testadas em `regras.test.js`). A cor/semáforo vem do `getColor` do código legado — não há duas regras.
- Regra de negócio das telas antigas (etapas, prazos, semáforo): editar `legado-fonte/sestrd.html`; o build gera o resto.

## Etapas da ARO (ajustes da v2, dez/2026)
- Lista: Aguardando notificação do SEST-RD · Servidor(a) notificado(a) · Servidor(a) renotificado(a) · Processo em Exigência ·
  Suporte Técnico Pendente · Outras Diligências · Renotificar servidor(a) – exigência cumprida / concluir a análise do processo /
  suporte técnico concluído / diligência concluída · Análise de Baixa. Regra única: `mudarEtapa()` no código legado.
- Notificado/renotificado: data da notificação = hoje (editável) e +10 d.u. Renotificar…/Análise de Baixa: prazo do SEST-RD de 3 d.u.,
  que também vira a data limite da ARO. Exigência, suporte e diligências: prazo suspenso (amarelo).
- Exigência vencida: no dia seguinte à data limite, `v2AutoEtapas()` muda para "Renotificar – concluir a análise" (na carga e a cada 30 min).
- Semáforo: vermelho só a partir do dia seguinte à data limite; amarelo nos 3 últimos dias úteis (contando o vencimento).
- Datas tratadas como dia do calendário (`dataDia`/`diaUTC`): corrige o vencimento vermelho no próprio dia e o "hoje" gravado como amanhã depois das 21h.
- `scripts/patch_etapa1.py`, `patch_etapa2.py` e `patch_etapa3.py` registram as trocas feitas no código legado (já aplicadas; não rodar de novo).

## SEI e atuação do SEST-RD (etapa 2, dez/2026)
- Cores: SEI aberto `x` (roxo; nº registrado, sem instauração, 3 d.u. para instaurar) · SEI expirado `xv` (vermelho; não instaurou no prazo
  ou o prazo do SEI instaurado venceu) · SEI instaurado `xi` (verde-escuro) · SEI encaminhado `xe` (azul; Enc. SRID/COBEN → Análise de Baixa).
  Relatórios usam só verde/amarelo/vermelho (`corRelatorio`).
- `sei.data_abertura` agora é a **data de instauração**: ao preencher, ARO → "Servidor(a) notificado(a)", notificação = instauração, +10 d.u.;
  `sei.data_registro` = dia em que o nº foi registrado; `sei.tarefa_ro` e `sei.observacoes` são os campos novos do quadro.
- Histórico de etapas em `roi.aro.etapas_hist` ({e, ini, fim, lim}); `roi.aro.data_baixa_app` = dia da baixa no app.
- Indicador "Atuação do SEST-RD" (Relatórios e análises): `sestTempo` no app = `sest_tempo` no SQL (`../../sest_tempo_setup.sql`,
  fechamento no último dia do mês às 23h59 em `idme_aro` id 0 → `sest_fechamentos`). Escopo: DER a partir de 15/12/2026. O IdME oficial não muda.

## Comandos
```
npm ci
npm run dev      # gera o legado e abre em http://localhost:5173
npm test         # testes das regras
npm run build    # gera dist/ (o GitHub Actions faz isso a cada envio ao main)
```

## Próximas telas a migrar para React
Detalhe da ROI → Notificação → Relatórios e Análises → IdME/Mapa → RO → Usuários.
Ao migrar uma tela: criar o componente, tratar a view em `ponte.js` (como `dashboard`/`rois`) e escrever o teste das regras.

## Feriados e Apuração de Irregularidade (etapa 3, dez/2026)
- Dias úteis = seg–sex sem feriados nacionais (1/1, 21/4, 1/5, 7/9, 12/10, 2/11, 15/11, 20/11, 25/12) nem Sexta-feira Santa.
  Mesmo calendário em `ehDiaUtil` (código legado), `regras.js` (React) e `sest_feriado` (SQL).
- Apuração (pareceres "Não ratifica a concessão" e "Ratifica a concessão com indicativo de revisão"): dados em `roi.apuracao`.
  Ofício de Defesa: data + 30 (urbano) ou 60 (rural) dias corridos, vencendo em dia útil (`vencimentoCorridos`); a ARO vai para
  "Processo em Exigência" com `exigencia_origem = 'apuracao'` (usa a mesma virada automática da exigência).
  BLOCRE (competência + data) e cientificação geram os despachos de bloqueio/desbloqueio (editáveis; `apTextoBlocre`/`apTextoDesbloqueio`).
