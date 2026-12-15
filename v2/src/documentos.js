import { ehDiaUtil } from './regras.js';
// Documentos do SEST-RD (dez/2026): análise da ARO (formulário integrado) + notificação + SEI.
// Funções puras — o React (Documentos.jsx) monta o contexto e chama daqui.
//
// Dois tipos:
//   'modelo' = texto fixo preenchido com os dados da ROI (pronto para copiar/baixar)
//   'ia'     = prompt para IA (ChatGPT/Claude) redigir o despacho; o modelo editável é a INSTRUÇÃO do topo
//   'legado' = documento que já existe no app atual (abre a tela antiga)
// Os textos-padrão abaixo são minutas no estilo dos dois modelos que já existiam no sistema
// (notificação e despacho de abertura do SEI, Portaria DIRBEN/INSS n. 1.309/2025). A chefia ajusta
// pelo editor de modelos; o ajuste fica salvo na tabela sestrd_modelos e vale para toda a equipe.

export const RESULTADOS = [
  'Ratificação integral da revisão',
  'Não ratificação da revisão',
  'Ratificação parcial da revisão',
  'Perda de objeto da ARO',
  'Necessidade de abertura de Suporte Técnico/Parecer de Área Técnica',
  'Divergência fundamentada em relação à SUPERTEC'
];
// mesma regra do formulário original: estes pedem "Motivos da decisão e/ou orientações procedimentais"
export const COM_MOTIVOS = [RESULTADOS[1], RESULTADOS[2], RESULTADOS[4], RESULTADOS[5]];
export function pedeMotivos(resultado) { return COM_MOTIVOS.indexOf(resultado) !== -1; }

export const ASSINATURA = 'Setor de Suporte Técnico ao Reconhecimento de Direitos - SEST-RD/GEXSLS';

const REGRAS_IA = [
  'Regras:',
  '- Linguagem formal de despacho administrativo do INSS, clara e objetiva.',
  '- Não invente fatos, datas, números ou normas. Onde faltar informação, escreva [PREENCHER].',
  '- Mantenha exatamente os marcadores entre colchetes, como [INTERESSADO], [SERVIDOR], [NB], [CPF] e [MATRÍCULA].',
  '- Cite a Portaria DIRBEN/INSS n. 1.309/2025 apenas quando pertinente.',
  '- Entregue somente o texto final, sem comentários.'
].join('\n');
const QUEM = 'Você apoia o Setor de Suporte Técnico ao Reconhecimento de Direitos (SEST-RD/GEXSLS) do INSS.';

export const DOCUMENTOS = [
  // ---------- Análise da ARO (o formulário) ----------
  { id: 'baixa', grupo: 'analise', tipo: 'ia', resultado: RESULTADOS[0], titulo: 'Despacho de baixa (ratificação integral)',
    quando: 'Resultado: ratificação integral', comFormulario: true,
    padrao: QUEM + ' Com base nos dados abaixo, redija o despacho de RATIFICAÇÃO INTEGRAL da revisão, registrando que os procedimentos adotados pelo(a) servidor(a) atendem às orientações da Supervisão Técnica e propondo a baixa do Acompanhamento de Revisão de Ofício (ARO) e da ROI. Ao final, inclua um e-mail curto solicitando a baixa da ROI.' },
  { id: 'negativa', grupo: 'analise', tipo: 'ia', resultado: RESULTADOS[1], titulo: 'Despacho de não ratificação (baixa negada)',
    quando: 'Resultado: não ratificação', comFormulario: true, seguinte: 'renotificacao',
    padrao: QUEM + ' Com base nos dados abaixo, redija o despacho de NÃO RATIFICAÇÃO da revisão, expondo de forma objetiva por que os procedimentos adotados não atendem às orientações da Supervisão Técnica, com as orientações procedimentais ao(à) servidor(a) em itens numerados, e determinando a devolução para nova notificação.' },
  { id: 'parcial', grupo: 'analise', tipo: 'ia', resultado: RESULTADOS[2], titulo: 'Despacho de ratificação parcial',
    quando: 'Resultado: ratificação parcial', comFormulario: true, seguinte: 'renotificacao',
    padrao: QUEM + ' Com base nos dados abaixo, redija o despacho de RATIFICAÇÃO PARCIAL da revisão, indicando o que foi atendido e, em itens numerados, o que ainda precisa ser corrigido, e determinando a devolução ao(à) servidor(a) para complementação.' },
  { id: 'perda_objeto', grupo: 'analise', tipo: 'modelo', resultado: RESULTADOS[3], titulo: 'Despacho de encerramento (perda de objeto)',
    quando: 'Resultado: perda de objeto',
    padrao: [
      'DESPACHO',
      '',
      '1. Trata-se do Acompanhamento de Revisão de Ofício (ARO) n. {{numero_aro}}, vinculado à Revisão de Ofício Identificada (ROI) n. {{numero_roi}}, originada da Supervisão Técnica n. {{protocolo_supervisao}}, referente ao NB {{nb}}, protocolo n. {{protocolo_tarefa}}, de interesse de {{interessado}}.',
      '',
      '2. Após análise, este SEST-RD verificou a perda de objeto do presente acompanhamento, pelo seguinte motivo: {{motivos}}',
      '',
      '3. Diante do exposto, encerra-se o Acompanhamento de Revisão de Ofício, sem necessidade de providências adicionais por parte do(a) servidor(a) responsável, {{servidor}}, matrícula {{matricula}}.',
      '',
      '4. Proceda-se ao registro da conclusão e à baixa da ROI.',
      '',
      '{{data_extenso}}',
      '',
      '{{assinatura}}'
    ].join('\n') },
  { id: 'suporte', grupo: 'analise', tipo: 'ia', resultado: RESULTADOS[4], titulo: 'Pedido de Suporte Técnico / Parecer de Área Técnica',
    quando: 'Resultado: necessidade de suporte técnico', comFormulario: true,
    padrao: QUEM + ' Com base nos dados abaixo, redija o texto da subtarefa de Suporte Técnico/Parecer de Área Técnica, apresentando a dúvida de forma objetiva, os fatos relevantes e, em itens numerados, as perguntas a serem respondidas pela área técnica.' },
  { id: 'divergencia', grupo: 'analise', tipo: 'ia', resultado: RESULTADOS[5], titulo: 'Despacho de divergência fundamentada (SUPERTEC)',
    quando: 'Resultado: divergência em relação à SUPERTEC', comFormulario: true,
    padrao: QUEM + ' Com base nos dados abaixo, redija o despacho de DIVERGÊNCIA FUNDAMENTADA em relação à conclusão da Supervisão Técnica (SUPERTEC), apresentando os fundamentos técnicos e normativos indicados nos motivos, em tom técnico e respeitoso, e solicitando a reanálise.' },

  // ---------- Notificação ----------
  { id: 'notificacao', grupo: 'notificacao', tipo: 'legado', view: 'notificacao', titulo: 'Notificação ao servidor', quando: 'Já existe no sistema (gera PDF)' },
  { id: 'renotificacao', grupo: 'notificacao', tipo: 'modelo', titulo: 'Renotificação após baixa negada', quando: 'Depois da não ratificação ou ratificação parcial',
    padrao: [
      'Prezado(a) colega,',
      '',
      'Em atenção ao disposto na Portaria DIRBEN/INSS n. 1.309/2025, e em complemento à notificação enviada em {{data_notificacao}}, informamos que a análise deste SEST-RD sobre a Revisão de Ofício Identificada (ROI) n. {{numero_roi}}, referente à Supervisão Técnica n. {{protocolo_supervisao}}, NB {{nb}}, protocolo n. {{protocolo_tarefa}}, concluiu que os procedimentos adotados ainda não atendem às orientações da Supervisão Técnica.',
      '',
      'Resultado da análise: {{resultado}}.',
      '',
      'Orientações para a conclusão da revisão:',
      '{{motivos}}',
      '',
      'Fica concedido novo prazo de 5 (cinco) dias úteis, até {{novo_prazo}}, para a adoção das providências e a conclusão da ROI.',
      '',
      'Esclarecemos que, em caso de dúvida técnica, Vossa Senhoria poderá cadastrar uma subtarefa de Suporte Técnico - RD, vinculada à respectiva ROI.',
      '',
      'Ressaltamos que a inobservância, sem justa causa, das orientações da Supervisão Técnica pode caracterizar infração administrativa (art. 117, IV, Lei 8.112/1990). Caso verificada resistência injustificada, será cadastrado processo SEI.',
      '',
      'Finalizados os procedimentos revisionais, o servidor deve notificar o SEST-RD via e-mail informando a conclusão.',
      '',
      'Cordialmente,',
      '',
      '{{assinatura}}'
    ].join('\n') },
  { id: 'ciencia_suporte', grupo: 'notificacao', tipo: 'modelo', titulo: 'Ciência da resposta do Suporte Técnico', quando: 'Quando o Suporte Técnico responder',
    padrao: [
      'Prezado(a) colega,',
      '',
      'Informamos que a subtarefa de Suporte Técnico - RD n. {{suporte_subtarefa}}, vinculada à Revisão de Ofício Identificada (ROI) n. {{numero_roi}} (NB {{nb}}, protocolo n. {{protocolo_tarefa}}), foi respondida em {{data_suporte_resposta}}, nos seguintes termos:',
      '',
      '{{suporte_resposta}}',
      '',
      'Solicitamos que Vossa Senhoria tome ciência da resposta e dê continuidade aos procedimentos revisionais, observadas as orientações da Supervisão Técnica n. {{protocolo_supervisao}}, com a conclusão da ROI no prazo de 5 (cinco) dias úteis, até {{novo_prazo}}.',
      '',
      'Finalizados os procedimentos revisionais, o servidor deve notificar o SEST-RD via e-mail informando a conclusão.',
      '',
      'Cordialmente,',
      '',
      '{{assinatura}}'
    ].join('\n') },

  // ---------- Renotificações da v2 (dez/2026): uma por etapa "Renotificar servidor(a) – …"; prazo de 10 d.u. ----------
  { id: 'renotif_exigencia', grupo: 'notificacao', tipo: 'modelo', titulo: 'Renotificação: exigência cumprida', quando: 'Etapa "Renotificar servidor(a) – exigência cumprida"',
    padrao: [
      'Prezado(a) colega,',
      '',
      'Em atenção ao disposto na Portaria DIRBEN/INSS n. 1.309/2025, e em complemento à notificação enviada em {{data_notificacao}}, informamos que a exigência emitida em {{exigencia_envio}} no âmbito da Revisão de Ofício Identificada (ROI) n. {{numero_roi}} (Supervisão Técnica n. {{protocolo_supervisao}}, NB {{nb}}, protocolo n. {{protocolo_tarefa}}) foi cumprida pelo(a) interessado(a).',
      '',
      'Diante disso, solicitamos que Vossa Senhoria dê continuidade à análise do processo, observadas as orientações da Supervisão Técnica, com a conclusão da ROI no prazo de 10 (dez) dias úteis, até {{prazo_renotificacao}}. O prazo oficial é de 5 (cinco) dias úteis; para que a notificação se torne efetiva, concede-se prazo adicional de 5 (cinco) dias úteis (5 dias úteis para efetividade da notificação + 5 dias úteis do prazo processual propriamente dito).',
      '',
      'Esclarecemos que, em caso de dúvida técnica, Vossa Senhoria poderá cadastrar uma subtarefa de Suporte Técnico vinculada à respectiva ROI.',
      '',
      'Ressaltamos que a inobservância, sem justa causa, das orientações da Supervisão Técnica pode caracterizar infração administrativa (art. 117, IV, Lei 8.112/1990). Caso verificada resistência injustificada, será cadastrado processo SEI.',
      '',
      'Finalizados os procedimentos revisionais, o servidor deve notificar o SEST-RD via e-mail informando a conclusão.',
      '',
      'Cordialmente,',
      '',
      '{{assinatura}}'
    ].join('\n') },
  { id: 'renotif_concluir', grupo: 'notificacao', tipo: 'modelo', titulo: 'Renotificação: concluir a análise do processo', quando: 'Etapa "Renotificar servidor(a) – concluir a análise do processo"',
    padrao: [
      'Prezado(a) colega,',
      '',
      'Em atenção ao disposto na Portaria DIRBEN/INSS n. 1.309/2025, e em complemento à notificação enviada em {{data_notificacao}}, informamos que a Revisão de Ofício Identificada (ROI) n. {{numero_roi}} (Supervisão Técnica n. {{protocolo_supervisao}}, NB {{nb}}, protocolo n. {{protocolo_tarefa}}) permanece pendente de conclusão, tendo em vista {{motivo_concluir}}.',
      '',
      'Solicitamos que Vossa Senhoria conclua a análise do processo, observadas as orientações da Supervisão Técnica, no prazo de 10 (dez) dias úteis, até {{prazo_renotificacao}}. O prazo oficial é de 5 (cinco) dias úteis; para que a notificação se torne efetiva, concede-se prazo adicional de 5 (cinco) dias úteis (5 dias úteis para efetividade da notificação + 5 dias úteis do prazo processual propriamente dito).',
      '',
      'Esclarecemos que, em caso de dúvida técnica, Vossa Senhoria poderá cadastrar uma subtarefa de Suporte Técnico vinculada à respectiva ROI.',
      '',
      'Ressaltamos que a inobservância, sem justa causa, das orientações da Supervisão Técnica pode caracterizar infração administrativa (art. 117, IV, Lei 8.112/1990). Caso verificada resistência injustificada, será cadastrado processo SEI.',
      '',
      'Finalizados os procedimentos revisionais, o servidor deve notificar o SEST-RD via e-mail informando a conclusão.',
      '',
      'Cordialmente,',
      '',
      '{{assinatura}}'
    ].join('\n') },
  { id: 'renotif_suporte', grupo: 'notificacao', tipo: 'modelo', titulo: 'Renotificação: suporte técnico concluído', quando: 'Etapa "Renotificar servidor(a) – suporte técnico concluído"',
    padrao: [
      'Prezado(a) colega,',
      '',
      'Em atenção ao disposto na Portaria DIRBEN/INSS n. 1.309/2025, informamos que a subtarefa de Suporte Técnico n. {{suporte_subtarefa}}, vinculada à Revisão de Ofício Identificada (ROI) n. {{numero_roi}} (Supervisão Técnica n. {{protocolo_supervisao}}, NB {{nb}}, protocolo n. {{protocolo_tarefa}}), foi respondida em {{data_suporte_resposta}}, nos seguintes termos:',
      '',
      '{{suporte_resposta}}',
      '',
      'Solicitamos que Vossa Senhoria tome ciência da resposta e dê continuidade à análise do processo, com a conclusão da ROI no prazo de 10 (dez) dias úteis, até {{prazo_renotificacao}}. O prazo oficial é de 5 (cinco) dias úteis; para que a notificação se torne efetiva, concede-se prazo adicional de 5 (cinco) dias úteis (5 dias úteis para efetividade da notificação + 5 dias úteis do prazo processual propriamente dito).',
      '',
      'Esclarecemos que, em caso de dúvida técnica, Vossa Senhoria poderá cadastrar uma subtarefa de Suporte Técnico vinculada à respectiva ROI.',
      '',
      'Ressaltamos que a inobservância, sem justa causa, das orientações da Supervisão Técnica pode caracterizar infração administrativa (art. 117, IV, Lei 8.112/1990). Caso verificada resistência injustificada, será cadastrado processo SEI.',
      '',
      'Finalizados os procedimentos revisionais, o servidor deve notificar o SEST-RD via e-mail informando a conclusão.',
      '',
      'Cordialmente,',
      '',
      '{{assinatura}}'
    ].join('\n') },
  { id: 'renotif_diligencia', grupo: 'notificacao', tipo: 'modelo', titulo: 'Renotificação: diligência concluída', quando: 'Etapa "Renotificar servidor(a) – diligência concluída"',
    padrao: [
      'Prezado(a) colega,',
      '',
      'Em atenção ao disposto na Portaria DIRBEN/INSS n. 1.309/2025, informamos que a diligência {{diligencia_num}}, relativa à Revisão de Ofício Identificada (ROI) n. {{numero_roi}} (Supervisão Técnica n. {{protocolo_supervisao}}, NB {{nb}}, protocolo n. {{protocolo_tarefa}}), foi concluída em {{data_diligencia_resposta}}, com o seguinte resultado:',
      '',
      '{{diligencia_resposta}}',
      '',
      'Solicitamos que Vossa Senhoria dê continuidade à análise do caso concreto, com a conclusão da ROI no prazo de 10 (dez) dias úteis, até {{prazo_renotificacao}}. O prazo oficial é de 5 (cinco) dias úteis; para que a notificação se torne efetiva, concede-se prazo adicional de 5 (cinco) dias úteis (5 dias úteis para efetividade da notificação + 5 dias úteis do prazo processual propriamente dito).',
      '',
      'Esclarecemos que, em caso de dúvida técnica, Vossa Senhoria poderá cadastrar uma subtarefa de Suporte Técnico vinculada à respectiva ROI.',
      '',
      'Ressaltamos que a inobservância, sem justa causa, das orientações da Supervisão Técnica pode caracterizar infração administrativa (art. 117, IV, Lei 8.112/1990). Caso verificada resistência injustificada, será cadastrado processo SEI.',
      '',
      'Finalizados os procedimentos revisionais, o servidor deve notificar o SEST-RD via e-mail informando a conclusão.',
      '',
      'Cordialmente,',
      '',
      '{{assinatura}}'
    ].join('\n') },

  // ---------- SEI — resistência injustificada ----------
  { id: 'sei_abertura', grupo: 'sei', tipo: 'legado', view: 'despacho', titulo: 'Despacho de abertura do SEI', quando: 'Já existe no sistema (chefia, SGCA e SARD; gera PDF)' },
  { id: 'sei_notificacao', grupo: 'sei', tipo: 'modelo', titulo: 'Notificação ao servidor da instauração', quando: 'Logo após a remessa dos autos (item 7 do despacho)',
    padrao: [
      'Prezado(a) colega,',
      '',
      'Em cumprimento ao item 7 do despacho de instauração, notificamos Vossa Senhoria de que foi cadastrado o processo SEI n. {{sei_numero}}, em {{sei_abertura}}, para análise de indícios de resistência injustificada no âmbito da Revisão de Ofício Identificada (ROI) n. {{numero_roi}}, referente à Supervisão Técnica n. {{protocolo_supervisao}}, NB {{nb}}, protocolo n. {{protocolo_tarefa}}, nos termos do art. 117, IV, da Lei 8.112/1990 e do Anexo IV da Portaria DIRBEN/INSS n. 1.309/2025.',
      '',
      'Os autos foram remetidos à chefia imediata; ao Serviço de Gestão dos Canais de Atendimento - SGCA, para bloqueio cautelar das caixas ordinária e extraordinária pelo prazo de cinco dias úteis; e à Seção de Análise de Reconhecimento de Direitos - SARD, para ciência e acompanhamento.',
      '',
      'Reiteramos a necessidade de conclusão da ROI com a máxima prioridade.',
      '',
      'Cordialmente,',
      '',
      '{{assinatura}}'
    ].join('\n') },
  { id: 'sei_email_chefia', grupo: 'sei', tipo: 'modelo', titulo: 'E-mail paralelo à chefia imediata', quando: 'Junto com a remessa dos autos',
    padrao: [
      'Assunto: ROI n. {{numero_roi}} — processo SEI n. {{sei_numero}} (resistência injustificada)',
      '',
      'Prezado(a) Chefe,',
      '',
      'Comunicamos que foi cadastrado o processo SEI n. {{sei_numero}}, em {{sei_abertura}}, referente a indícios de resistência injustificada do(a) servidor(a) {{servidor}}, matrícula {{matricula}}, na condução da Revisão de Ofício Identificada (ROI) n. {{numero_roi}} (NB {{nb}}, protocolo n. {{protocolo_tarefa}}), notificada em {{data_notificacao}}, com prazo até {{data_limite}}.',
      '',
      'Conforme o item 6, alínea "a", do despacho de instauração, solicitamos que Vossa Senhoria consigne nos autos, no prazo de 5 (cinco) dias úteis, as ações adotadas junto ao(à) servidor(a) para o início ou andamento dos procedimentos revisionais, bem como se há ou houve situação excepcional que justifique o não cumprimento dos prazos, tais como licenças, férias ou outros afastamentos.',
      '',
      'Cordialmente,',
      '',
      '{{assinatura}}'
    ].join('\n') },
  { id: 'sei_reiteracao', grupo: 'sei', tipo: 'modelo', titulo: 'Reiteração após 5 dias úteis', quando: 'Setores sem manifestação após 5 d.u.',
    padrao: [
      'DESPACHO',
      '',
      '1. Processo SEI n. {{sei_numero}}, instaurado em {{sei_abertura}}, referente a indícios de resistência injustificada no âmbito da Revisão de Ofício Identificada (ROI) n. {{numero_roi}}, de responsabilidade do(a) servidor(a) {{servidor}}, matrícula {{matricula}}.',
      '',
      '2. Decorrido o prazo de 5 (cinco) dias úteis da remessa dos autos, não constam as manifestações de: {{setores_pendentes}}.',
      '',
      '3. Reitera-se o pedido, com novo prazo de 5 (cinco) dias úteis, até {{novo_prazo}}, nos termos do item 6 do despacho de instauração:',
      '',
      '{{itens_reiteracao}}',
      '',
      '4. Persistindo a ausência de providências, os autos serão encaminhados à Gerência Executiva, para as medidas cabíveis.',
      '',
      '{{data_extenso}}',
      '',
      '{{assinatura}}'
    ].join('\n') },
  { id: 'sei_gerencia', grupo: 'sei', tipo: 'ia', titulo: 'Encaminhamento à Gerência Executiva (após 10 d.u.)', quando: 'ROI sem conclusão 10 d.u. após o SEI',
    padrao: QUEM + ' Com base nos dados abaixo, redija o despacho de encaminhamento do processo SEI à Gerência Executiva, após o decurso de 10 (dez) dias úteis sem a conclusão da ROI, detalhando em seções: (a) a conduta materializada pelo(a) servidor(a); (b) a inércia dos setores que não se manifestaram; (c) as providências locais já adotadas por este SEST-RD; (d) se o(a) servidor(a) é reincidente. Conclua solicitando as providências cabíveis.' },
  { id: 'sei_desbloqueio', grupo: 'sei', tipo: 'modelo', titulo: 'Desbloqueio no SGCA e encerramento do SEI', quando: 'ROI concluída com SEI aberto',
    padrao: [
      'DESPACHO',
      '',
      '1. Processo SEI n. {{sei_numero}}, instaurado em {{sei_abertura}}, referente à Revisão de Ofício Identificada (ROI) n. {{numero_roi}}, de responsabilidade do(a) servidor(a) {{servidor}}, matrícula {{matricula}}.',
      '',
      '2. Considerando que a ROI foi concluída em {{data_conclusao}}, com a adoção das providências revisionais, cessam os motivos que ensejaram o bloqueio cautelar.',
      '',
      '3. Ao Serviço de Gestão dos Canais de Atendimento - SGCA, para o desbloqueio do acesso às caixas ordinária e extraordinária do(a) servidor(a), consignando nos autos a efetivação da ação.',
      '',
      '4. À chefia imediata e à Seção de Análise de Reconhecimento de Direitos - SARD, para ciência.',
      '',
      '5. Após, [PREENCHER: arquive-se, ou dê-se prosseguimento à apuração da conduta, conforme o caso].',
      '',
      '{{data_extenso}}',
      '',
      '{{assinatura}}'
    ].join('\n') }
];

export const GRUPOS_DOC = [
  { id: 'analise', titulo: 'Análise da ARO' },
  { id: 'notificacao', titulo: 'Notificação' },
  { id: 'sei', titulo: 'SEI — resistência injustificada' }
];

export function docPorId(id) { return DOCUMENTOS.find((d) => d.id === id) || null; }
export function docDoResultado(resultado) { return DOCUMENTOS.find((d) => d.resultado === resultado) || null; }

// ---------- datas ----------
function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
export function br(s) {
  if (!s) return '';
  const p = String(s).slice(0, 10).split('-');
  return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(s);
}
export function maisDiasUteis(base, n) {
  const d = new Date(base); d.setHours(12, 0, 0, 0);
  let k = 0;
  while (k < n) { d.setDate(d.getDate() + 1); if (ehDiaUtil(d)) k++; }
  return iso(d);
}
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function dataExtenso(d) { return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear() + '.'; }

// ---------- SEI: quem já se manifestou ----------
const SETORES = [
  { k: 'manif_chefia', nome: 'chefia imediata', item: 'a) Chefia imediata: consignar as ações adotadas junto ao(à) servidor(a) para o início ou andamento dos procedimentos revisionais, bem como se há ou houve situação excepcional que justifique o não cumprimento dos prazos;' },
  { k: 'manif_sgca', nome: 'Serviço de Gestão dos Canais de Atendimento - SGCA', item: 'b) SGCA: efetuar o bloqueio cautelar nas caixas ordinária e extraordinária, consignando nos autos a efetivação da ação;' },
  { k: 'manif_sard', nome: 'Seção de Análise de Reconhecimento de Direitos - SARD', item: 'c) SARD: registrar a ciência e o acompanhamento do processo;' }
];
export function setoresSEI(roi) {
  const s = (roi && roi.sei) || {};
  return {
    pendentes: SETORES.filter((x) => !s[x.k]),
    manifestados: SETORES.filter((x) => !!s[x.k]).map((x) => ({ ...x, data: s[x.k] }))
  };
}
function listaNatural(nomes) {
  if (!nomes.length) return '';
  if (nomes.length === 1) return nomes[0];
  return nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1];
}

// por que a ROI voltou para "concluir a análise": exigência vencida sem cumprimento ou baixa negada
function motivoConcluir(r) {
  const a = r.aro || {}, logs = r.logs || [];
  const ult = logs.slice().reverse().find((l) => /^(Baixa negada|Etapa: Renotificar servidor\(a\) – concluir)/.test(String(l.acao || '')));
  if (ult && /Baixa negada/.test(String(ult.acao) + ' ' + String(ult.detalhe || ''))) return 'a não ratificação, por este SEST-RD, dos procedimentos adotados até o momento';
  if (a.exigencia_data_limite && a.exigencia_cumprida === false) return 'o encerramento, em ' + br(a.exigencia_data_limite) + ', do prazo da exigência sem o seu cumprimento pelo(a) interessado(a)';
  return '';
}

// ---------- dados da ROI para os modelos ----------
// ctx: { hoje: Date, analise: {resultado, motivos, despacho_supertec, despacho_roi}, form: {...campos editados},
//        providencias: [{data, autor, texto}], reincidencia: {total, negadas, sei, ro, reincidente} | null }
export function dadosDocumento(roi, ctx) {
  const r = roi || {}, a = r.aro || {}, s = r.sei || {}, f = (ctx && ctx.form) || {}, an = (ctx && ctx.analise) || {};
  const hoje = (ctx && ctx.hoje) || new Date();
  const set = setoresSEI(r);
  return {
    interessado: f.interessado || a.nome_interessado,
    cpf: a.cpf_interessado,
    servidor: a.nome_servidor,
    matricula: a.matricula,
    nb: f.nb || r.nb,
    numero_roi: f.roi || r.numero_roi,
    numero_aro: f.aro || r.numero_aro,
    protocolo_supervisao: f.supertec || r.protocolo_supervisao,
    protocolo_tarefa: f.requerimento || r.protocolo_tarefa,
    data_criacao: br(r.data_criacao),
    data_notificacao: br(a.data_notificacao),
    data_limite: br(a.data_limite),
    resultado: an.resultado,
    motivos: an.motivos,
    sei_numero: s.numero,
    sei_abertura: br(s.data_abertura),
    sei_limite: br(s.data_limite),
    setores_pendentes: listaNatural(set.pendentes.map((x) => x.nome)),
    itens_reiteracao: set.pendentes.map((x) => x.item).join('\n'),
    suporte_subtarefa: a.suporte_num_subtarefa,
    suporte_resposta: a.suporte_resposta,
    data_suporte_resposta: br(a.data_suporte_resposta),
    data_conclusao: br(r.data_conclusao_pat || r.data_conclusao),
    novo_prazo: br(maisDiasUteis(hoje, 5)),
    prazo_renotificacao: br(maisDiasUteis(hoje, 10)),
    exigencia_envio: br(a.exigencia_data_envio),
    exigencia_limite: br(a.exigencia_data_limite),
    motivo_concluir: motivoConcluir(r),
    diligencia_num: a.diligencia_num,
    diligencia_resposta: a.diligencia_resposta,
    data_diligencia_resposta: br(a.data_diligencia_resposta),
    data_extenso: dataExtenso(hoje),
    hoje: br(iso(hoje)),
    assinatura: ASSINATURA
  };
}

// rótulos usados no [PREENCHER: ...] e na lista de campos do editor de modelos
export const CAMPOS = {
  interessado: 'interessado(a)', cpf: 'CPF do interessado', servidor: 'servidor(a)', matricula: 'matrícula', nb: 'NB',
  numero_roi: 'nº da ROI', numero_aro: 'nº da ARO', protocolo_supervisao: 'protocolo da SUPERTEC', protocolo_tarefa: 'protocolo do requerimento de origem',
  data_criacao: 'data de criação da ROI', data_notificacao: 'data da notificação', data_limite: 'prazo da ARO',
  resultado: 'resultado da análise', motivos: 'motivos/orientações', sei_numero: 'nº do processo SEI', sei_abertura: 'data de abertura do SEI',
  sei_limite: 'prazo do SEI', setores_pendentes: 'setores sem manifestação', itens_reiteracao: 'itens da reiteração',
  suporte_subtarefa: 'nº da subtarefa de suporte', suporte_resposta: 'resposta do suporte', data_suporte_resposta: 'data da resposta do suporte',
  data_conclusao: 'data de conclusão da ROI', novo_prazo: 'novo prazo (+5 d.u.)', prazo_renotificacao: 'prazo da renotificação (+10 d.u.)',
  exigencia_envio: 'data de envio da exigência', exigencia_limite: 'data limite da exigência', motivo_concluir: 'motivo da renotificação',
  diligencia_num: 'nº/referência da diligência', diligencia_resposta: 'resultado da diligência', data_diligencia_resposta: 'data de conclusão da diligência', data_extenso: 'local e data', hoje: 'data de hoje', assinatura: 'assinatura do setor'
};

export function preencher(modelo, dados) {
  return String(modelo || '').replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k) => {
    const v = dados[k];
    if (v === undefined || v === null || String(v).trim() === '') return '[PREENCHER: ' + (CAMPOS[k] || k) + ']';
    return String(v);
  });
}

// ---------- prompt da análise: MESMO texto do formulário original (Formulario_ARO_SEST_RD.html) ----------
export function blocoFormulario(f) {
  const v = (x) => (x == null ? '' : String(x));
  let texto = 'PROTOCOLOS E INFORMAÇÕES RELACIONADAS À ARO\n\n' +
    'Interessado(a): ' + v(f.interessado) + '\n\n' +
    'Protocolo da tarefa ROI: ' + v(f.roi) + '\n\n' +
    'Protocolo da subtarefa ARO: ' + v(f.aro) + '\n\n' +
    'Protocolo da SUPERTEC: ' + v(f.supertec) + '\n\n' +
    'Protocolo do requerimento de origem: ' + v(f.requerimento) + '\n\n' +
    'NB: ' + v(f.nb) + '\n\n\n' +
    '1. DESPACHO DA SUPERTEC:\n\n' + v(f.supertec_texto) + '\n\n\n' +
    '2. DESPACHO DA ROI:\n\n' + v(f.roi_texto) + '\n\n\n' +
    'RESULTADO DA ANÁLISE DO SEST RD:\n\n' + v(f.resultado) + '\n';
  if (pedeMotivos(f.resultado)) {
    texto += '\n\nMOTIVOS DA DECISÃO E/OU ORIENTAÇÕES PROCEDIMENTAIS:\n\n' + v(f.motivos) + '\n';
  }
  return texto;
}

// contexto que o SESTRD já conhece e o formulário original não tinha
export function contextoSistema(roi, ctx) {
  if (!roi) return '';
  const a = roi.aro || {}, s = roi.sei || {}, L = [];
  const linha = (rot, val) => { if (val) L.push('- ' + rot + ': ' + val); };
  L.push('CONTEXTO REGISTRADO NO SESTRD (gerado pelo sistema)');
  L.push('');
  L.push('Linha do tempo:');
  linha('Criação da ROI (DER)', br(roi.data_criacao));
  linha('Notificação do(a) servidor(a)', br(a.data_notificacao));
  linha('Prazo da ARO', br(a.data_limite));
  linha('Etapa atual', a.etapa);
  linha('Suporte Técnico aberto em', br(a.data_suporte_abertura));
  linha('Suporte Técnico respondido em', br(a.data_suporte_resposta));
  linha('Processo SEI', s.numero ? s.numero + (s.data_abertura ? ', aberto em ' + br(s.data_abertura) : '') : '');
  linha('Prazo do SEI', br(s.data_limite));
  const set = setoresSEI(roi);
  if (s.numero) {
    linha('Manifestaram-se', set.manifestados.map((x) => x.nome + ' (' + br(x.data) + ')').join('; ') || 'nenhum setor');
    linha('Sem manifestação', set.pendentes.map((x) => x.nome).join('; ') || 'nenhum');
  }
  linha('Encaminhado à SRID/COBEN em', br(roi.data_srid_coben));
  const provs = (ctx && ctx.providencias) || [];
  if (provs.length) {
    L.push('');
    L.push('Providências anotadas pelo SEST-RD:');
    provs.forEach((p) => L.push('- ' + br(String(p.data || '').slice(0, 10)) + ': ' + p.texto));
  }
  const ri = ctx && ctx.reincidencia;
  L.push('');
  if (ri) {
    L.push('Histórico do(a) servidor(a) no SESTRD: ' + ri.total + ' ROI(s); ' + ri.negadas + ' baixa(s) negada(s); ' + ri.sei + ' processo(s) SEI; ' + ri.ro + ' revisão(ões) de ofício. ' + (ri.reincidente ? 'Classificado(a) como REINCIDENTE (2 ou mais ROIs com baixa negada, SEI ou RO).' : 'Não classificado(a) como reincidente.'));
  } else {
    L.push('Histórico do(a) servidor(a) no SESTRD: sem outras ocorrências registradas.');
  }
  return L.join('\n');
}

export function montarPrompt(doc, instrucao, form, roi, ctx, complemento) {
  const partes = [instrucao || doc.padrao, '', REGRAS_IA, '', '---', ''];
  if (doc.comFormulario) { partes.push(blocoFormulario(form)); partes.push(''); }
  else {
    const d = dadosDocumento(roi, ctx);
    partes.push('DADOS DA ROI');
    partes.push('');
    ['servidor', 'matricula', 'numero_roi', 'numero_aro', 'protocolo_supervisao', 'protocolo_tarefa', 'nb', 'interessado'].forEach((k) => {
      partes.push(CAMPOS[k].charAt(0).toUpperCase() + CAMPOS[k].slice(1) + ': ' + (d[k] || '[PREENCHER]'));
    });
    partes.push('');
  }
  const c = contextoSistema(roi, ctx);
  if (c) { partes.push(c); partes.push(''); }
  if (complemento && complemento.trim()) { partes.push('INFORMAÇÕES COMPLEMENTARES:'); partes.push(''); partes.push(complemento.trim()); partes.push(''); }
  return partes.join('\n');
}

// ---------- anonimização (antes de colar na IA) e restauração (depois) ----------
function escapar(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
export function mapaPessoais(roi, form) {
  const a = (roi && roi.aro) || {}, f = form || {};
  const m = [];
  const add = (valor, marcador) => { const v = String(valor || '').trim(); if (v.length >= 3 && !m.some((x) => x.valor === v)) m.push({ valor: v, marcador }); };
  add(f.interessado || a.nome_interessado, '[INTERESSADO]');
  add(a.nome_interessado, '[INTERESSADO]');
  add(a.nome_servidor, '[SERVIDOR]');
  add(a.cpf_interessado, '[CPF]');
  add(f.nb || (roi && roi.nb), '[NB]');
  add(roi && roi.nb, '[NB]');
  add(a.matricula, '[MATRÍCULA]');
  return m.sort((x, y) => y.valor.length - x.valor.length);
}
export function anonimizar(texto, mapa) {
  let t = String(texto || '');
  mapa.forEach(({ valor, marcador }) => { t = t.replace(new RegExp(escapar(valor), 'gi'), marcador); });
  t = t.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF]');          // CPF em texto colado
  t = t.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d\b/g, '[NB]');              // NB (10 dígitos) em texto colado
  return t;
}
export function restaurar(texto, mapa) {
  let t = String(texto || '');
  const usados = {};
  mapa.forEach(({ valor, marcador }) => { if (!usados[marcador]) { usados[marcador] = true; t = t.split(marcador).join(valor); } });
  return t;
}

// ---------- sugestão: qual documento faz sentido agora ----------
export function sugeridos(roi, resultado, hoje = new Date()) {
  const out = [];
  const d = docDoResultado(resultado);
  if (d) { out.push(d.id); if (d.seguinte) out.push(d.seguinte); }
  if (!roi) return out;
  const a = roi.aro || {}, s = roi.sei || {};
  if (a.suporte_resposta && a.suporte_respondido !== false) out.push('ciencia_suporte');
  const porEtapa = { 'Renotificar servidor(a) – exigência cumprida': 'renotif_exigencia', 'Renotificar servidor(a) – concluir a análise do processo': 'renotif_concluir',
    'Renotificar servidor(a) – suporte técnico concluído': 'renotif_suporte', 'Renotificar servidor(a) – diligência concluída': 'renotif_diligencia' };
  if (porEtapa[a.etapa]) out.unshift(porEtapa[a.etapa]);
  if (s.numero) {
    if (roi.status === 'Concluido') out.push('sei_desbloqueio');
    else {
      if (setoresSEI(roi).pendentes.length) out.push('sei_reiteracao');
      if (s.data_abertura && maisDiasUteis(s.data_abertura, 10) <= iso(hoje)) out.push('sei_gerencia');
    }
  }
  return out.filter((x, i) => out.indexOf(x) === i);
}
