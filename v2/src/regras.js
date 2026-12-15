// Regras das telas React. Funções puras: a cor de cada ROI vem do getColor do app atual
// (passado como parâmetro), para o semáforo ser exatamente o mesmo nas duas versões.

// PALETA ÚNICA DE PRAZO (padrão gov.br). Tudo no /v2 sai daqui: selos, botões de filtro, cards do Painel,
// barras laterais e o "Agora no SEST-RD" do menu. As telas antigas usam as mesmas cores em
// public/legado/legado-govbr.css (classes .gv-sl-*) — se mudar aqui, mude lá.
//   fg/bg = selo (texto/fundo) · forte/forteTx = botão selecionado, borda de card, barra, bolinha
export const SITUACAO = {
  v: { rotulo: 'No prazo', bg: '#E3F5E1', fg: '#0F5E17', forte: '#168821', forteTx: '#FFFFFF' },
  a: { rotulo: 'Atenção', bg: '#FFF5C2', fg: '#7A5200', forte: '#FFCD07', forteTx: '#071D41' },
  r: { rotulo: 'Abrir SEI', bg: '#FDE0DB', fg: '#B21A1A', forte: '#E52207', forteTx: '#FFFFFF' },
  x: { rotulo: 'SEI aberto', bg: '#EFE6F8', fg: '#5B2D8E', forte: '#5B2D8E', forteTx: '#FFFFFF' },
  xv: { rotulo: 'SEI expirado', bg: '#B21A1A', fg: '#FFFFFF', forte: '#B21A1A', forteTx: '#FFFFFF' },
  xi: { rotulo: 'SEI instaurado', bg: '#D7EFD9', fg: '#0B4A12', forte: '#0B5C1A', forteTx: '#FFFFFF' },
  xe: { rotulo: 'SEI encaminhado', bg: '#DBE8FB', fg: '#0C326F', forte: '#1351B4', forteTx: '#FFFFFF' },
  c: { rotulo: 'Concluída', bg: '#EDEDED', fg: '#555555', forte: '#636363', forteTx: '#FFFFFF' }
};
Object.keys(SITUACAO).forEach((k) => { SITUACAO[k].barra = SITUACAO[k].forte; });
// cores dos botões de filtro que não são uma situação
export const FILTRO_COR = {
  todas: { bg: '#EDF5FF', fg: '#1351B4', forte: '#1351B4', forteTx: '#FFFFFF' },
  sei: { bg: '#EFE6F8', fg: '#5B2D8E', forte: '#5B2D8E', forteTx: '#FFFFFF' }
};
// cor de um botão de filtro / card (situação ou extra); texto legível sobre o fundo claro
export function corFiltro(k) {
  const s = SITUACAO[k] || FILTRO_COR[k] || FILTRO_COR.todas;
  return { bg: k === 'xv' ? '#FDE0DB' : s.bg, fg: k === 'xv' ? '#B21A1A' : s.fg, forte: s.forte, forteTx: s.forteTx };
}

// Etapas da ARO na v2 (dez/2026) — mesma lista e grafia do código legado (ETAPAS_V2 em legado-fonte/sestrd.html)
export const ETAPAS = ['Aguardando notificação do SEST-RD', 'Servidor(a) notificado(a)', 'Servidor(a) renotificado(a)',
  'Processo em Exigencia', 'Suporte Tecnico Pendente', 'Outras Diligências',
  'Renotificar servidor(a) – exigência cumprida', 'Renotificar servidor(a) – concluir a análise do processo',
  'Renotificar servidor(a) – suporte técnico concluído', 'Renotificar servidor(a) – diligência concluída', 'Analise de Baixa'];
// excluídas na v2: as ROIs que ainda estão nelas vão para a revisão manual (Painel)
export const ETAPAS_ANTIGAS = ['Aguardando resposta', 'Processo em Fase de RO', 'Apuracao de Irregularidade', 'Processo SEI Aberto',
  'Baixa negada — Renotificar'];
// prazo suspenso (demanda do próprio INSS): a situação fica em Atenção
export const ETAPAS_SUSPENDEM = ['Processo em Exigencia', 'Suporte Tecnico Pendente', 'Outras Diligências'];

const ACENTOS = {
  'Processo em Exigencia': 'Processo em exigência', 'Analise de Baixa': 'Análise de baixa',
  'Suporte Tecnico Pendente': 'Suporte técnico pendente',
  'Aguardando resposta': 'Aguardando resposta (etapa antiga)', 'Processo em Fase de RO': 'Processo em fase de RO (etapa antiga)',
  'Apuracao de Irregularidade': 'Apuração de irregularidade (etapa antiga)', 'Processo SEI Aberto': 'Processo SEI aberto (etapa antiga)',
  'Baixa negada — Renotificar': 'Baixa negada — renotificar (etapa antiga)',
  'Ratifica a concessao com indicativo de revisao': 'Ratifica a concessão com indicativo de revisão',
  'Ratifica o indeferimento': 'Ratifica o indeferimento com indicativo de revisão',
  'Nao ratifica a concessao': 'Não ratifica a concessão', 'Nao ratifica o indeferimento': 'Não ratifica o indeferimento'
};
export function texto(v) { return v ? (ACENTOS[v] || v) : '—'; }

export function ativa(r) { return r && r.status !== 'Concluido'; }

export function dataBR(iso) {
  if (!iso) return '—';
  const p = String(iso).slice(0, 10).split('-');
  return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso);
}

// Feriados nacionais + Sexta-feira Santa: mesmo calendário do código legado (ehDiaUtil)
const FERIADOS_FIXOS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];
function pascoa(a) {
  const b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, g = Math.floor((c + 8) / 25),
    h = Math.floor((c - g + 1) / 3), i = (19 * b + c - e - h + 15) % 30, k = Math.floor(d / 4), l = d % 4,
    m = (32 + 2 * f + 2 * k - i - l) % 7, n = Math.floor((b + 11 * i + 22 * m) / 451);
  return new Date(a, Math.floor((i + m - 7 * n + 114) / 31) - 1, ((i + m - 7 * n + 114) % 31) + 1);
}
export function ehDiaUtil(d) {
  const w = d.getDay();
  if (w === 0 || w === 6) return false;
  if (FERIADOS_FIXOS.indexOf(String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')) !== -1) return false;
  const p = pascoa(d.getFullYear()); p.setDate(p.getDate() - 2);
  return !(d.getMonth() === p.getMonth() && d.getDate() === p.getDate());
}
function meiaNoite(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function dataLocal(iso) { const p = String(iso).slice(0, 10).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }

// dias úteis (seg–sex, sem feriados nacionais) de hoje até o limite; negativo quando já venceu.
export function diasUteis(limiteISO, hoje = new Date()) {
  if (!limiteISO) return null;
  const h = meiaNoite(hoje), l = dataLocal(limiteISO);
  if (isNaN(l)) return null;
  const sinal = l >= h ? 1 : -1;
  let n = 0;
  const d = new Date(sinal > 0 ? h : l), fim = sinal > 0 ? l : h;
  while (d < fim) { d.setDate(d.getDate() + 1); if (ehDiaUtil(d)) n++; }
  return sinal * n;
}

export function textoPrazo(du) {
  if (du === null || du === undefined) return 'Sem prazo';
  if (du < 0) return 'Venceu há ' + (-du) + ' d.u.';
  if (du === 0) return 'Vence hoje';
  if (du === 1) return 'Vence amanhã';
  return du + ' d.u. restantes';
}

export function maisDU(iso, n) {
  const d = dataLocal(iso); let k = 0;
  while (k < n) { d.setDate(d.getDate() + 1); if (ehDiaUtil(d)) k++; }
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
// prazo que importa para a situação: o de instaurar o SEI (aberto), o do SEI, ou o da ARO
export function prazoDaROI(r, cor, hoje) {
  if (cor === 'xe') return { limite: (r.aro && r.aro.data_limite_baixa) || null, du: diasUteis(r.aro && r.aro.data_limite_baixa, hoje), texto: 'Análise de baixa: ' + textoPrazo(diasUteis(r.aro && r.aro.data_limite_baixa, hoje)) };
  if ((cor === 'x' || cor === 'xv') && r.sei && !r.sei.data_abertura && r.sei.data_registro) {
    const li = maisDU(r.sei.data_registro, 3), du = diasUteis(li, hoje);
    return { limite: li, du, texto: 'Instaurar SEI: ' + textoPrazo(du) };
  }
  if (r.aro && ETAPAS_SUSPENDEM.indexOf(r.aro.etapa) !== -1) return { limite: null, du: null, texto: 'Prazo suspenso' };
  const sei = (cor === 'x' || cor === 'xv' || cor === 'xi') && r.sei && r.sei.data_limite;
  const lim = sei ? r.sei.data_limite : (r.aro && r.aro.data_limite);
  const du = diasUteis(lim, hoje);
  return { limite: lim || null, du, texto: (sei ? 'SEI: ' : '') + textoPrazo(du) };
}

export function servidor(r) { return (r.aro && r.aro.nome_servidor) || '—'; }

export function indicadores(rois, cor) {
  const at = rois.filter(ativa), cont = { v: 0, a: 0, r: 0, x: 0, xv: 0, xi: 0, xe: 0 };
  at.forEach((r) => { const c = cor(r); if (cont[c] !== undefined) cont[c]++; });
  const nrc = rois.filter((r) => r.parecer === 'Nao ratifica a concessao');
  return {
    total: rois.length, ativas: at.length, concluidas: rois.length - at.length,
    noPrazo: cont.v, atencao: cont.a, abrirSEI: cont.r, seiAberto: cont.x, seiExpirado: cont.xv, seiInstaurado: cont.xi, seiEncaminhado: cont.xe,
    comSEI: cont.x + cont.xv + cont.xi + cont.xe,
    nrcPendentes: nrc.filter(ativa).length, nrcTotal: nrc.length
  };
}

// "Exige ação hoje": abrir SEI, SEI expirado, SEI aberto (instaurar) e atenção, na ordem de prioridade do app atual
export function exigeAcao(rois, cor, ordenar, limite = 8) {
  return ordenar(rois.filter(ativa)).filter((r) => ['r', 'xv', 'x', 'a'].indexOf(cor(r)) !== -1).slice(0, limite);
}

export function filaPorEtapa(rois) {
  const m = {};
  rois.filter(ativa).forEach((r) => { const e = (r.aro && r.aro.etapa) || 'Sem etapa'; m[e] = (m[e] || 0) + 1; });
  const ordem = ETAPAS.concat(Object.keys(m).filter((e) => ETAPAS.indexOf(e) === -1));
  const lista = ordem.filter((e) => m[e]).map((e) => ({ etapa: e, nome: texto(e), qtd: m[e] }));
  const max = Math.max(1, ...lista.map((l) => l.qtd));
  return lista.map((l) => ({ ...l, pct: Math.round((l.qtd / max) * 100) }));
}

function normal(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

export function busca(r, termo) {
  if (!termo) return true;
  const t = normal(termo);
  const campos = [r.numero_roi, r.numero_aro, r.nb, r.protocolo_tarefa, r.protocolo_supervisao, r.notificador,
    r.aro && r.aro.nome_servidor, r.aro && r.aro.matricula, r.aro && r.aro.nome_interessado, r.sei && r.sei.numero];
  return campos.some((c) => normal(c).indexOf(t) !== -1);
}

// filtros da Lista: { situacao: 'todas'|'v'|'a'|'r'|'x'|'xv'|'sei', etapa, parecer, servidor, termo }
export function filtrar(rois, cor, ordenar, f) {
  const base = rois.filter(ativa).filter((r) => {
    if (f.etapa && (!r.aro || r.aro.etapa !== f.etapa)) return false;
    if (f.parecer && r.parecer !== f.parecer) return false;
    if (f.servidor && servidor(r) !== f.servidor) return false;
    return busca(r, f.termo);
  });
  const contagem = { todas: base.length, v: 0, a: 0, r: 0, x: 0, xv: 0, xi: 0, xe: 0, sei: 0 };
  base.forEach((r) => { const c = cor(r); if (contagem[c] !== undefined) contagem[c]++; if (r.sei && r.sei.numero) contagem.sei++; });
  const s = f.situacao || 'todas';
  const linhas = base.filter((r) => s === 'todas' || (s === 'sei' ? !!(r.sei && r.sei.numero) : cor(r) === s));
  return { linhas: ordenar(linhas), contagem };
}

export function distintos(rois, fn) {
  const m = {};
  rois.filter(ativa).forEach((r) => { const v = fn(r); if (v && v !== '—') m[v] = (m[v] || 0) + 1; });
  return Object.keys(m).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function iniciais(nome) {
  return String(nome || '').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '--';
}

// ROIs pendentes que ainda estão numa etapa excluída na v2 (revisão manual)
export function emEtapaAntiga(rois) {
  return rois.filter(ativa).filter((r) => r.aro && ETAPAS_ANTIGAS.indexOf(r.aro.etapa) !== -1);
}
