# Etapa 2 dos "Ajustes para a versão 2" (dez/2026): SEI (itens 12–14), relatórios em 3 cores,
# histórico de etapas e indicador de atuação do SEST-RD (item 11). Roda depois do patch_etapa1.py.
# Uso: python3 scripts/patch_etapa2.py legado-fonte/sestrd.html
import sys

caminho = sys.argv[1]
s = open(caminho, encoding='utf-8').read()
if 'ETAPAS_V2' not in s:
    sys.exit('aplique antes o patch_etapa1.py')
if 'sestTempo' in s:
    sys.exit('já aplicado')


def troca(velho, novo, n=1):
    global s
    c = s.count(velho)
    if c != n:
        sys.exit('trecho encontrado %d vez(es), esperado %d:\n%s' % (c, n, velho[:300]))
    s = s.replace(velho, novo)


# ─────────────────────────────────────────────────────────────────────────────
# 1) Histórico de etapas (base do indicador de atuação do SEST-RD — só daqui para frente)
# ─────────────────────────────────────────────────────────────────────────────
troca("""function mudarEtapa(roi, nova, motivo) {
  if (!roi.aro) roi.aro = {};
  var a = roi.aro, ant = a.etapa, hoje = hojeISO();
  if (ant === nova) return false;""",
"""// Histórico de etapas: roi.aro.etapas_hist = [{e, ini, fim, lim}] (datas AAAA-MM-DD; fim null = etapa atual;
// lim = data limite da ARO na etapa, usada para separar o prazo do servidor do atraso dele).
function histAbrir(roi, etapa, ini, limAnterior) {
  var a = roi.aro; if (!a) return;
  if (!a.etapas_hist) a.etapas_hist = [];
  var h = a.etapas_hist, ult = h.length ? h[h.length-1] : null;
  ini = ini || hojeISO();
  if (ult && !ult.fim) {
    ult.fim = ini < ult.ini ? ult.ini : ini;
    if (limAnterior !== undefined) ult.lim = limAnterior || null;
  }
  if (etapa) h.push({ e: etapa, ini: ini, fim: null, lim: a.data_limite || null });
}

function mudarEtapa(roi, nova, motivo, dataBase) {
  if (!roi.aro) roi.aro = {};
  var a = roi.aro, ant = a.etapa, hoje = dataBase || hojeISO(), limAnt = a.data_limite;
  if (ant === nova) return false;""")
troca("""  var det = 'De: '+nomeEtapa(ant);
  if (ETAPAS_SUSPENDEM.indexOf(nova) !== -1) det += ' | Prazo suspenso';""",
"""  histAbrir(roi, nova, hoje, limAnt);
  var det = 'De: '+nomeEtapa(ant);
  if (ETAPAS_SUSPENDEM.indexOf(nova) !== -1) det += ' | Prazo suspenso';""")
troca("""  var ant = roi.aro.etapa;
  roi.aro.etapa = nova; roi.aro.etapa_desde = hojeISO();
  addLog(roi, 'Etapa reclassificada (revisão das etapas antigas)'""",
"""  var ant = roi.aro.etapa;
  roi.aro.etapa = nova; roi.aro.etapa_desde = hojeISO();
  histAbrir(roi, nova, hojeISO(), roi.aro.data_limite);
  addLog(roi, 'Etapa reclassificada (revisão das etapas antigas)'""")

# baixa aprovada: fecha o histórico e guarda a data da baixa no app
troca("""  roi.status='Concluido'; roi.aro.status='Concluido';
  roi.aro.etapa='Baixa aprovada pela Chefia';""",
"""  roi.status='Concluido'; roi.aro.status='Concluido';
  histAbrir(roi, null, hojeISO(), roi.aro.data_limite);
  roi.aro.data_baixa_app = hojeISO();
  roi.aro.etapa='Baixa aprovada pela Chefia';""")
troca("""    roi.aro.status = 'Pendente';
    roi.aro.etapa  = ET.aguardando;""",
"""    roi.aro.status = 'Pendente';
    roi.aro.etapa  = ET.aguardando;
    roi.aro.data_baixa_app = null;
    histAbrir(roi, ET.aguardando, hojeISO());""")

# cadastro e importações: o histórico começa no cadastro
troca("""  state.rois.unshift(novaROI); saveSingle(novaROI); idmeSyncROI(novaROI);
  closeModal(); toast('ROI cadastrada!');""",
"""  histAbrir(novaROI, novaROI.aro.etapa, hojeISO());
  state.rois.unshift(novaROI); saveSingle(novaROI); idmeSyncROI(novaROI);
  closeModal(); toast('ROI cadastrada!');""")
troca("""    state.rois.unshift(novaROI); saveSingle(novaROI); idmeSyncROI(novaROI); criadas++;""",
"""    histAbrir(novaROI, novaROI.aro.etapa, hojeISO());
    state.rois.unshift(novaROI); saveSingle(novaROI); idmeSyncROI(novaROI); criadas++;""")
troca("""                 acao: 'ROI criada via importação CSV em lote', detalhe: '' }]
      };
      state.rois.unshift(novaROI);""",
"""                 acao: 'ROI criada via importação CSV em lote', detalhe: '' }]
      };
      histAbrir(novaROI, novaROI.aro.etapa, hojeISO());
      state.rois.unshift(novaROI);""")

# ─────────────────────────────────────────────────────────────────────────────
# 2) Semáforo do SEI (item 12) e cores dos relatórios (3 cores)
# ─────────────────────────────────────────────────────────────────────────────
troca("""function getColor(roi) {
  if (roi.status === 'Concluido') return 'c';
  var et = roi.aro ? roi.aro.etapa : null;""",
"""// SEI (item 12): aberto (roxo) = nº registrado, sem instauração; o SEST-RD tem PRAZO_SEI_INSTAURAR d.u. para instaurar.
// instaurado (verde-escuro) = despacho de instauração e notificações; prazo do servidor (+10 d.u.).
// expirado (vermelho) = SEST-RD atrasado: não instaurou no prazo, ou o prazo do SEI instaurado venceu sem encaminhamento.
// encaminhado (azul) = enviado à SRD/COBEN (vai para Análise de Baixa).
var PRAZO_SEI_INSTAURAR = 3;
function seiRegistradoEm(roi) {
  var s = roi.sei || {};
  if (s.data_registro) return s.data_registro;
  var l = (roi.logs||[]).find(function(x){ return String(x.acao||'').indexOf('SEI numero registrado') === 0; });
  return l && l.ts ? fmtISO(new Date(l.ts)) : null;
}
function seiLimiteInstaurar(roi) {
  var r = seiRegistradoEm(roi);
  return r ? fmtISO(addWD(r, PRAZO_SEI_INSTAURAR)) : null;
}
function getColorSEI(roi) {
  var s = roi.sei;
  if (!s || !s.numero) return null;
  if (roi.data_srid_coben) return 'xe';
  if (!s.data_abertura) {                       // data_abertura = data de INSTAURAÇÃO do SEI
    var li = seiLimiteInstaurar(roi);
    return li && corDoPrazo(li) === 'r' ? 'xv' : 'x';
  }
  var et = roi.aro ? roi.aro.etapa : null;
  if (ETAPAS_SUSPENDEM.indexOf(et) !== -1) return 'xi';
  var lim = (roi.aro && roi.aro.data_limite) || s.data_limite;
  return corDoPrazo(lim) === 'r' ? 'xv' : 'xi';
}
// Relatórios e estatísticas: só verde, amarelo e vermelho (as cores do SEI ficam no Painel e na Lista)
function corRelatorio(roi) {
  var c = getColor(roi);
  if (c === 'x' || c === 'xv') return 'r';
  if (c === 'xi') { var et = roi.aro ? roi.aro.etapa : null; if (ETAPAS_SUSPENDEM.indexOf(et) !== -1) return 'a'; return corDoPrazo(roi.aro && roi.aro.data_limite) || 'v'; }
  if (c === 'xe') return getBaixaColor(roi) || 'v';
  return c;
}

function getColor(roi) {
  if (roi.status === 'Concluido') return 'c';
  var cs = getColorSEI(roi);
  if (cs) return cs;
  var et = roi.aro ? roi.aro.etapa : null;""")
# com o SEI tratado antes, o trecho "expirado" do getColor antigo fica só para quem não tem SEI
troca("""var LABELS = {v:'No Prazo',a:'Atencao',r:'Abrir SEI',x:'SEI Aberto',xv:'SEI Expirado',c:'Concluido'};
var DOTS   = {v:'🟢',a:'🟡',r:'🔴',x:'🟣',xv:'🟣',c:'⚪'};
var BADGEC = {v:'bg',a:'ba',r:'br',x:'bx',xv:'bx',c:'bz'};
var ROWC   = {v:'rv',a:'ra',r:'rr',x:'rx',xv:'rx',c:'rc'};""",
"""var LABELS = {v:'No Prazo',a:'Atencao',r:'Abrir SEI',x:'SEI Aberto',xv:'SEI Expirado',xi:'SEI Instaurado',xe:'SEI Encaminhado',c:'Concluido'};
var DOTS   = {v:'🟢',a:'🟡',r:'🔴',x:'🟣',xv:'🔴',xi:'🟢',xe:'🔵',c:'⚪'};
var BADGEC = {v:'bg',a:'ba',r:'br',x:'bx',xv:'br',xi:'bg',xe:'bb',c:'bz'};
var ROWC   = {v:'rv',a:'ra',r:'rr',x:'rx',xv:'rx',xi:'rv',xe:'rv',c:'rc'};""")
troca("""var PRIORITY_ORDER = {r:0,'xv':1,'x':2,a:3,v:4,c:99};""",
"""var PRIORITY_ORDER = {r:0,'xv':1,'x':2,a:3,'xe':4,'xi':5,v:6,c:99};""")
troca("""function anCor(r) { try { return getColor(r); } catch (e) { return ''; } }""",
"""function anCor(r) { try { return corRelatorio(r); } catch (e) { return ''; } }""")
troca("""  h += anSelect('cor', 'Situação', [{ v: 'v' }, { v: 'a' }, { v: 'r' }, { v: 'x' }, { v: 'c' }], f.cor, function (v) { return v === 'x' ? 'SEI aberto / expirado' : LABELS[v]; });""",
"""  h += anSelect('cor', 'Situação', [{ v: 'v' }, { v: 'a' }, { v: 'r' }, { v: 'c' }], f.cor, function (v) { return { v: 'No prazo (verde)', a: 'Atenção (amarelo)', r: 'Fora do prazo (vermelho)', c: 'Concluída' }[v]; });""")
troca("""  if (f.cor) p.push('Situação: ' + (f.cor === 'x' ? 'SEI aberto' : LABELS[f.cor]));""",
"""  if (f.cor) p.push('Situação: ' + ({ v: 'No prazo', a: 'Atenção', r: 'Fora do prazo', c: 'Concluída' }[f.cor] || f.cor));""")

# despacho SEI também para quem já está em "SEI aberto"/"expirado"
troca("""  if (getColor(roi)==='r') {
    h += '<button class="btn btn-sm" style="background:var(--red-lt);color:var(--red)" onclick="showView(\\'despacho\\',\\''+roi.id+'\\')" >⚖ Gerar Despacho SEI</button>';""",
"""  if (['r','x','xv'].indexOf(getColor(roi)) !== -1) {
    h += '<button class="btn btn-sm" style="background:var(--red-lt);color:var(--red)" onclick="showView(\\'despacho\\',\\''+roi.id+'\\')" >⚖ Gerar Despacho SEI</button>';""")

# ─────────────────────────────────────────────────────────────────────────────
# 3) Quadro do SEI (itens 13 e 14)
# ─────────────────────────────────────────────────────────────────────────────
troca("""  if (sc) h += badge(sc, sc==='v'?'SEI no Prazo':sc==='a'?'SEI: Atencao':'SEI Expirado');""",
"""  var scx = getColorSEI(roi);
  if (scx) h += badge(scx==='xi' ? 'v' : scx, {x:'SEI aberto — instaurar até '+fmtBR(seiLimiteInstaurar(roi)), xv:'SEI expirado', xi:'SEI instaurado', xe:'SEI encaminhado à SRD/COBEN'}[scx]);""")
troca("""  h += '<div class="form-group"><label>Data de Abertura do SEI</label>';""",
"""  h += '<div class="form-group"><label>Data de Instauração do SEI <span style="font-weight:400;color:var(--gray)">(despacho de abertura e notificações)</span></label>';""")
troca("""  h += '<div class="form-group" style="justify-content:flex-end;align-items:flex-end">';
  h += (roi.sei&&roi.sei.numero?'<span style="font-size:12.5px;color:var(--roxo)">🟣 Processo registrado</span>':'<span style="font-size:12.5px;color:var(--gray)">Preencha para registrar</span>');
  if (roi.data_srid_coben) {
    h += '<br><span style="font-size:11.5px;color:var(--green);font-weight:500;margin-top:.25rem;display:block">✅ Enc. SRID/COBEN: '+fmtBR(roi.data_srid_coben)+'</span>';
  }
  h += '</div></div></div>';""",
"""  h += '<div class="form-group"><label>Nº da tarefa de Revisão de Ofício criada (SARD)</label>';
  h += '<input value="'+((roi.sei&&roi.sei.tarefa_ro)||'')+'" placeholder="nº da tarefa no PAT" data-action="sei-ro" data-id="'+roi.id+'" style="font-family:var(--mono);font-size:13px"></div>';
  h += '<div class="form-group full" style="grid-column:1/-1"><label>Observações e registros <span style="font-weight:400;color:var(--gray)">(ex.: nº do processo SEI que encaminha a RO à SARD)</span></label>';
  h += '<textarea data-action="sei-obs" data-id="'+roi.id+'" style="min-height:70px;border:2px solid var(--amber)">'+((roi.sei&&roi.sei.observacoes)||'').replace(/</g,'&lt;')+'</textarea></div>';
  h += '<div class="form-group full" style="grid-column:1/-1"><div style="font-size:12px;color:var(--gray);display:block">';
  h += 'Ao preencher a <b>data de instauração</b>, a ARO passa para "Servidor(a) notificado(a)", com a data da notificação igual à da instauração e +10 d.u. (a data limite do SEI vira a data limite da ARO). ';
  h += 'Ao preencher <b>Enc. p/ SRID/COBEN</b>, a ARO vai para Análise de Baixa.';
  h += '</div></div></div></div>';""")

ini = s.index("  if (action==='sei-num') {")
fim = s.index("function registrarRespostaSuporte(id) {", ini)
s = s[:ini] + """  if (action==='sei-num') {
    if (!roi.sei) roi.sei = {};
    roi.sei.numero = t.value;
    if (t.value && !roi.sei.data_registro) roi.sei.data_registro = hojeISO();
    addLog(roi,'SEI numero registrado', t.value);
    saveSingle(roi); toast(t.value && !roi.sei.data_abertura ? 'SEI registrado. Prazo para instaurar: até '+fmtBR(seiLimiteInstaurar(roi))+'.' : 'SEI atualizado!');
    renderDetail(id);
  }
  if (action==='sei-ro') {
    if (!roi.sei) roi.sei = {};
    roi.sei.tarefa_ro = t.value;
    addLog(roi,'SEI: tarefa de Revisao de Oficio registrada', t.value);
    saveSingle(roi); toast('Nº da tarefa de RO salvo!');
  }
  if (action==='sei-obs') {
    if (!roi.sei) roi.sei = {};
    roi.sei.observacoes = t.value;
    addLog(roi,'SEI: observacoes atualizadas', t.value.substring(0,80)+(t.value.length>80?'...':''));
    saveSingle(roi); toast('Observações salvas!');
  }
  // Instauração do SEI (item 14): servidor notificado na data da instauração, +10 d.u.; limite do SEI = limite da ARO
  if (action==='sei-data') {
    if (!roi.sei) roi.sei = {};
    roi.sei.data_abertura = t.value;
    if (t.value) {
      if (!roi.sei.limite_manual) roi.sei.data_limite = fmtISO(addWD(t.value, PRAZO_SERVIDOR_DU));
      if (!roi.sei.data_registro) roi.sei.data_registro = t.value;
      var limAntSEI = roi.aro.data_limite;
      var mudou = mudarEtapa(roi, ET.notificado, 'Instauração do SEI '+(roi.sei.numero||''), t.value);
      roi.aro.data_limite = roi.sei.data_limite;
      if (!mudou) {                     // já estava "notificado": a notificação do SEI abre um novo prazo do servidor
        roi.aro.data_notificacao = t.value;
        histAbrir(roi, ET.notificado, t.value, limAntSEI);
      } else if (roi.aro.etapas_hist && roi.aro.etapas_hist.length) {
        roi.aro.etapas_hist[roi.aro.etapas_hist.length-1].lim = roi.aro.data_limite;
      }
      addLog(roi,'SEI instaurado', t.value+' | Servidor notificado | Data limite: '+fmtBR(roi.sei.data_limite));
      saveSingle(roi); toast('SEI instaurado em '+fmtBR(t.value)+'. Servidor(a) notificado(a) — prazo até '+fmtBR(roi.sei.data_limite)+'.');
    } else { saveSingle(roi); }
    renderDetail(id);
  }
  if (action==='sei-limite-manual') {
    if (!roi.sei) roi.sei = {};
    roi.sei.data_limite   = t.value || null;
    roi.sei.limite_manual = !!t.value;
    if (t.value && roi.sei.data_abertura) roi.aro.data_limite = t.value;
    addLog(roi, t.value?'SEI: data limite ajustada manualmente':'SEI: data limite manual removida', t.value||'');
    saveSingle(roi);
    toast(t.value?'Data limite SEI (e da ARO) definida manualmente: '+fmtBR(t.value):'Data limite SEI manual removida.');
    renderDetail(id);
  }
}
""" + s[fim:]

# Enc. p/ SRID/COBEN → SEI encaminhado (azul) e Análise de Baixa
troca("""  if (action==='srid-data') {
    roi.data_srid_coben = t.value || null;
    addLog(roi, t.value ? 'Encaminhado para SRID/COBEN' : 'Data SRID/COBEN removida', t.value || '');
    save();
    if (t.value) toast('Data SRID/COBEN registrada: '+fmtBR(t.value));
    renderDetail(id);
  }""",
"""  if (action==='srid-data') {
    roi.data_srid_coben = t.value || null;
    addLog(roi, t.value ? 'Encaminhado para SRID/COBEN' : 'Data SRID/COBEN removida', t.value || '');
    if (t.value) mudarEtapa(roi, ET.baixa, 'SEI encaminhado à SRD/COBEN');
    saveSingle(roi);
    if (t.value) toast('SEI encaminhado em '+fmtBR(t.value)+'. ARO em Análise de Baixa (prazo chefia até '+fmtBR(roi.aro.data_limite_baixa)+').');
    renderDetail(id);
  }""")

# ─────────────────────────────────────────────────────────────────────────────
# 4) Indicador de atuação do SEST-RD (item 11) — complementar; o IdME oficial não muda
# ─────────────────────────────────────────────────────────────────────────────
troca("""function renderAnalises() {""",
"""// ═══════════════════════════════════════════
// ATUAÇÃO DO SEST-RD (item 11 dos ajustes da v2)
// Dias a cargo exclusivo do SEST-RD, do cadastro da ROI à baixa (inclui a fase do SEI). Saem da conta:
// exigência, suporte técnico, outras diligências e o prazo do servidor após (re)notificação, enquanto dentro do prazo
// (o atraso do servidor volta a contar contra o SEST-RD). Só ROIs com DER a partir de SEST_INICIO (histórico de etapas da v2).
// Fechamento mensal automático no Supabase (sest_tempo_setup.sql: último dia do mês, 23h59) em IDME.cfg.sest_fechamentos.
// ═══════════════════════════════════════════
var SEST_INICIO = '2026-12-15', SEST_META = 15;
function sestNoEscopo(r) { return !!(r && r.data_criacao && r.data_criacao >= SEST_INICIO && r.aro && r.aro.etapas_hist && r.aro.etapas_hist.length); }
function sestIsoMais(s, n) { var d = diaUTC(s); d.setUTCDate(d.getUTCDate()+n); return fmtISO(d); }
// dias no intervalo [a, b): corridos ou úteis (seg–sex)
function sestDias(a, b, uteis) {
  if (!a || !b || b <= a) return 0;
  var d = diaUTC(a), f = diaUTC(b), n = 0;
  if (!uteis) return Math.round((f-d)/86400000);
  while (d < f) { var w = d.getUTCDay(); if (w!==0&&w!==6) n++; d.setUTCDate(d.getUTCDate()+1); }
  return n;
}
function sestTempo(r, ref, uteis) {
  var a = r.aro || {}, t = { sest: 0, servidor: 0, atrasoServidor: 0, suspenso: 0, total: 0 };
  ref = ref || hojeISO();
  (a.etapas_hist || []).forEach(function (seg) {
    var ini = seg.ini, fim = seg.fim || ref;
    if (fim > ref) fim = ref;
    if (!ini || ini >= fim) return;
    var dur = sestDias(ini, fim, uteis);
    t.total += dur;
    if (ETAPAS_SUSPENDEM.indexOf(seg.e) !== -1 || seg.e === 'Apuracao de Irregularidade') { t.suspenso += dur; return; }
    if (ETAPAS_SERVIDOR.indexOf(seg.e) !== -1) {
      var lim = seg.fim ? seg.lim : (a.data_limite || seg.lim);
      var corte = lim ? sestIsoMais(lim, 1) : fim;        // o servidor tem até o fim do dia limite
      if (corte > fim) corte = fim;
      if (corte < ini) corte = ini;
      var noPrazo = sestDias(ini, corte, uteis);
      t.servidor += noPrazo; t.atrasoServidor += dur - noPrazo; t.sest += dur - noPrazo;
      return;
    }
    t.sest += dur;
  });
  return t;
}
function sestMedia(lista) {
  if (!lista.length) return { media: null, n: 0, meta: 0, pct: null };
  var soma = 0, meta = 0;
  lista.forEach(function (v) { soma += v; if (v <= SEST_META) meta++; });
  return { media: Math.round(soma/lista.length*10)/10, n: lista.length, meta: meta, pct: Math.round(meta/lista.length*100) };
}
// mês AAAA-MM: baixadas no mês (tempo total até a baixa) e pendentes no fim do mês (ou hoje, no mês corrente)
function sestResumoMes(rois, mes, uteis) {
  var p = mes.split('-'), ini = mes+'-01';
  var fimMes = fmtISO(new Date(Date.UTC(+p[0], +p[1], 0))), hoje = hojeISO();
  var ref = fimMes < hoje ? fimMes : hoje;
  var baix = [], pend = [];
  rois.filter(sestNoEscopo).forEach(function (r) {
    var db = r.aro.data_baixa_app;
    if (r.status === 'Concluido' && db && db >= ini && db <= ref) baix.push(sestTempo(r, db, uteis).sest);
    var criada = r.aro.etapas_hist[0].ini;
    if (criada <= ref && !(r.status === 'Concluido' && db && db <= ref)) pend.push(sestTempo(r, ref, uteis).sest);
  });
  return { mes: mes, ref: ref, baixadas: sestMedia(baix), pendentes: sestMedia(pend) };
}
function sestFmt(x) { return x.media === null ? '—' : idmeFmt(x.media, 1) + ' d'; }
function sestCorMedia(m) { return m === null ? 'var(--gray)' : m <= SEST_META ? 'var(--green)' : m <= SEST_META*1.1 ? 'var(--amber)' : 'var(--red)'; }
function anHTMLSest(rois) {
  var uteis = AN.sestModo === 'u', un = uteis ? 'dias úteis' : 'dias corridos';
  var h = '<div class="card" style="margin-bottom:1rem;background:var(--blue-lt);color:var(--navy);font-size:13px">';
  h += '<b>Indicador complementar — não altera o IdME ARO oficial.</b> Mede os dias a cargo exclusivo do SEST-RD, do cadastro da ROI à baixa (inclui a fase do processo SEI). ';
  h += 'Ficam fora da conta: exigência, suporte técnico, outras diligências e o prazo do servidor após a (re)notificação, enquanto dentro do prazo — o atraso do servidor volta a contar. ';
  h += 'Só ROIs com DER a partir de ' + fmtBR(SEST_INICIO) + '. Meta: até ' + SEST_META + ' dias. Fechamento automático no último dia de cada mês, às 23h59.</div>';
  h += '<div style="display:flex;gap:.35rem;margin-bottom:1rem">';
  [['c', 'Dias corridos'], ['u', 'Dias úteis']].forEach(function (o) {
    var on = (AN.sestModo || 'c') === o[0];
    h += '<button class="btn btn-sm ' + (on ? 'btn-primary' : 'btn-secondary') + '" onclick="AN.sestModo=\\'' + o[0] + '\\';renderAnalises()">' + o[1] + '</button>';
  });
  h += '</div>';
  var noEsc = rois.filter(sestNoEscopo);
  var atual = sestResumoMes(rois, hojeISO().slice(0, 7), uteis);
  function card(tit, x, sub) {
    return '<div class="card" style="flex:1 1 240px"><div style="font-size:12px;color:var(--gray);font-weight:600;text-transform:uppercase">' + tit + '</div>' +
      '<div style="font-size:28px;font-weight:700;color:' + sestCorMedia(x.media) + '">' + sestFmt(x) + '</div>' +
      '<div style="font-size:12.5px;color:var(--gray)">' + x.n + ' ARO(s) · ' + (x.pct === null ? '—' : x.pct + '% dentro da meta') + ' · ' + sub + '</div></div>';
  }
  h += '<div style="display:flex;flex-wrap:wrap;gap:.75rem;margin-bottom:1rem">';
  h += card('Baixadas no mês (ao vivo)', atual.baixadas, un);
  h += card('Pendentes hoje', atual.pendentes, un);
  var sv = [], su = [], at = [];
  noEsc.forEach(function (r) { var t = sestTempo(r, r.status === 'Concluido' && r.aro.data_baixa_app ? r.aro.data_baixa_app : hojeISO(), uteis); sv.push(t.servidor); su.push(t.suspenso); at.push(t.atrasoServidor); });
  function med(l) { if (!l.length) return '—'; var s0 = 0; l.forEach(function (v) { s0 += v; }); return idmeFmt(Math.round(s0/l.length*10)/10, 1) + ' d'; }
  h += '<div class="card" style="flex:1 1 240px;font-size:13px"><div style="font-size:12px;color:var(--gray);font-weight:600;text-transform:uppercase;margin-bottom:.4rem">Outros responsáveis (média por ARO)</div>' +
       'Servidor, dentro do prazo: <b>' + med(sv) + '</b><br>Atraso do servidor (conta para o SEST-RD): <b>' + med(at) + '</b><br>INSS — exigência, suporte, diligências: <b>' + med(su) + '</b></div>';
  h += '</div>';
  // fechamentos mensais
  var fech = (IDME.cfg && IDME.cfg.sest_fechamentos) || {};
  var meses = Object.keys(fech).sort().reverse();
  h += '<div class="card" style="margin-bottom:1rem"><div class="card-title">Fechamentos mensais (' + un + ')</div>';
  if (!meses.length) h += '<p style="font-size:13px;color:var(--gray)">Ainda sem fechamento. O primeiro sai em ' + fmtBR(fmtISO(new Date(Date.UTC(+hojeISO().slice(0,4), +hojeISO().slice(5,7), 0)))) + ', às 23h59 (depois de rodar sest_tempo_setup.sql no Supabase).</p>';
  else {
    h += '<table class="roi-table" style="font-size:12.5px"><thead><tr><th>Mês</th><th>Baixadas: média</th><th>n</th><th>Na meta</th><th>Pendentes: média</th><th>n</th><th>Na meta</th></tr></thead><tbody>';
    meses.forEach(function (m) {
      var x = fech[m][uteis ? 'u' : 'c'] || {}, b = x.baixadas || {}, p0 = x.pendentes || {};
      h += '<tr><td>' + m.slice(5) + '/' + m.slice(0, 4) + '</td><td style="font-weight:600;color:' + sestCorMedia(b.media === undefined ? null : b.media) + '">' + (b.media === null || b.media === undefined ? '—' : idmeFmt(b.media, 1) + ' d') + '</td><td>' + (b.n || 0) + '</td><td>' + (b.n ? Math.round((b.meta||0)/b.n*100) + '%' : '—') + '</td>' +
           '<td style="font-weight:600;color:' + sestCorMedia(p0.media === undefined ? null : p0.media) + '">' + (p0.media === null || p0.media === undefined ? '—' : idmeFmt(p0.media, 1) + ' d') + '</td><td>' + (p0.n || 0) + '</td><td>' + (p0.n ? Math.round((p0.meta||0)/p0.n*100) + '%' : '—') + '</td></tr>';
    });
    h += '</tbody></table>';
  }
  h += '</div>';
  // por ARO
  h += '<div class="card"><div class="card-title">Por ARO (' + un + ')</div>';
  if (!noEsc.length) h += '<p style="font-size:13px;color:var(--gray)">Nenhuma ROI no escopo ainda (DER a partir de ' + fmtBR(SEST_INICIO) + ', com os filtros acima).</p>';
  else {
    h += '<div style="overflow-x:auto"><table class="roi-table" style="font-size:12.5px"><thead><tr><th>ROI / ARO</th><th>Servidor</th><th>Etapa</th><th>SEST-RD</th><th>Servidor no prazo</th><th>Atraso do servidor*</th><th>Suspenso (INSS)</th><th>Total</th><th>Meta</th></tr></thead><tbody>';
    noEsc.map(function (r) { return { r: r, t: sestTempo(r, r.status === 'Concluido' && r.aro.data_baixa_app ? r.aro.data_baixa_app : hojeISO(), uteis) }; })
      .sort(function (x, y) { return y.t.sest - x.t.sest; })
      .forEach(function (x) {
        var ok = x.t.sest <= SEST_META;
        h += '<tr><td><a href="#" onclick="showView(\\'detail\\',\\'' + x.r.id + '\\');return false">' + idmeEsc(x.r.numero_roi || '') + '</a><div style="font-size:11px;color:var(--gray)">' + idmeEsc(x.r.numero_aro || '') + '</div></td>' +
             '<td style="font-size:12.5px">' + idmeEsc(idmeServNome(x.r)) + '</td><td style="font-size:12.5px">' + idmeEsc(x.r.status === 'Concluido' ? 'Concluída em ' + fmtBR(x.r.aro.data_baixa_app) : nomeEtapa(x.r.aro.etapa)) + '</td>' +
             '<td style="font-weight:700;color:' + (ok ? 'var(--green)' : 'var(--red)') + '">' + x.t.sest + ' d</td><td>' + x.t.servidor + ' d</td><td>' + x.t.atrasoServidor + ' d</td><td>' + x.t.suspenso + ' d</td><td>' + x.t.total + ' d</td><td>' + (ok ? '✓' : '✕') + '</td></tr>';
      });
    h += '</tbody></table></div><p style="font-size:11.5px;color:var(--gray);margin-top:.5rem">* O atraso do servidor já está somado na coluna SEST-RD (prazo contra o SEST-RD).</p>';
  }
  h += '</div>';
  return h;
}

function renderAnalises() {""")
troca("""['es', 'Entradas e saídas (IdME)'], ['lista', 'Lista detalhada'], ['completo', 'Relatório completo']].forEach(function (t) {""",
"""['es', 'Entradas e saídas (IdME)'], ['sest', 'Atuação do SEST-RD'], ['lista', 'Lista detalhada'], ['completo', 'Relatório completo']].forEach(function (t) {""")
troca("""  else if (AN.aba === 'lista') h += anHTMLLista(rois);""",
"""  else if (AN.aba === 'lista') h += anHTMLLista(rois);
  else if (AN.aba === 'sest') h += anHTMLSest(rois);""")

open(caminho, 'w', encoding='utf-8').write(s)
print('etapa 2 aplicada em', caminho)
