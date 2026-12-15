# Etapa 1 dos "Ajustes para a versão 2" (dez/2026) aplicada ao código legado da /v2.
# Uso: python3 scripts/patch_etapa1.py legado-fonte/sestrd.html
# Cada troca exige que o trecho original exista uma única vez; se algo mudou, para sem gravar.
import sys

caminho = sys.argv[1]
s = open(caminho, encoding='utf-8').read()
if 'ETAPAS_V2' in s:
    sys.exit('já aplicado')


def troca(velho, novo, n=1):
    global s
    c = s.count(velho)
    if c != n:
        sys.exit('trecho encontrado %d vez(es), esperado %d:\n%s' % (c, n, velho[:200]))
    s = s.replace(velho, novo)


# ─────────────────────────────────────────────────────────────────────────────
# 1) Datas como dia do calendário + dias úteis
# ─────────────────────────────────────────────────────────────────────────────
troca("""function addWD(date, days) {
  var d = new Date(date), n = 0;
  while (n < days) { d.setDate(d.getDate()+1); if (d.getDay()!==0&&d.getDay()!==6) n++; }
  return d;
}
function fmtISO(d) { return d instanceof Date ? d.toISOString().split('T')[0] : ''; }""",
"""// Datas como DIA DO CALENDÁRIO (v2, dez/2026). Uma data 'AAAA-MM-DD' vira meia-noite UTC no JS, que em
// Fortaleza (UTC-3) cai às 21h do dia anterior: por isso o vencimento ficava vermelho no próprio dia e,
// depois das 21h, "hoje" era gravado como amanhã. dataDia() lê o dia certo de uma data vinda de texto
// (meia-noite UTC) e de um "agora" (new Date()).
function dataDia(x) {
  if (x instanceof Date) {
    if (x.getUTCHours()===0 && x.getUTCMinutes()===0 && x.getUTCSeconds()===0 && x.getUTCMilliseconds()===0)
      return {a:x.getUTCFullYear(), m:x.getUTCMonth(), d:x.getUTCDate()};
    return {a:x.getFullYear(), m:x.getMonth(), d:x.getDate()};
  }
  var p = String(x||'').slice(0,10).split('-');
  return {a:+p[0], m:(+p[1])-1, d:+p[2]};
}
function diaUTC(x) { var k = dataDia(x); return new Date(Date.UTC(k.a, k.m, k.d)); }
// soma dias úteis (seg–sex). Devolve meia-noite UTC do dia (fmtISO lê o dia certo).
function addWD(date, days) {
  var d = diaUTC(date), n = 0;
  while (n < days) { d.setUTCDate(d.getUTCDate()+1); var w = d.getUTCDay(); if (w!==0&&w!==6) n++; }
  return d;
}
function fmtISO(d) {
  if (!(d instanceof Date) || isNaN(d)) return '';
  var k = dataDia(d);
  return k.a+'-'+String(k.m+1).padStart(2,'0')+'-'+String(k.d).padStart(2,'0');
}
function hojeISO() { return fmtISO(new Date()); }""")

troca("""function diffDays(s) {
  if (!s) return null;
  var h = new Date(); h.setHours(0,0,0,0);
  return Math.floor((new Date(s)-h)/86400000);
}""",
"""// dias corridos de hoje até a data (0 = hoje; negativo = já passou)
function diffDays(s) {
  if (!s) return null;
  var a = diaUTC(s), h = diaUTC(new Date());
  if (isNaN(a)) return null;
  return Math.round((a-h)/86400000);
}
// dias úteis (seg–sex) de hoje até a data, para datas de hoje em diante (0 = vence hoje)
function duAte(s) {
  if (!s) return null;
  var l = diaUTC(s), d = diaUTC(new Date()), n = 0;
  if (isNaN(l) || l < d) return null;
  while (d < l) { d.setUTCDate(d.getUTCDate()+1); var w = d.getUTCDay(); if (w!==0&&w!==6) n++; }
  return n;
}
// Semáforo de um prazo (item 6): vermelho só a partir do DIA SEGUINTE à data limite; amarelo nos
// 3 últimos dias úteis, contando o próprio vencimento; verde antes disso.
function corDoPrazo(s) {
  var d = diffDays(s);
  if (d === null) return null;
  if (d < 0) return 'r';
  return duAte(s) <= 2 ? 'a' : 'v';
}""")

# ─────────────────────────────────────────────────────────────────────────────
# 2) Etapas novas + regra única de mudança de etapa + semáforo
# ─────────────────────────────────────────────────────────────────────────────
troca("""function getColor(roi) {
  if (roi.status === 'Concluido') return 'c';
  // Suporte ou Exigencia pendente: prazo suspenso
  if (roi.aro && roi.aro.etapa === 'Suporte Tecnico Pendente') return 'a';
  if (roi.aro && roi.aro.etapa === 'Apuracao de Irregularidade') return 'a';
  var d = diffDays(roi.aro && roi.aro.data_limite ? roi.aro.data_limite : null);
  if (d === null) return 'v';
  if (d >= 0) {
    if (d <= 1) return 'a';
    return 'v';
  }""",
"""// ═══════════════════════════════════════════
// ETAPAS DA ARO (v2, dez/2026 — "Ajustes para a versão 2", itens 1 a 9)
// ═══════════════════════════════════════════
// Os nomes antigos que continuam (exigência, suporte, análise de baixa) mantêm a grafia gravada no banco.
var ET = {
  aguardando:   'Aguardando notificação do SEST-RD',
  notificado:   'Servidor(a) notificado(a)',
  renotificado: 'Servidor(a) renotificado(a)',
  exigencia:    'Processo em Exigencia',
  suporte:      'Suporte Tecnico Pendente',
  diligencia:   'Outras Diligências',
  renExig:      'Renotificar servidor(a) – exigência cumprida',
  renConcluir:  'Renotificar servidor(a) – concluir a análise do processo',
  renSuporte:   'Renotificar servidor(a) – suporte técnico concluído',
  renDilig:     'Renotificar servidor(a) – diligência concluída',
  baixa:        'Analise de Baixa'
};
var ETAPAS_V2 = [ET.aguardando, ET.notificado, ET.renotificado, ET.exigencia, ET.suporte, ET.diligencia,
                 ET.renExig, ET.renConcluir, ET.renSuporte, ET.renDilig, ET.baixa];
// excluídas na v2: as ROIs que ainda estão nelas aparecem para revisão manual
var ETAPAS_ANTIGAS = ['Aguardando resposta','Processo em Fase de RO','Apuracao de Irregularidade','Processo SEI Aberto','Baixa negada — Renotificar'];
var ETAPAS_SUSPENDEM   = [ET.exigencia, ET.suporte, ET.diligencia];          // demandas do próprio INSS: prazo suspenso
var ETAPAS_RENOTIFICAR = [ET.renExig, ET.renConcluir, ET.renSuporte, ET.renDilig];
var ETAPAS_SERVIDOR    = [ET.notificado, ET.renotificado];                    // prazo a cargo do servidor
var ETAPAS_SEST        = [ET.aguardando].concat(ETAPAS_RENOTIFICAR, [ET.baixa]); // a cargo só do SEST-RD
var PRAZO_SERVIDOR_DU = 10, PRAZO_SEST_DU = 3;
var ETAPA_NOME = {
  'Processo em Exigencia':'Processo em Exigência', 'Suporte Tecnico Pendente':'Suporte Técnico Pendente',
  'Analise de Baixa':'Análise de Baixa',
  'Aguardando resposta':'Aguardando resposta (etapa antiga)', 'Processo em Fase de RO':'Processo em Fase de RO (etapa antiga)',
  'Apuracao de Irregularidade':'Apuração de Irregularidade (etapa antiga)', 'Processo SEI Aberto':'Processo SEI Aberto (etapa antiga)',
  'Baixa negada — Renotificar':'Baixa negada — Renotificar (etapa antiga)'
};
function nomeEtapa(e) { return e ? (ETAPA_NOME[e] || e) : '—'; }
function etapaAntiga(e) { return ETAPAS_ANTIGAS.indexOf(e) !== -1; }
// sugestão para a revisão manual das etapas antigas ('' = sem sugestão, escolher)
function sugestaoEtapa(roi) {
  var e = roi && roi.aro ? roi.aro.etapa : '';
  if (e === 'Aguardando resposta') return roi.aro.data_notificacao ? ET.notificado : ET.aguardando;
  if (e === 'Baixa negada — Renotificar') return ET.renConcluir;
  if (e === 'Processo SEI Aberto') return ET.notificado;
  if (e === 'Apuracao de Irregularidade') return ET.exigencia;
  return '';
}
// documento sugerido (tela "Análise e documentos") para cada etapa de renotificação
var DOC_DA_ETAPA = {};
DOC_DA_ETAPA[ET.renExig] = 'renotif_exigencia'; DOC_DA_ETAPA[ET.renConcluir] = 'renotif_concluir';
DOC_DA_ETAPA[ET.renSuporte] = 'renotif_suporte'; DOC_DA_ETAPA[ET.renDilig] = 'renotif_diligencia';
function abrirDocEtapa(id) {
  var roi = state.rois.find(function(r){ return r.id===id; });
  window.__gvDocInicial = roi && roi.aro ? (DOC_DA_ETAPA[roi.aro.etapa] || null) : null;
  showView('documentos', id);
}

// Muda a etapa aplicando as regras de prazo. Não grava (quem chama faz saveSingle e redesenha).
//   notificado/renotificado → data da notificação = hoje (editável) e data limite = +10 d.u. (item 9)
//   renotificar…/análise de baixa → prazo do SEST-RD de 3 d.u., que é também a data limite da ARO (item 7)
//   exigência/suporte/outras diligências → prazo suspenso (amarelo) até a saída da etapa (itens 4, 7, 8)
function mudarEtapa(roi, nova, motivo) {
  if (!roi.aro) roi.aro = {};
  var a = roi.aro, ant = a.etapa, hoje = hojeISO();
  if (ant === nova) return false;
  a.etapa = nova;
  a.etapa_desde = hoje;
  a.data_analise_baixa = null; a.data_limite_baixa = null;
  if (ant === ET.exigencia) a.data_limite_original = null;
  var acao = 'Etapa: '+nomeEtapa(nova);
  if (nova === ET.notificado || nova === ET.renotificado) {
    a.data_notificacao = hoje;
    a.data_limite = fmtISO(addWD(hoje, PRAZO_SERVIDOR_DU));
    a.data_suporte_abertura = null; a.suporte_respondido = false;
    a.data_diligencia_abertura = null; a.diligencia_respondida = false;
    acao = nova === ET.notificado ? 'Servidor notificado' : 'Servidor renotificado';
  } else if (ETAPAS_RENOTIFICAR.indexOf(nova) !== -1 || nova === ET.baixa) {
    var lim = fmtISO(addWD(hoje, PRAZO_SEST_DU));
    a.data_limite_baixa = lim;
    a.data_limite = lim;
    if (nova === ET.baixa) { a.data_analise_baixa = hoje; acao = 'Analise de Baixa iniciada'; }
  } else if (nova === ET.exigencia) {
    a.exigencia_data_envio = null; a.exigencia_data_limite = null;
    a.exigencia_cumprida = false; a.exigencia_limite_manual = false;
    acao = 'Processo em Exigencia iniciado';
  } else if (nova === ET.suporte) {
    a.data_suporte_abertura = hoje; a.suporte_respondido = false;
    a.suporte_resposta = ''; a.data_suporte_resposta = null;
    acao = 'Suporte Tecnico solicitado';
  } else if (nova === ET.diligencia) {
    a.data_diligencia_abertura = hoje; a.diligencia_respondida = false;
    a.diligencia_resposta = ''; a.data_diligencia_resposta = null;
    acao = 'Outras Diligencias iniciadas';
  }
  var det = 'De: '+nomeEtapa(ant);
  if (ETAPAS_SUSPENDEM.indexOf(nova) !== -1) det += ' | Prazo suspenso';
  else if (a.data_limite) det += ' | Data limite: '+fmtBR(a.data_limite);
  addLog(roi, acao, (motivo ? motivo+' | ' : '')+det);
  return true;
}
// Revisão das etapas antigas: só troca o nome da etapa, sem mexer nas datas já gravadas
function reclassificarEtapa(id, nova) {
  var roi = state.rois.find(function(r){ return String(r.id)===String(id); });
  if (!roi || !roi.aro || !nova || ETAPAS_V2.indexOf(nova) === -1) return false;
  var ant = roi.aro.etapa;
  roi.aro.etapa = nova; roi.aro.etapa_desde = hojeISO();
  addLog(roi, 'Etapa reclassificada (revisão das etapas antigas)', nomeEtapa(ant)+' → '+nomeEtapa(nova));
  saveSingle(roi);
  return true;
}
// Exigência vencida (item 4b): no dia seguinte à data limite, a etapa muda sozinha.
function v2AutoEtapas() {
  if (!state.user || !state.rois) return 0;
  var n = 0;
  state.rois.forEach(function(r){
    if (r.status !== 'Pendente' || !r.aro || r.aro.etapa !== ET.exigencia) return;
    var lim = r.aro.exigencia_data_limite;
    if (!lim || diffDays(lim) >= 0) return;
    r.aro.exigencia_cumprida = false;
    mudarEtapa(r, ET.renConcluir, 'Automático: exigência não cumprida até '+fmtBR(lim));
    saveSingle(r); n++;
  });
  if (n) {
    toast(n+(n>1?' ROIs com exigência vencida passaram':' ROI com exigência vencida passou')+' para "Renotificar servidor(a) – concluir a análise do processo".');
    if (state.view==='detail' && state.selROI) renderDetail(state.selROI);
  }
  return n;
}
setInterval(function(){ try { v2AutoEtapas(); } catch(e) { console.error('v2AutoEtapas:', e); } }, 30*60*1000);

function getColor(roi) {
  if (roi.status === 'Concluido') return 'c';
  var et = roi.aro ? roi.aro.etapa : null;
  // prazo suspenso (exigência, suporte técnico, outras diligências): sempre Atenção
  if (ETAPAS_SUSPENDEM.indexOf(et) !== -1 || et === 'Apuracao de Irregularidade') return 'a';
  var lim = roi.aro && roi.aro.data_limite ? roi.aro.data_limite : null;
  var cp = corDoPrazo(lim);
  if (cp === null) return 'v';
  if (cp !== 'r') return cp;""")

troca("""function getSEIColor(roi) {
  if (!roi.sei || !roi.sei.numero) return null;
  var d = diffDays(roi.sei.data_limite);
  if (d === null) return null;
  if (d < 0) return 'r';
  if (d <= 1) return 'a';
  return 'v';
}""",
"""function getSEIColor(roi) {
  if (!roi.sei || !roi.sei.numero) return null;
  return corDoPrazo(roi.sei.data_limite);
}""")

troca("""function getBaixaColor(roi) {
  if (!roi.aro || roi.aro.etapa !== 'Analise de Baixa') return null;
  if (!roi.aro.data_limite_baixa) return null;
  var d = diffDays(roi.aro.data_limite_baixa);
  if (d < 0)  return 'r';
  if (d <= 1) return 'a';
  return 'v';
}""",
"""// prazo do SEST-RD (3 d.u.): análise de baixa e etapas de renotificação
function getBaixaColor(roi) {
  if (!roi.aro || (roi.aro.etapa !== ET.baixa && ETAPAS_RENOTIFICAR.indexOf(roi.aro.etapa) === -1)) return null;
  if (!roi.aro.data_limite_baixa) return null;
  return corDoPrazo(roi.aro.data_limite_baixa);
}""")

# carga: depois de ler as ROIs, aplica a mudança automática da exigência vencida
troca("""    state.rois = (res.data||[]).map(function(r){ return r.data; });
  } catch(e) { console.error('load:', e); state.rois = []; }
}""",
"""    state.rois = (res.data||[]).map(function(r){ return r.data; });
    setTimeout(function(){ try { v2AutoEtapas(); } catch(e) { console.error('v2AutoEtapas:', e); } }, 0);
  } catch(e) { console.error('load:', e); state.rois = []; }
}""")

# ─────────────────────────────────────────────────────────────────────────────
# 3) Lista antiga: filtro e selo de etapa
# ─────────────────────────────────────────────────────────────────────────────
troca("""  var etapasOpts = ['Aguardando resposta','Processo em Exigencia','Processo em Fase de RO','Analise de Baixa','Apuracao de Irregularidade','Suporte Tecnico Pendente','Processo SEI Aberto','Baixa negada — Renotificar'];
  etapasOpts.forEach(function(e){ html += '<option value="'+e+'"'+(filterState.etapa===e?' selected':'')+'>'+e+'</option>'; });""",
"""  var etapasOpts = ETAPAS_V2.concat(ETAPAS_ANTIGAS.filter(function(e){ return state.rois.some(function(r){ return r.status==='Pendente' && r.aro && r.aro.etapa===e; }); }));
  etapasOpts.forEach(function(e){ html += '<option value="'+e+'"'+(filterState.etapa===e?' selected':'')+'>'+nomeEtapa(e)+'</option>'; });""")

troca("""    var etapaCol = r.aro && r.aro.etapa ? r.aro.etapa : '—';""",
"""    var etapaCol = r.aro && r.aro.etapa ? nomeEtapa(r.aro.etapa) : '—';""")
troca("""    if (r.aro && r.aro.etapa==='Suporte Tecnico Pendente') etapaBc='background:var(--amber-lt);color:var(--amber)';
    h += '<td style="max-width:160px""",
"""    if (r.aro && r.aro.etapa==='Suporte Tecnico Pendente') etapaBc='background:var(--amber-lt);color:var(--amber)';
    if (r.aro && r.aro.etapa===ET.diligencia) etapaBc='background:var(--amber-lt);color:var(--amber)';
    if (r.aro && ETAPAS_RENOTIFICAR.indexOf(r.aro.etapa)!==-1) etapaBc='background:var(--blue-lt);color:var(--blue)';
    if (r.aro && etapaAntiga(r.aro.etapa)) etapaBc='background:var(--red-lt);color:var(--red)';
    h += '<td style="max-width:160px""")

# gráfico de etapas
troca("""  var etapaOrdem = ['Aguardando resposta','Processo em Exigencia','Analise de Baixa','Suporte Tecnico Pendente','Processo SEI Aberto','Apuracao de Irregularidade','Baixa negada — Renotificar'];""",
"""  var etapaOrdem = ETAPAS_V2.concat(ETAPAS_ANTIGAS);""")
troca("""  var corMap = {
    'Aguardando resposta':'#3b6fd4',""",
"""  var corMap = {
    'Aguardando notificação do SEST-RD':'#64748b',
    'Servidor(a) notificado(a)':'#3b6fd4',
    'Servidor(a) renotificado(a)':'#2563eb',
    'Outras Diligências':'#a16207',
    'Renotificar servidor(a) – exigência cumprida':'#0e7490',
    'Renotificar servidor(a) – concluir a análise do processo':'#0f766e',
    'Renotificar servidor(a) – suporte técnico concluído':'#0369a1',
    'Renotificar servidor(a) – diligência concluída':'#155e75',
    'Aguardando resposta':'#3b6fd4',""")
troca("""      labels.push(e.length>22?e.substring(0,20)+'...':e);""",
"""      var ne = nomeEtapa(e); labels.push(ne.length>26?ne.substring(0,24)+'...':ne);""")

# ─────────────────────────────────────────────────────────────────────────────
# 4) Detalhe: parecer, NB, etapa e quadros
# ─────────────────────────────────────────────────────────────────────────────
troca("""'>Ratifica o indeferimento</option><option value="Nao ratifica a concessao"'+""",
"""'>Ratifica o indeferimento com indicativo de revisão</option><option value="Nao ratifica a concessao"'+""")
troca("""<input class="edit-roi-field" data-campo="nb" value="'+(roi.nb||'')+'" style""",
"""<input class="edit-roi-field" data-campo="nb" data-mascara-nb="1" placeholder="00/xxx.xxx.xxx-x" value="'+(roi.nb||'')+'" style""")
troca("""<div class="detail-lbl">Data Limite ARO (+10 d.u.)</div>""", """<div class="detail-lbl">Data Limite ARO</div>""")

troca("""    h += '<select data-action="etapa" data-id="'+roi.id+'" style="max-width:300px">';
    var etapas = ['Aguardando resposta','Processo em Exigencia','Processo em Fase de RO','Analise de Baixa','Apuracao de Irregularidade','Suporte Tecnico Pendente','Processo SEI Aberto','Baixa negada — Renotificar'];
    etapas.forEach(function(e) {
      h += '<option'+(roi.aro&&roi.aro.etapa===e?' selected':'')+'>'+e+'</option>';
    });
    h += '</select>';
    if (roi.aro && roi.aro.etapa==='Analise de Baixa' && roi.aro.data_limite_baixa) {
      var bc = getBaixaColor(roi);
      var bcs = {v:'var(--green)',a:'var(--amber)',r:'var(--red)'};
      var bcol = bc ? bcs[bc] : 'var(--gray)';
      h += '<div style="margin-top:.5rem;padding:.5rem .75rem;background:var(--blue-lt);border-radius:var(--radius);font-size:12.5px">';
      h += '<span style="color:var(--blue);font-weight:600">⚖ Em Analise de Baixa</span>';
      h += ' — Prazo chefia: <span style="color:'+bcol+';font-weight:600">'+fmtBR(roi.aro.data_limite_baixa)+' ('+getBaixaStr(roi)+')</span>';
      h += '</div>';
    }""",
"""    var etAtual = roi.aro && roi.aro.etapa ? roi.aro.etapa : '';
    h += '<select data-action="etapa" data-id="'+roi.id+'" style="max-width:460px">';
    if (ETAPAS_V2.indexOf(etAtual) === -1) h += '<option value="" selected disabled>'+(etAtual ? nomeEtapa(etAtual) : 'Escolha a etapa')+'</option>';
    ETAPAS_V2.forEach(function(e) {
      h += '<option value="'+e+'"'+(etAtual===e?' selected':'')+'>'+nomeEtapa(e)+'</option>';
    });
    h += '</select>';
    if (etapaAntiga(etAtual)) {
      var sug = sugestaoEtapa(roi);
      h += '<div style="margin-top:.5rem;padding:.6rem .75rem;background:var(--red-lt);border-radius:var(--radius);font-size:12.5px;color:var(--red)">';
      h += '⚠ A etapa <b>'+etAtual+'</b> não existe mais na v2. Escolha a etapa atual na lista acima (as datas não mudam ao reclassificar por aqui).';
      if (sug) h += ' <button class="btn btn-secondary btn-sm" style="margin-left:.4rem" onclick="if(reclassificarEtapa(\\''+roi.id+'\\',\\''+sug+'\\')){toast(\\'Etapa reclassificada.\\');renderDetail(\\''+roi.id+'\\');}">Usar: '+nomeEtapa(sug)+'</button>';
      h += '</div>';
    }
    if (roi.aro && roi.aro.data_limite_baixa && (etAtual===ET.baixa || ETAPAS_RENOTIFICAR.indexOf(etAtual)!==-1)) {
      var bc = getBaixaColor(roi);
      var bcs = {v:'var(--green)',a:'var(--amber)',r:'var(--red)'};
      var bcol = bc ? bcs[bc] : 'var(--gray)';
      h += '<div style="margin-top:.5rem;padding:.5rem .75rem;background:var(--blue-lt);border-radius:var(--radius);font-size:12.5px">';
      h += '<span style="color:var(--blue);font-weight:600">'+(etAtual===ET.baixa ? '⚖ Em Análise de Baixa' : '📨 Renotificação a cargo do SEST-RD')+'</span>';
      h += ' — Prazo '+(etAtual===ET.baixa ? 'chefia' : 'SEST-RD')+' (= data limite ARO): <span style="color:'+bcol+';font-weight:600">'+fmtBR(roi.aro.data_limite_baixa)+' ('+getBaixaStr(roi)+')</span>';
      h += '</div>';
    }
    if (ETAPAS_RENOTIFICAR.indexOf(etAtual)!==-1) {
      h += '<div style="margin-top:.5rem;display:flex;gap:.5rem;flex-wrap:wrap;align-items:center">';
      h += '<button class="btn btn-secondary btn-sm" onclick="abrirDocEtapa(\\''+roi.id+'\\')">📝 Texto da renotificação</button>';
      h += '<button class="btn btn-primary btn-sm" onclick="renotificar(\\''+roi.id+'\\')">📨 Servidor(a) renotificado(a) (+10 d.u.)</button>';
      h += '<span style="font-size:12px;color:var(--gray)">Envie o e-mail e depois marque como renotificado(a).</span>';
      h += '</div>';
    }""")

# botão "Salvar Dados ARO" na sua própria linha (com a etapa mais alta, ele esticava ao lado dela)
troca("""  h += '<div style="margin-top:.75rem;display:flex;justify-content:flex-end"><button class="btn btn-primary btn-sm" onclick="salvarEdicaoARO(""",
"""  h += '<div style="margin-top:.75rem;display:flex;justify-content:flex-end;align-items:flex-start;grid-column:1/-1"><button class="btn btn-primary btn-sm" onclick="salvarEdicaoARO(""")

# Exigência: botões "Exigência Cumprida" (azul) e "Não Cumprida" (vermelho) — item 5
troca("""        h += '<span style="font-size:12.5px;color:var(--gray)">Quando o segurado cumprir ou o prazo vencer:</span>';
        h += '<button class="btn btn-green btn-sm" onclick="exigenciaParaBaixa(\\''+roi.id+'\\')">✅ Exigencia Cumprida → Analise de Baixa</button>';
        if (naoRatif) {
          h += '<button class="btn btn-sm" style="background:var(--orange-lt);color:var(--orange)" onclick="exigenciaParaApuracao(\\''+roi.id+'\\')">⚠ Nao Cumprida → Apuracao de Irregularidade</button>';
        } else {
          h += '<button class="btn btn-secondary btn-sm" onclick="exigenciaParaBaixa(\\''+roi.id+'\\')">Prazo Vencido → Analise de Baixa</button>';
        }
        h += '</div>';""",
"""        h += '<span style="font-size:12.5px;color:var(--gray)">Resultado da exigência:</span>';
        h += '<button class="btn btn-primary btn-sm" onclick="exigenciaCumprida(\\''+roi.id+'\\')">✅ Exigência Cumprida</button>';
        h += '<button class="btn btn-danger btn-sm" onclick="exigenciaNaoCumprida(\\''+roi.id+'\\')">✕ Não Cumprida</button>';
        h += '<span style="font-size:11.5px;color:var(--gray);flex-basis:100%">Sem marcação, no dia seguinte à data limite o sistema muda sozinho para "Renotificar servidor(a) – concluir a análise do processo".</span>';
        h += '</div>';""")

troca("""        h += '<div class="form-group full" style="display:flex;gap:.75rem;flex-wrap:wrap;align-items:center">';
        h += '<span style="font-size:12.5px;color:var(--gray)">Resultado da exigência:</span>';""",
"""        h += '<div class="form-group full" style="display:flex;flex-direction:row;gap:.75rem;flex-wrap:wrap;align-items:center">';
        h += '<span style="font-size:12.5px;color:var(--gray)">Resultado da exigência:</span>';""")

# Suporte técnico: título e botão de renotificação (item 7)
troca("""<div class="card-title" style="color:var(--amber);margin:0">🔧 Suporte Tecnico — RD</div>""",
"""<div class="card-title" style="color:var(--amber);margin:0">🔧 SUPORTE TÉCNICO</div>""")
troca("""      h += '<button class="btn btn-primary" onclick="renotificar(\\''+roi.id+'\\')">📨 Renotificar Servidor (+5 dias uteis)</button>';
      h += '<span style="font-size:12.5px;color:var(--green);font-weight:500">✅ Chefia respondeu — pronto para renotificar</span>';""",
"""      h += '<button class="btn btn-primary" onclick="renotificar(\\''+roi.id+'\\')">📨 Servidor(a) renotificado(a) (+10 d.u.)</button>';
      h += '<span style="font-size:12.5px;color:var(--green);font-weight:500">✅ Resposta registrada — etapa: '+nomeEtapa(ET.renSuporte)+' (prazo SEST-RD de 3 d.u.)</span>';""")

# Outras Diligências (item 8): mesmo formato do Suporte Técnico
troca("""  // Suporte Tecnico card (shown when etapa is suporte OR when suporte data exists)""",
"""  // Outras Diligências (v2): suspende o prazo como o Suporte Técnico; a baixa leva a "Renotificar – diligência concluída"
  if (roi.aro && (roi.aro.etapa===ET.diligencia || roi.aro.data_diligencia_abertura)) {
    var dResp = roi.aro.diligencia_respondida;
    h += '<div class="card" style="border-left:3px solid var(--amber);margin-bottom:1rem">';
    h += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1rem">';
    h += '<div class="card-title" style="color:var(--amber);margin:0">📂 OUTRAS DILIGÊNCIAS</div>';
    h += '<span class="badge ba">'+(dResp ? '✅ Diligência concluída' : '⏳ Em diligência')+'</span>';
    h += '</div>';
    h += '<div style="background:var(--amber-lt);border-radius:var(--radius);padding:.65rem 1rem;margin-bottom:1rem;font-size:12.5px;color:var(--amber)">';
    h += '⚠ O prazo da ARO está <strong>suspenso</strong> enquanto a diligência não for concluída e o servidor renotificado.';
    h += '</div>';
    h += '<div class="form-grid">';
    h += '<div class="form-group"><label>Número da subtarefa / referência</label>';
    h += '<input value="'+(roi.aro.diligencia_num||'')+'" placeholder="Ex.: nº da subtarefa no PAT" data-action="dilig-num" data-id="'+roi.id+'" style="font-family:var(--mono);font-size:13px"></div>';
    h += '<div class="form-group"><label>Data de abertura da diligência (editável)</label>';
    h += '<input type="date" value="'+(roi.aro.data_diligencia_abertura||'')+'" data-action="dilig-data" data-id="'+roi.id+'"></div>';
    h += '<div class="form-group full"><label>Diligência e resultado</label>';
    if (dResp) {
      h += '<div style="padding:.6rem .75rem;background:var(--green-lt);border-radius:var(--radius);font-size:13px;color:var(--text)">'+(roi.aro.diligencia_resposta||'')+'</div>';
      h += '<div style="font-size:11.5px;color:var(--gray);margin-top:.3rem">Concluída em: '+fmtBR(roi.aro.data_diligencia_resposta)+'</div>';
    } else {
      h += '<textarea id="inp-dilig-resp" placeholder="Descreva a diligência e o resultado obtido..." style="min-height:90px">'+(roi.aro.diligencia_resposta||'')+'</textarea>';
    }
    h += '</div>';
    h += '<div class="form-group full" style="display:flex;gap:.75rem;align-items:center;flex-wrap:wrap">';
    if (!dResp) {
      if (state.user && state.user.perfil === 'chefia') {
        h += '<button class="btn btn-primary" onclick="registrarBaixaDiligencia(\\''+roi.id+'\\')">💾 Registrar baixa da diligência</button>';
        h += '<span style="font-size:12.5px;color:var(--gray)">A etapa passa para "'+nomeEtapa(ET.renDilig)+'" (prazo SEST-RD de 3 d.u.).</span>';
      } else {
        h += '<div style="padding:.65rem 1rem;background:var(--amber-lt);border-radius:var(--radius);font-size:12.5px;color:var(--amber)">⏳ Aguardando a Chefia registrar a baixa da diligência.</div>';
      }
    } else {
      h += '<button class="btn btn-primary" onclick="renotificar(\\''+roi.id+'\\')">📨 Servidor(a) renotificado(a) (+10 d.u.)</button>';
    }
    h += '</div></div></div>';
  }

  // Suporte Tecnico card (shown when etapa is suporte OR when suporte data exists)""")

# ─────────────────────────────────────────────────────────────────────────────
# 5) Ações: troca de etapa, exigência, suporte, diligência, renotificação, baixa negada
# ─────────────────────────────────────────────────────────────────────────────
ini = s.index("  if (action==='etapa') {\n    var etapaAnterior = roi.aro.etapa;")
fim = s.index("  if (action==='exig-data') {", ini)
s = s[:ini] + """  if (action==='etapa') {
    if (t.value && mudarEtapa(roi, t.value)) {
      saveSingle(roi);
      toast('Etapa: '+nomeEtapa(t.value)+(ETAPAS_SUSPENDEM.indexOf(t.value)!==-1 ? ' — prazo suspenso' : (roi.aro.data_limite ? ' — data limite '+fmtBR(roi.aro.data_limite) : '')));
    }
    renderDetail(id);
  }
  if (action==='dilig-num') {
    roi.aro.diligencia_num = t.value;
    addLog(roi,'Diligencia: referencia registrada', t.value);
    saveSingle(roi); toast('Referência da diligência salva!');
  }
  if (action==='dilig-data') {
    roi.aro.data_diligencia_abertura = t.value;
    addLog(roi,'Diligencia: data de abertura editada manualmente', t.value);
    saveSingle(roi); toast('Data de abertura da diligência salva!');
  }

""" + s[fim:]

troca("""  roi.aro.suporte_respondido    = true;
  roi.aro.suporte_resposta      = resp;
  roi.aro.data_suporte_resposta = fmtISO(new Date());
  addLog(roi,'Chefia registrou resposta ao Suporte Tecnico', resp.substring(0,80)+(resp.length>80?'...':''));
  save();
  toast('Resposta registrada! Notificador pode agora renotificar o servidor.');
  renderDetail(id);
}""",
"""  roi.aro.suporte_respondido    = true;
  roi.aro.suporte_resposta      = resp;
  roi.aro.data_suporte_resposta = hojeISO();
  addLog(roi,'Chefia registrou resposta ao Suporte Tecnico', resp.substring(0,80)+(resp.length>80?'...':''));
  mudarEtapa(roi, ET.renSuporte, 'Resposta do Suporte Técnico registrada');
  saveSingle(roi);
  toast('Resposta registrada! Etapa: '+nomeEtapa(ET.renSuporte)+' (prazo SEST-RD até '+fmtBR(roi.aro.data_limite)+').');
  renderDetail(id);
}
function registrarBaixaDiligencia(id) {
  var roi = state.rois.find(function(r){ return r.id===id; });
  if (!roi) { toast('ROI nao encontrada.'); return; }
  var el = document.getElementById('inp-dilig-resp');
  var resp = el ? el.value.trim() : '';
  if (!resp) { toast('Descreva a diligência e o resultado antes de registrar a baixa.'); return; }
  roi.aro.diligencia_respondida    = true;
  roi.aro.diligencia_resposta      = resp;
  roi.aro.data_diligencia_resposta = hojeISO();
  addLog(roi,'Baixa da diligencia registrada', resp.substring(0,80)+(resp.length>80?'...':''));
  mudarEtapa(roi, ET.renDilig, 'Diligência concluída');
  saveSingle(roi);
  toast('Diligência concluída! Etapa: '+nomeEtapa(ET.renDilig)+' (prazo SEST-RD até '+fmtBR(roi.aro.data_limite)+').');
  renderDetail(id);
}""")

ini = s.index("function exigenciaParaBaixa(id) {")
fim = s.index("function getTextoDespacho(roi) {", ini)
s = s[:ini] + """// Exigência (item 4): cumprida → renotificar (exigência cumprida); não cumprida → renotificar (concluir a análise)
function exigenciaCumprida(id) {
  var roi = state.rois.find(function(r){ return r.id===id; });
  if (!roi) return;
  roi.aro.exigencia_cumprida = true;
  mudarEtapa(roi, ET.renExig, 'Exigência cumprida');
  saveSingle(roi);
  toast('Etapa: '+nomeEtapa(ET.renExig)+' (prazo SEST-RD até '+fmtBR(roi.aro.data_limite)+').');
  renderDetail(id);
}
function exigenciaNaoCumprida(id) {
  var roi = state.rois.find(function(r){ return r.id===id; });
  if (!roi) return;
  roi.aro.exigencia_cumprida = false;
  mudarEtapa(roi, ET.renConcluir, 'Exigência não cumprida');
  saveSingle(roi);
  toast('Etapa: '+nomeEtapa(ET.renConcluir)+' (prazo SEST-RD até '+fmtBR(roi.aro.data_limite)+').');
  renderDetail(id);
}
// nomes antigos, caso algum botão guardado ainda os chame
var exigenciaParaBaixa = exigenciaCumprida, exigenciaParaApuracao = exigenciaNaoCumprida;


""" + s[fim:]

ini = s.index("function renotificar(id) {")
fim = s.index("function salvarEdicaoROI(id) {", ini)
s = s[:ini] + """// Servidor(a) renotificado(a) (item 9): data da notificação = hoje (editável) e +10 d.u.
function renotificar(id) {
  var roi = state.rois.find(function(r){ return r.id===id; });
  if (!roi) return;
  mudarEtapa(roi, ET.renotificado);
  saveSingle(roi);
  toast('Servidor(a) renotificado(a)! Novo prazo: '+fmtBR(roi.aro.data_limite));
  renderDetail(id);
}


""" + s[fim:]

troca("""  roi.aro.etapa='Baixa negada — Renotificar';
  roi.aro.data_analise_baixa=null; roi.aro.data_limite_baixa=null;
  addLog(roi,'Baixa negada pela Chefia','Servidor sera renotificado');
  saveSingle(roi); toast('Baixa negada. ARO retorna para renotificacao.');""",
"""  addLog(roi,'Baixa negada pela Chefia','Servidor sera renotificado');
  mudarEtapa(roi, ET.renConcluir, 'Baixa negada pela Chefia');
  saveSingle(roi); toast('Baixa negada. Etapa: '+nomeEtapa(ET.renConcluir)+'.');""")

troca("""    roi.aro.status = 'Pendente';
    roi.aro.etapa  = 'Aguardando resposta';""",
"""    roi.aro.status = 'Pendente';
    roi.aro.etapa  = ET.aguardando;""")

# cadastro e importações: notificado quando já tem data de notificação; senão aguardando o SEST-RD
troca("""      data_notificacao: dataN, data_limite: limARO,
      status:'Pendente', etapa:'Aguardando resposta'
    },""",
"""      data_notificacao: dataN, data_limite: limARO,
      status:'Pendente', etapa: dataN ? ET.notificado : ET.aguardando
    },""")
troca("""        data_notificacao: dataN, data_limite: limARO,
        status:'Pendente', etapa:'Aguardando resposta'
      },""",
"""        data_notificacao: dataN, data_limite: limARO,
        status:'Pendente', etapa: dataN ? ET.notificado : ET.aguardando
      },""")
troca("""          status: 'Pendente',
          etapa: 'Aguardando resposta'
        },""",
"""          status: 'Pendente',
          etapa: ET.aguardando
        },""")

# ─────────────────────────────────────────────────────────────────────────────
# 6) Parecer "Ratifica o indeferimento com indicativo de revisão" e máscara do NB (trecho 1)
# ─────────────────────────────────────────────────────────────────────────────
troca("""    'Ratifica o indeferimento':'Ratifica o indeferimento',
    'Nao ratifica a concessao':'Não ratifica a concessão',""",
"""    'Ratifica o indeferimento':'Ratifica o indeferimento com indicativo de revisão',
    'Nao ratifica a concessao':'Não ratifica a concessão',""")
troca("""            <option value="Ratifica o indeferimento">Ratifica o indeferimento</option>""",
"""            <option value="Ratifica o indeferimento">Ratifica o indeferimento com indicativo de revisão</option>""")
troca("""<input id="f-nb" placeholder="Nº benefício">""",
"""<input id="f-nb" data-mascara-nb="1" placeholder="00/xxx.xxx.xxx-x">""")

troca("""function addLog(roi, acao, detalhe) {""",
"""// NB no formato 00/xxx.xxx.xxx-x: digita-se só o número; a espécie fica 00 até ser ajustada à mão
function mascaraNB(v) {
  var t = String(v||''), esp, n, d;
  if (t.indexOf('/') !== -1) {           // já tem a espécie: o que vem antes da barra
    esp = ('00'+t.split('/')[0].replace(/\\D/g,'')).slice(-2);
    n = t.split('/').slice(1).join('').replace(/\\D/g,'').slice(0,10);
    if (!n && !t.split('/')[0].replace(/\\D/g,'')) return '';
  } else {
    d = t.replace(/\\D/g,'');
    if (d.length < 3) return t;         // ainda digitando (ou apagando): não força a máscara
    if (d.length > 10) { esp = d.slice(0,2); n = d.slice(2,12); } else { esp = '00'; n = d; }
  }
  var r = esp+'/'+n.slice(0,3);
  if (n.length > 3) r += '.'+n.slice(3,6);
  if (n.length > 6) r += '.'+n.slice(6,9);
  if (n.length > 9) r += '-'+n.slice(9,10);
  return r;
}
document.addEventListener('input', function(e) {
  var t = e.target;
  if (!t || !t.getAttribute || !t.getAttribute('data-mascara-nb')) return;
  var noFim = t.selectionStart === t.value.length && (!e.inputType || e.inputType.indexOf('insert') === 0);
  var m = mascaraNB(t.value);
  if (m !== t.value && noFim) t.value = m;
});
document.addEventListener('blur', function(e) {
  var t = e.target;
  if (t && t.getAttribute && t.getAttribute('data-mascara-nb') && t.value) t.value = mascaraNB(t.value);
}, true);

function addLog(roi, acao, detalhe) {""")

open(caminho, 'w', encoding='utf-8').write(s)
print('etapa 1 aplicada em', caminho)
