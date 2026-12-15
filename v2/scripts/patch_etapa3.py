# Etapa 3 dos "Ajustes para a versão 2" (dez/2026): feriados nacionais em todos os prazos em dias úteis e
# Apuração de Irregularidade (item 15: Ofício de Defesa, BLOCRE, cientificação/desbloqueio, resultado, RCCA).
# Roda depois do patch_etapa2.py.  Uso: python3 scripts/patch_etapa3.py legado-fonte/sestrd.html
import sys

caminho = sys.argv[1]
s = open(caminho, encoding='utf-8').read()
if 'sestTempo' not in s:
    sys.exit('aplique antes o patch_etapa2.py')
if 'ehDiaUtil' in s:
    sys.exit('já aplicado')


def troca(velho, novo, n=1):
    global s
    c = s.count(velho)
    if c != n:
        sys.exit('trecho encontrado %d vez(es), esperado %d:\n%s' % (c, n, velho[:300]))
    s = s.replace(velho, novo)


# ─────────────────────────────────────────────────────────────────────────────
# 1) Calendário: feriados nacionais + Sexta-feira Santa em TODOS os dias úteis do app
# ─────────────────────────────────────────────────────────────────────────────
troca("""function diaUTC(x) { var k = dataDia(x); return new Date(Date.UTC(k.a, k.m, k.d)); }""",
"""function diaUTC(x) { var k = dataDia(x); return new Date(Date.UTC(k.a, k.m, k.d)); }
// Feriados nacionais (1/1, Tiradentes, Trabalho, Independência, N. Sra. Aparecida, Finados, Proclamação da República,
// Consciência Negra, Natal) + Sexta-feira Santa (móvel). Valem para todos os prazos em dias úteis (v2, dez/2026).
var FERIADOS_FIXOS = ['01-01','04-21','05-01','09-07','10-12','11-02','11-15','11-20','12-25'];
var _pascoa = {};
function pascoaUTC(a) {
  if (_pascoa[a]) return _pascoa[a];
  var b=a%19, c=Math.floor(a/100), d=a%100, e=Math.floor(c/4), f=c%4, g=Math.floor((c+8)/25), h=Math.floor((c-g+1)/3),
      i=(19*b+c-e-h+15)%30, k=Math.floor(d/4), l=d%4, m=(32+2*f+2*k-i-l)%7, n=Math.floor((b+11*i+22*m)/451),
      mes=Math.floor((i+m-7*n+114)/31), dia=((i+m-7*n+114)%31)+1;
  return (_pascoa[a] = Date.UTC(a, mes-1, dia));
}
function ehFeriado(d) {   // d = meia-noite UTC do dia
  var mmdd = String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');
  if (FERIADOS_FIXOS.indexOf(mmdd) !== -1) return true;
  return d.getTime() === pascoaUTC(d.getUTCFullYear()) - 2*86400000;   // Sexta-feira Santa
}
function ehDiaUtil(d) { var w = d.getUTCDay(); return w!==0 && w!==6 && !ehFeriado(d); }""")
troca("""  while (n < days) { d.setUTCDate(d.getUTCDate()+1); var w = d.getUTCDay(); if (w!==0&&w!==6) n++; }""",
"""  while (n < days) { d.setUTCDate(d.getUTCDate()+1); if (ehDiaUtil(d)) n++; }""")
troca("""  while (d < l) { d.setUTCDate(d.getUTCDate()+1); var w = d.getUTCDay(); if (w!==0&&w!==6) n++; }""",
"""  while (d < l) { d.setUTCDate(d.getUTCDate()+1); if (ehDiaUtil(d)) n++; }""")
troca("""  while (d < f) { var w = d.getUTCDay(); if (w!==0&&w!==6) n++; d.setUTCDate(d.getUTCDate()+1); }""",
"""  while (d < f) { if (ehDiaUtil(d)) n++; d.setUTCDate(d.getUTCDate()+1); }""")
troca("""  while (t < fim) { t += 86400000; var d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) n++; }""",
"""  while (t < fim) { t += 86400000; if (ehDiaUtil(new Date(t))) n++; }""")
troca("""// dias úteis (seg–sex) de hoje até a data, para datas de hoje em diante (0 = vence hoje)""",
"""// dias úteis (seg–sex, sem feriados) de hoje até a data, para datas de hoje em diante (0 = vence hoje)""")
troca("""function tlDU(a, b) { // dias úteis entre duas datas ISO (seg–sex)""", """function tlDU(a, b) { // dias úteis entre duas datas ISO (seg–sex, sem feriados)""")

# ─────────────────────────────────────────────────────────────────────────────
# 2) Apuração de Irregularidade (item 15)
# ─────────────────────────────────────────────────────────────────────────────
troca("""function getColor(roi) {
  if (roi.status === 'Concluido') return 'c';
  var cs = getColorSEI(roi);""",
"""// ═══ APURAÇÃO DE IRREGULARIDADE (item 15) ═══
// Só para "Não ratifica a concessão" e "Ratifica a concessão com indicativo de revisão". Dados em roi.apuracao:
// {despacho, prazo_dias (30 urbano / 60 rural), limite, limite_manual, competencia, data_blocre, texto_blocre,
//  ciencia, texto_desbloqueio, resultado, rcca, obs}. O Ofício de Defesa põe a ARO em "Processo em Exigência"
// (prazo suspenso), com a data limite da fase como data limite da ARO; os botões e a virada automática são os da exigência.
var APURACAO_PARECERES = ['Nao ratifica a concessao', 'Ratifica a concessao com indicativo de revisao'];
var APURACAO_SEI_AUTORIZACAO = '35014.302994/2026-79';
function temApuracao(roi) { return APURACAO_PARECERES.indexOf(roi.parecer) !== -1; }
// base + N dias corridos (exclui o dia do início, inclui o do vencimento); caindo em sábado, domingo ou feriado, vai ao próximo dia útil
function vencimentoCorridos(base, dias) {
  if (!base) return '';
  var d = diaUTC(base); d.setUTCDate(d.getUTCDate() + Number(dias || 0));
  while (!ehDiaUtil(d)) d.setUTCDate(d.getUTCDate() + 1);
  return fmtISO(d);
}
var DIAS_SEMANA = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
function apTextoBlocre(roi) {
  var ap = roi.apuracao || {}, nrc = roi.parecer === 'Nao ratifica a concessao';
  return [
    'PROCESSO EM REVISAO DE OFICIO APOS SUPERTEC ' + (nrc ? 'NAO RATIFICAR A CONCESSAO' : 'RATIFICAR A CONCESSAO COM INDICATIVO DE REVISAO') + '. ROI ' + (roi.numero_roi || '[ROI]') + '.',
    'Bloqueio cautelar da competência ' + (ap.competencia || '[MM/AAAA]') + ' (NB ' + (roi.nb || '[NB]') + '), com fundamento no art. 179-E do RPS e art. 45 da LEI Nº 9.784, DE 29 DE JANEIRO DE 1999, tendo em vista necessidade de cientificação mais célere/tentativas prévias frustradas de contato com o(a) segurado(a). Ação autorizada pela SRD/SRNE via processo SEI nº ' + APURACAO_SEI_AUTORIZACAO + ', como fluxo alternativo para a redução de tarefas de Revisão de Ofício Identificada dessa jurisdição.',
    'Orienta-se o desbloqueio do referido crédito, após cientificação da parte a respeito do processo revisional em curso, a quem caberá se manifestar e/ou apresentar documentos no prazo estipulado, conforme despacho do(a) servidor(a) revisor(a).',
    'Caso a parte interessada compareça a uma agência do INSS, orienta-se ao(à) servidor(a) responsável pelo atendimento a inserir despacho nos autos da ROI nº ' + (roi.numero_roi || '[ROI]') + '.',
    'Prazo da fase de Ofício de Defesa será de ' + (ap.prazo_dias || 30) + ' dias da ciência da pendência.',
    'Sem mais, que se dê continuidade ao processo.'
  ].join('\\n\\n');
}
function apTextoDesbloqueio(roi) {
  var ap = roi.apuracao || {}, lim = ap.limite, ds = lim ? DIAS_SEMANA[diaUTC(lim).getUTCDay()] : '';
  return [
    'DESBLOQUEIO REALIZADO NA PRESENTE DATA (' + fmtBR(hojeISO()) + '), referente ao pagamento da competência ' + (ap.competencia || '[MM/AAAA]') + ' (NB ' + (roi.nb || '[NB]') + '), tendo em vista cientificação do interessado a respeito do processo revisional em curso em ' + (ap.ciencia ? fmtBR(ap.ciencia) : '[DATA DA CIÊNCIA]') + ', conforme consulta ao Histórico de Ações (PAT)/entrega de correspondência com aviso de recebimento (AR).',
    'Caberá à Vossa Senhoria manifestar-se e/ou apresentar documentos solicitados em despacho nos autos da ROI ' + (roi.numero_roi || '[ROI]') + ' no prazo de ' + (ap.prazo_dias || 30) + ' dias contados da ciência. Portanto, o cumprimento da exigência deverá ocorrer até o dia ' + (lim ? fmtBR(lim) + ' (' + ds + ')' : '[DATA LIMITE]') + '. Após essa data, caso apresente elementos probatórios insuficientes ou mesmo não cumpra a exigência, benefício será suspenso conforme art. 179, §§ 4º e 5º do Regulamento da Previdência Social (aprovado pelo Decreto nº 3.048/1999).',
    'Após processamento do comando (de até 72h), a parte interessada poderá realizar o saque do valor na rede bancária.',
    'Sem mais, que se dê continuidade ao processo.'
  ].join('\\n\\n');
}
// leva a data limite da fase para a ARO, quando a ARO está na exigência aberta pela apuração
function apSincronizarARO(roi) {
  var ap = roi.apuracao || {}, a = roi.aro;
  if (!a || a.etapa !== ET.exigencia || a.exigencia_origem !== 'apuracao') return;
  a.exigencia_data_limite = ap.limite || null;
  a.exigencia_limite_manual = true;
  a.data_limite = ap.limite || a.data_limite;
}
function apDefesaNoPrazo(id) {
  var roi = state.rois.find(function(r){ return r.id===id; }); if (!roi) return;
  roi.aro.exigencia_cumprida = true;
  mudarEtapa(roi, ET.renExig, 'Apuração: defesa apresentada no prazo');
  saveSingle(roi); toast('Etapa: '+nomeEtapa(ET.renExig)+' (prazo SEST-RD até '+fmtBR(roi.aro.data_limite)+').'); renderDetail(id);
}
function apPrazoExpirado(id) {
  var roi = state.rois.find(function(r){ return r.id===id; }); if (!roi) return;
  roi.aro.exigencia_cumprida = false;
  mudarEtapa(roi, ET.renConcluir, 'Apuração: prazo do Ofício de Defesa expirado');
  saveSingle(roi); toast('Etapa: '+nomeEtapa(ET.renConcluir)+' (prazo SEST-RD até '+fmtBR(roi.aro.data_limite)+').'); renderDetail(id);
}
function apRefazerTexto(id, qual) {
  var roi = state.rois.find(function(r){ return r.id===id; }); if (!roi) return;
  roi.apuracao = roi.apuracao || {};
  if (qual === 'blocre') roi.apuracao.texto_blocre = apTextoBlocre(roi); else roi.apuracao.texto_desbloqueio = apTextoDesbloqueio(roi);
  saveSingle(roi); renderDetail(id); toast('Texto-padrão refeito com os dados atuais.');
}
function apCopiar(elId) {
  var el = document.getElementById(elId); if (!el) return;
  var ok = function(){ toast('Despacho copiado — cole no PAT.'); };
  try { navigator.clipboard.writeText(el.value).then(ok, function(){ el.select(); document.execCommand('copy'); ok(); }); }
  catch (e) { el.select(); document.execCommand('copy'); ok(); }
}
function apHTML(roi) {
  var ap = roi.apuracao || {}, a = roi.aro || {}, id = roi.id;
  var ativa = a.etapa === ET.exigencia && a.exigencia_origem === 'apuracao';
  var inp = 'style="font-size:13px"', h = '';
  h += '<div class="card" style="border-left:3px solid var(--amber);margin-bottom:1rem">';
  h += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1rem">';
  h += '<div class="card-title" style="margin:0;background:#FFF5C2;color:#7A5200;padding:.15rem .5rem;border-radius:4px">⚖ APURAÇÃO DE IRREGULARIDADE</div>';
  if (ap.limite) {
    var cp = corDoPrazo(ap.limite), dd = diffDays(ap.limite);
    h += '<span class="badge ' + ({v:'bg',a:'ba',r:'br'}[cp]||'bz') + '">Ofício de Defesa: ' + (dd < 0 ? Math.abs(dd)+'d expirado' : dd === 0 ? 'vence hoje' : dd+'d restantes') + ' (' + fmtBR(ap.limite) + ')</span>';
  }
  h += '</div>';
  h += '<div class="form-grid">';
  h += '<div class="form-group"><label>Data do despacho Ofício de Defesa</label><input type="date" value="'+(ap.despacho||'')+'" data-action="ap-despacho" data-id="'+id+'"></div>';
  h += '<div class="form-group"><label>Prazo para atendimento (em dias)</label><select data-action="ap-prazo" data-id="'+id+'" '+inp+'>';
  h += '<option value="30"'+((ap.prazo_dias||30)==30?' selected':'')+'>30 — trabalhador urbano</option><option value="60"'+(ap.prazo_dias==60?' selected':'')+'>60 — trabalhador rural</option></select></div>';
  h += '<div class="form-group"><label>Data Limite Fase Ofício de Defesa (calculada — editável)'+(ap.limite_manual?' <span style="color:var(--amber);font-size:10px">manual</span>':'')+'</label>';
  h += '<input type="date" value="'+(ap.limite||'')+'" data-action="ap-limite" data-id="'+id+'" title="Data + prazo em dias corridos; caindo em sábado, domingo ou feriado, vai ao próximo dia útil"></div>';
  h += '<div class="form-group"><label>Cientificação (para fins de desbloqueio)</label><input type="date" value="'+(ap.ciencia||'')+'" data-action="ap-ciencia" data-id="'+id+'"></div>';
  h += '<div class="form-group full" style="grid-column:1/-1"><div style="font-size:12px;color:var(--gray);display:block">Ao informar o despacho, a ARO vai para "Processo em Exigência" (prazo suspenso), com a data do despacho como data de notificação e a data limite da fase como data limite da ARO. A cientificação recalcula a data limite a partir da ciência.</div></div>';
  if (ativa) {
    h += '<div class="form-group full" style="grid-column:1/-1;display:flex;flex-direction:row;gap:.75rem;flex-wrap:wrap;align-items:center">';
    h += '<span style="font-size:12.5px;color:var(--gray)">Resultado do Ofício de Defesa:</span>';
    h += '<button class="btn btn-primary btn-sm" onclick="apDefesaNoPrazo(\\''+id+'\\')">✅ Defesa apresentada no prazo</button>';
    h += '<button class="btn btn-danger btn-sm" onclick="apPrazoExpirado(\\''+id+'\\')">✕ Prazo expirado</button>';
    h += '<span style="font-size:11.5px;color:var(--gray);flex-basis:100%">Sem marcação, no dia seguinte à data limite o sistema muda sozinho para "Renotificar servidor(a) – concluir a análise do processo".</span>';
    h += '</div>';
  }
  // BLOCRE
  h += '<div class="form-group full" style="grid-column:1/-1"><div class="detail-lbl" style="color:#B5006B;margin-top:.5rem">BLOCRE</div></div>';
  h += '<div class="form-group"><label>Competência (mm/aaaa)</label><input value="'+(ap.competencia||'')+'" placeholder="11/2026" maxlength="7" data-action="ap-comp" data-id="'+id+'" style="font-family:var(--mono);font-size:13px"></div>';
  h += '<div class="form-group"><label>Data da operação</label><input type="date" value="'+(ap.data_blocre||'')+'" data-action="ap-blocre-data" data-id="'+id+'"></div>';
  if (ap.texto_blocre) {
    h += '<div class="form-group full" style="grid-column:1/-1"><label>Despacho de bloqueio para o PAT (editável)</label>';
    h += '<textarea id="ap-txt-blocre-'+id+'" data-action="ap-txt-blocre" data-id="'+id+'" style="min-height:270px;font-size:12.5px">'+ap.texto_blocre.replace(/</g,'&lt;')+'</textarea>';
    h += '<div style="display:flex;gap:.5rem;margin-top:.4rem"><button class="btn btn-primary btn-sm" onclick="apCopiar(\\'ap-txt-blocre-'+id+'\\')">📋 Copiar despacho</button><button class="btn btn-secondary btn-sm" onclick="apRefazerTexto(\\''+id+'\\',\\'blocre\\')">↺ Refazer texto-padrão</button></div></div>';
  }
  if (ap.texto_desbloqueio) {
    h += '<div class="form-group full" style="grid-column:1/-1"><label>Despacho de desbloqueio para o PAT (editável)</label>';
    h += '<textarea id="ap-txt-desb-'+id+'" data-action="ap-txt-desb" data-id="'+id+'" style="min-height:270px;font-size:12.5px">'+ap.texto_desbloqueio.replace(/</g,'&lt;')+'</textarea>';
    h += '<div style="display:flex;gap:.5rem;margin-top:.4rem"><button class="btn btn-primary btn-sm" onclick="apCopiar(\\'ap-txt-desb-'+id+'\\')">📋 Copiar despacho</button><button class="btn btn-secondary btn-sm" onclick="apRefazerTexto(\\''+id+'\\',\\'desbloqueio\\')">↺ Refazer texto-padrão</button></div></div>';
  }
  // resultado
  h += '<div class="form-group"><label>Resultado</label><select data-action="ap-resultado" data-id="'+id+'" '+inp+'><option value="">—</option>';
  ['Concessão ratificada','NB suspenso','NB cessado'].forEach(function(o){ h += '<option'+(ap.resultado===o?' selected':'')+'>'+o+'</option>'; });
  h += '</select></div>';
  h += '<div class="form-group"><label>RCCA criada (nº do protocolo PAT)</label><input value="'+(ap.rcca||'')+'" data-action="ap-rcca" data-id="'+id+'" style="font-family:var(--mono);font-size:13px"></div>';
  h += '<div class="form-group full" style="grid-column:1/-1"><label>Observações</label><textarea data-action="ap-obs" data-id="'+id+'" style="min-height:60px">'+(ap.obs||'').replace(/</g,'&lt;')+'</textarea></div>';
  h += '</div></div>';
  return h;
}

function getColor(roi) {
  if (roi.status === 'Concluido') return 'c';
  var cs = getColorSEI(roi);""")

# a exigência aberta pela apuração não mostra o quadro de exigência comum (tem o seu)
troca("""  if (roi.aro && (roi.aro.etapa === 'Processo em Exigencia' || roi.aro.etapa === 'Apuracao de Irregularidade' || roi.aro.exigencia_data_envio)) {""",
"""  if (temApuracao(roi)) h += apHTML(roi);
  if (roi.aro && roi.aro.exigencia_origem !== 'apuracao' && (roi.aro.etapa === 'Processo em Exigencia' || roi.aro.etapa === 'Apuracao de Irregularidade' || roi.aro.exigencia_data_envio)) {""")
# mudarEtapa: uma exigência nova é "comum" até a apuração dizer o contrário
troca("""  } else if (nova === ET.exigencia) {
    a.exigencia_data_envio = null; a.exigencia_data_limite = null;""",
"""  } else if (nova === ET.exigencia) {
    a.exigencia_origem = null;
    a.exigencia_data_envio = null; a.exigencia_data_limite = null;""")
# virada automática: motivo certo quando é o Ofício de Defesa
troca("""    mudarEtapa(r, ET.renConcluir, 'Automático: exigência não cumprida até '+fmtBR(lim));""",
"""    mudarEtapa(r, ET.renConcluir, (r.aro.exigencia_origem === 'apuracao' ? 'Automático: prazo do Ofício de Defesa expirado em ' : 'Automático: exigência não cumprida até ')+fmtBR(lim));""")

# ações da apuração
troca("""  if (action==='dilig-num') {""",
"""  if (action && action.indexOf('ap-') === 0) {
    roi.apuracao = roi.apuracao || {};
    var ap = roi.apuracao, redesenhar = true;
    if (!ap.prazo_dias) ap.prazo_dias = 30;
    if (action==='ap-prazo') {
      ap.prazo_dias = Number(t.value);
      if (!ap.limite_manual) ap.limite = vencimentoCorridos(ap.ciencia || ap.despacho, ap.prazo_dias);
      apSincronizarARO(roi);
      addLog(roi, 'Apuração: prazo para atendimento', ap.prazo_dias+' dias'+(ap.limite?' | Data limite: '+fmtBR(ap.limite):''));
    }
    if (action==='ap-despacho') {
      ap.despacho = t.value || null;
      if (t.value) {
        ap.limite_manual = false;
        ap.limite = vencimentoCorridos(ap.ciencia || t.value, ap.prazo_dias);
        mudarEtapa(roi, ET.exigencia, 'Apuração de Irregularidade — Ofício de Defesa', t.value);
        roi.aro.exigencia_origem = 'apuracao';
        roi.aro.exigencia_data_envio = t.value;
        roi.aro.data_notificacao = t.value;
        apSincronizarARO(roi);
        addLog(roi, 'Apuração: despacho Ofício de Defesa', fmtBR(t.value)+' | '+ap.prazo_dias+' dias | Data limite: '+fmtBR(ap.limite));
        toast('Ofício de Defesa registrado. Processo em Exigência até '+fmtBR(ap.limite)+'.');
      }
    }
    if (action==='ap-limite') {
      ap.limite = t.value || vencimentoCorridos(ap.ciencia || ap.despacho, ap.prazo_dias);
      ap.limite_manual = !!t.value;
      apSincronizarARO(roi);
      addLog(roi, 'Apuração: data limite '+(t.value?'ajustada manualmente':'recalculada'), fmtBR(ap.limite));
    }
    if (action==='ap-ciencia') {
      ap.ciencia = t.value || null;
      ap.limite_manual = false;
      ap.limite = vencimentoCorridos(ap.ciencia || ap.despacho, ap.prazo_dias);
      apSincronizarARO(roi);
      if (t.value) ap.texto_desbloqueio = apTextoDesbloqueio(roi);
      addLog(roi, 'Apuração: cientificação registrada', fmtBR(t.value)+' | Nova data limite: '+fmtBR(ap.limite));
      if (t.value) toast('Cientificação em '+fmtBR(t.value)+'. Data limite: '+fmtBR(ap.limite)+'. Despacho de desbloqueio gerado.');
    }
    if (action==='ap-comp') {
      var mm = t.value.replace(/[^0-9]/g,'');
      ap.competencia = mm.length >= 6 ? mm.slice(0,2)+'/'+mm.slice(2,6) : t.value;
      addLog(roi, 'Apuração: competência do BLOCRE', ap.competencia);
    }
    if (action==='ap-blocre-data') {
      ap.data_blocre = t.value || null;
      if (t.value) { ap.texto_blocre = apTextoBlocre(roi); toast('BLOCRE em '+fmtBR(t.value)+'. Despacho de bloqueio gerado.'); }
      addLog(roi, 'Apuração: BLOCRE', fmtBR(t.value)+' | Competência '+(ap.competencia||'—'));
    }
    if (action==='ap-txt-blocre') { ap.texto_blocre = t.value; redesenhar = false; }
    if (action==='ap-txt-desb') { ap.texto_desbloqueio = t.value; redesenhar = false; }
    if (action==='ap-resultado') { ap.resultado = t.value; addLog(roi, 'Apuração: resultado', t.value||'(removido)'); }
    if (action==='ap-rcca') { ap.rcca = t.value; addLog(roi, 'Apuração: RCCA criada', t.value); redesenhar = false; }
    if (action==='ap-obs') { ap.obs = t.value; redesenhar = false; }
    saveSingle(roi);
    if (redesenhar) renderDetail(id);
  }
  if (action==='dilig-num') {""")

# ─────────────────────────────────────────────────────────────────────────────
# 3) Notificação: prazo de 10 d.u. explicado (5 d.u. para efetividade + 5 d.u. de prazo processual)
# ─────────────────────────────────────────────────────────────────────────────
troca("""    'Comunicamos que o prazo para análise e adoção de providências, com a consequente conclusão da ROI, é de 5 (cinco) dias úteis, contados a partir da data do envio deste e-mail.',""",
"""    'Comunicamos que o prazo para análise e adoção de providências, com a consequente conclusão da ROI, é de 10 (dez) dias úteis, contados a partir da data do envio deste e-mail'+(roi.aro && roi.aro.data_limite ? ', ou seja, até '+fmtBR(roi.aro.data_limite) : '')+'. O prazo oficial é de 5 (cinco) dias úteis; para que a notificação se torne efetiva, concede-se prazo adicional de 5 (cinco) dias úteis (5 dias úteis para efetividade da notificação + 5 dias úteis do prazo processual propriamente dito).',""")

open(caminho, 'w', encoding='utf-8').write(s)
print('etapa 3 aplicada em', caminho)
