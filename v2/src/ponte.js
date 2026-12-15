// Ponte entre a casca React e o app atual (scripts em public/legado, carregados antes do React).
// O app atual continua dono dos dados (state, roState, IDME), do login e das regras;
// a ponte só observa as mudanças e redireciona a navegação.

const ouvintes = new Set();
let instalada = false;
let mudarTela = () => {};
let abrirDocs = () => {};

export function assinar(fn) { ouvintes.add(fn); return () => ouvintes.delete(fn); }
function avisar(motivo) { ouvintes.forEach((f) => { try { f(motivo); } catch (e) { console.error(e); } }); }

export const L = () => window; // globais do app atual

export function legadoPronto() {
  const w = window;
  return typeof w.showView === 'function' && typeof w.tentarLogin === 'function' && typeof w.getColor === 'function' && !!w.state;
}

function embrulhar(nome, depois) {
  const w = window, orig = w[nome];
  if (typeof orig !== 'function' || orig.__ponte) return;
  const novo = function () {
    const r = orig.apply(this, arguments);
    if (r && typeof r.then === 'function') r.then(() => depois(nome), () => depois(nome));
    else depois(nome);
    return r;
  };
  novo.__ponte = true;
  w[nome] = novo;
}

export function instalarPonte(aoMudarTela, aoAbrirDocumentos) {
  mudarTela = aoMudarTela;
  if (aoAbrirDocumentos) abrirDocs = aoAbrirDocumentos;
  if (instalada) return;
  instalada = true;
  const w = window;

  // Navegação: painel e lista são React; as demais telas seguem no app atual
  const showOrig = w.showView;
  w.showView = function (view, id) {
    if (view === 'documentos') {          // tela nova: análise SEST-RD + documentos (id vazio = formulário avulso)
      w.state.view = 'documentos';
      abrirDocs(id || null);
      avisar('tela');
      try { window.scrollTo(0, 0); } catch (e) { /* sem rolagem em teste */ }
      return;
    }
    if (view === 'dashboard' || view === 'rois') {
      w.state.view = view;
      mudarTela(view === 'dashboard' ? 'painel' : 'lista');
      avisar('tela');
      return;
    }
    mudarTela('legado');
    const r = showOrig.apply(this, arguments);
    avisar('tela');
    try { window.scrollTo(0, 0); } catch (e) { /* sem rolagem em teste */ }
    return r;
  };

  // Dados: qualquer gravação, carga ou sinal de realtime avisa a casca para redesenhar
  ['save', 'saveSingle', 'saveRO', 'saveROSingle', 'load', 'loadRO', 'idmeLoad', 'secRtAplicar',
    'renderDashboard', 'renderROIs', 'baixaOK', 'baixaNO', 'excluirROI', 'reativarROI'].forEach((n) => embrulhar(n, () => avisar('dados')));
  embrulhar('logout', () => avisar('sair'));
  embrulhar('renderDetail', botaoDocumentosNoDetalhe);
  padronizarPrazos();
}

// Telas antigas dentro do /v2: selo de prazo com bolinha desenhada (sem emoji, que muda de
// aparência em cada computador), rótulo acentuado e SEI expirado com cor própria (vermelho-escuro
// sólido). Só no /v2 — o index.html da raiz continua igual. Cores em public/legado/legado-govbr.css.
const ROTULO_PRAZO = { v: 'No prazo', a: 'Atenção', r: 'Abrir SEI', x: 'SEI aberto', xv: 'SEI expirado', xi: 'SEI instaurado', xe: 'SEI encaminhado', c: 'Concluída' };
export function padronizarPrazos() {
  const w = window;
  if (typeof w.badge === 'function' && !w.badge.__ponte) {
    const novo = function (color, label) {
      const c = ROTULO_PRAZO[color] ? color : 'c';
      return '<span class="badge gv-sl gv-sl-' + c + '"><i aria-hidden="true"></i>' + (label || ROTULO_PRAZO[c]) + '</span>';
    };
    novo.__ponte = true;
    w.badge = novo;
  }
  if (w.ROWC) { w.ROWC.xv = 'rxv'; w.ROWC.xi = 'rxi'; w.ROWC.xe = 'rxe'; }
}

// Detalhe da ROI (tela antiga): botão "Análise e documentos" ao lado de "Gerar Notificacao"
function botaoDocumentosNoDetalhe() {
  const w = window, id = w.state.selROI;
  if (!id || document.getElementById('gv-btn-docs')) return;
  const notif = Array.from(document.querySelectorAll('#main-content button')).find((b) => (b.getAttribute('onclick') || '').indexOf("showView('notificacao'") !== -1);
  if (!notif) return;
  const b = document.createElement('button');
  b.id = 'gv-btn-docs'; b.type = 'button'; b.className = 'btn btn-primary btn-sm';
  b.textContent = '📝 Análise e documentos';
  b.addEventListener('click', () => w.showView('documentos', id));
  notif.insertAdjacentElement('afterend', b);
}

export function telaLegadaTitulo() {
  const el = document.getElementById('topbar-title');
  return el ? el.textContent : '';
}

// Login pela casca nova: usa o tentarLogin do app atual (sem perfil → reconhecido pelo cadastro)
export async function entrar(usuario, senha) {
  const w = window;
  document.getElementById('inp-username').value = usuario;
  document.getElementById('inp-senha').value = senha;
  const erroEl = document.getElementById('login-erro');
  erroEl.style.display = 'none';
  await w.tentarLogin();
  if (document.getElementById('modal-primeiro')) return { primeiroAcesso: true };
  if (w.state.user) return { ok: true };
  const msg = erroEl.style.display !== 'none' ? erroEl.textContent : 'Não foi possível entrar. Tente de novo.';
  return { ok: false, erro: msg };
}

export function sair() { window.logout(); }

// Botões do app atual que abrem modais (os listeners já estão ligados a eles)
export function acionar(idBotao) {
  const b = document.getElementById(idBotao);
  if (b) b.click();
}

export function irPara(view, id) { window.showView(view, id); }
