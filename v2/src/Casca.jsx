import React, { useEffect, useRef, useState } from 'react';
import { acionar, irPara, sair } from './ponte.js';
import { ativa, iniciais, indicadores, SITUACAO } from './regras.js';

// Ícones (traço 2px, 24x24) — mesmo estilo do protótipo gov.br
const I = {
  painel: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  lista: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  ro: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5',
  sei: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6',
  idme: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  mapa: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11.5v1',
  analises: 'M3 3v18h18M7 15l4-4 3 3 5-6',
  doc: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5',
  arquivo: 'M3 4h18v5H3zM5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4',
  log: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5',
  usuarios: 'M9 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM2 21a7 7 0 0 1 14 0M17 11h6M20 8v6',
  senha: 'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z',
  sair: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  menu: 'M3 6h18M3 12h18M3 18h18',
  x: 'M18 6 6 18M6 6l12 12',
  mais: 'M12 5v14M5 12h14',
  importar: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5'
};
export function Icone({ d, tam = 18 }) {
  return (
    <svg aria-hidden="true" width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

// Menu de vidro no padrão do VaptUp (AppLojista "Glassy Sidebar"), adaptado ao gov.br:
//   PC: trilho de ícones fixo; o botão ☰ do topo do trilho expande o menu POR CIMA do conteúdo, sem
//       empurrar a página (v2, dez/2026: só abre quando pedido — antes abria ao passar o mouse).
//       Recolhe ao escolher um item, clicar fora, apertar Esc ou no botão de recolher.
//       Item ativo "escorre" para a faixa azul da direita.
//   Celular: ☰ abre a gaveta completa.
// ⚠️ Como no VaptUp: o menu é desenhado por FUNÇÕES DE RENDER (renderTrilho/renderAberto), não por
// componentes declarados aqui dentro — um componente recriado a cada render seria remontado e a
// rolagem do menu voltaria ao topo.
export default function Casca({ tela, abrirLista, filtroLista, children }) {
  const [aberto, setAberto] = useState(false);   // gaveta do celular
  const [hover, setHover] = useState(false);     // trilho expandido no PC (só por clique)
  const trilhoRef = useRef(null);
  useEffect(() => {
    if (!hover) return undefined;
    const fora = (e) => { if (trilhoRef.current && !trilhoRef.current.contains(e.target)) setHover(false); };
    const esc = (e) => { if (e.key === 'Escape') setHover(false); };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc); };
  }, [hover]);
  const [termo, setTermo] = useState('');
  const buscaRef = useRef(null);
  const st = window.state, u = st.user;
  const rois = st.rois || [];
  const nAtivas = rois.filter(ativa).length;
  const k = typeof window.getColor === 'function' ? indicadores(rois, window.getColor) : null;
  const viewLegada = tela === 'legado' ? st.view : null;

  const GRUPOS = [
    { titulo: 'Acompanhamento', itens: [
      { k: 'dashboard', rot: 'Painel', curto: 'Painel', ic: 'painel', ir: () => irPara('dashboard') },
      { k: 'rois', rot: 'ROIs / AROs', curto: 'ROIs', ic: 'lista', ir: () => abrirLista({}), cont: nAtivas },
      { k: 'ro', rot: 'Revisão de Ofício', curto: 'Revisão', ic: 'ro', ir: () => irPara('ro') },
      { k: 'sei', rot: 'Processos SEI', curto: 'SEI', ic: 'sei', ir: () => abrirLista({ situacao: 'sei' }) }
    ] },
    { titulo: 'Indicador', itens: [
      { k: 'idme', rot: 'IdME ARO', curto: 'IdME', ic: 'idme', ir: () => irPara('idme') },
      { k: 'mapa', rot: 'Mapa estratégico', curto: 'Mapa', ic: 'mapa', ir: () => irPara('mapa') }
    ] },
    { titulo: 'Análise', itens: [
      { k: 'documentos', rot: 'Formulário ARO', curto: 'Formulário', ic: 'doc', ir: () => irPara('documentos') },
      { k: 'analises', rot: 'Relatórios e análises', curto: 'Relatórios', ic: 'analises', ir: () => irPara('analises') },
      { k: 'arquivo', rot: 'Arquivo (concluídas)', curto: 'Arquivo', ic: 'arquivo', ir: () => irPara('arquivo') },
      { k: 'log', rot: 'Histórico (log)', curto: 'Histórico', ic: 'log', ir: () => irPara('log') },
      u.perfil === 'chefia' ? { k: 'usuarios', rot: 'Usuários', curto: 'Usuários', ic: 'usuarios', ir: () => irPara('usuarios') } : null
    ].filter(Boolean) }
  ];

  function atual(chave) {
    if (chave === 'dashboard') return tela === 'painel';
    if (chave === 'documentos') return tela === 'documentos';
    if (chave === 'sei') return tela === 'lista' && filtroLista.situacao === 'sei';
    if (chave === 'rois') return (tela === 'lista' && filtroLista.situacao !== 'sei') || viewLegada === 'detail' || viewLegada === 'notificacao' || viewLegada === 'despacho';
    return viewLegada === chave;
  }
  const itemAtivo = GRUPOS.flatMap((g) => g.itens).find((i) => atual(i.k));
  const rotuloAtivo = itemAtivo ? itemAtivo.curto : '';

  // escolher um item recolhe o menu (gaveta do celular e menu expandido do PC)
  function ir(fn) { setAberto(false); setHover(false); fn(); }
  function focarBusca() {
    setAberto(false); setHover(false);
    setTimeout(() => { if (buscaRef.current) { buscaRef.current.focus(); buscaRef.current.select(); } }, 50);
  }
  const agora = k ? [
    { cor: SITUACAO.r.forte, rot: 'Abrir SEI', n: k.abrirSEI, f: { situacao: 'r' } },
    { cor: SITUACAO.xv.forte, rot: 'SEI expirado', n: k.seiExpirado, f: { situacao: 'xv' } },
    { cor: SITUACAO.a.forte, rot: 'Atenção', n: k.atencao, f: { situacao: 'a' } }
  ] : [];
  const atalhos = [
    { rot: 'Nova ROI', ic: 'mais', acao: () => { setHover(false); ir(() => acionar('btn-nova-roi')); }, destaque: true },
    { rot: 'Importar do PAT', ic: 'importar', acao: () => { setHover(false); ir(() => acionar('btn-importar-pat')); } },
    { rot: 'Buscar ROI, ARO, NB ou servidor', ic: 'buscar', acao: focarBusca }
  ];
  const papel = u.perfil === 'chefia' ? 'Chefia' : 'Notificador';

  // ---- TRILHO (PC, mouse fora): só ícones; o ativo é a bolinha azul ----
  function renderTrilho() {
    return (
      <aside className="gv-vidro gv-trilho-painel">
        <nav className="gv-trilho-lista gv-rolagem-menu" aria-label="Menu principal">
          <button type="button" className="gv-bolinha gv-trilho-abrir" title="Abrir menu" aria-label="Abrir menu" aria-expanded={false}
            onClick={() => setHover(true)}>
            <Icone d={I.menu} />
          </button>
          <span className="gv-trilho-sep" aria-hidden="true" />
          {GRUPOS.map((g, gi) => (
            <React.Fragment key={g.titulo}>
              {gi > 0 && <span className="gv-trilho-sep" aria-hidden="true" />}
              {g.itens.map((i) => (
                <button key={i.k} type="button" title={i.rot} aria-label={i.rot} aria-current={atual(i.k) ? 'page' : undefined}
                  className={'gv-bolinha' + (atual(i.k) ? ' gv-bolinha-ativa' : '')} onClick={() => ir(i.ir)}>
                  <Icone d={I[i.ic]} />
                </button>
              ))}
            </React.Fragment>
          ))}
          {agora.length > 0 && (
            <div className="gv-trilho-agora" title={agora.map((a) => a.rot + ': ' + a.n).join(' · ')}>
              {agora.map((a) => <span key={a.rot} style={{ background: a.cor, opacity: a.n ? 1 : 0.25 }} />)}
            </div>
          )}
        </nav>
        <span className="gv-av gv-av-trilho" title={u.nome + ' · ' + papel}>{iniciais(u.nome)}</span>
      </aside>
    );
  }

  // ---- ABERTO (PC no hover / gaveta do celular) ----
  function renderAberto(mobile) {
    return (
      <aside className={'gv-vidro gv-aberto' + (mobile ? ' gv-aberto-movel' : '')}>
        <div className="gv-aberto-rola gv-rolagem-menu">
          <div className="gv-aberto-col">
            {!mobile && (
              <div className="gv-aberto-recolher">
                <button type="button" className="gv-vidro-campo gv-fechar" aria-label="Recolher o menu" title="Recolher o menu (Esc)" onClick={() => setHover(false)}><Icone d={I.x} /></button>
              </div>
            )}
            {mobile && (
              <div className="gv-aberto-topo">
                <span className="gv-logo" aria-hidden="true">SR</span>
                <div><b>SESTRD</b><small>Gestão de ROI/ARO</small></div>
                <button type="button" className="gv-vidro-campo gv-fechar" aria-label="Fechar o menu" onClick={() => setAberto(false)}><Icone d={I.x} /></button>
              </div>
            )}
            <nav className="gv-aberto-nav" aria-label="Menu principal">
              {GRUPOS.map((g) => (
                <React.Fragment key={g.titulo}>
                  <span className="gv-grupo">{g.titulo}</span>
                  {g.itens.map((i) => {
                    const at = atual(i.k);
                    return (
                      <button key={i.k} type="button" aria-current={at ? 'page' : undefined}
                        className={'gv-mi' + (at ? ' gv-mi-ativo' : '')} onClick={() => ir(i.ir)}>
                        <Icone d={I[i.ic]} /><span className="gv-mi-rot">{i.rot}</span>
                        {i.cont !== undefined && <span className="gv-mi-cont">{i.cont}</span>}
                      </button>
                    );
                  })}
                </React.Fragment>
              ))}
            </nav>
            {agora.length > 0 && (
              <div className="gv-agora">
                <span className="gv-grupo">Agora no SEST-RD</span>
                {agora.map((a) => (
                  <button key={a.rot} type="button" className="gv-agora-linha" onClick={() => ir(() => abrirLista(a.f))}>
                    <i style={{ background: a.cor }} aria-hidden="true" /><span>{a.rot}</span><b className="gv-vidro-campo">{a.n}</b>
                  </button>
                ))}
              </div>
            )}
            <div style={{ flex: 1 }} />
            <div className="gv-rodape-perfil">
              <span className="gv-av">{iniciais(u.nome)}</span>
              <span className="gv-perfil-txt"><b>{u.nome}</b><small>{papel}</small></span>
              <button type="button" className="gv-perfil-acao" title="Alterar minha senha" aria-label="Alterar minha senha" onClick={() => ir(() => window.abrirTrocarSenha())}><Icone d={I.senha} tam={16} /></button>
              <button type="button" className="gv-perfil-acao" title="Sair" aria-label="Sair" onClick={() => ir(sair)}><Icone d={I.sair} tam={16} /></button>
            </div>
          </div>
          {/* Faixa da direita: gruda enquanto a lista rola — a aba ativa encosta nela */}
          <div className="gv-faixa">
            <div className="gv-faixa-atalhos">
              {atalhos.map((a) => (
                <button key={a.rot} type="button" title={a.rot} aria-label={a.rot} onClick={a.acao}
                  className={a.destaque ? 'gv-faixa-mais' : 'gv-faixa-ficha'}><Icone d={I[a.ic]} tam={16} /></button>
              ))}
            </div>
            <span className="gv-rotulo-vertical" aria-hidden="true">{rotuloAtivo}</span>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <div className="gv-casca">
      <header className="gv-cab">
        <div className="gv-cab-in">
          <button type="button" className="gv-icone gv-menu-btn" aria-label="Abrir menu" aria-expanded={aberto} onClick={() => setAberto(true)}>
            <Icone d={I.menu} tam={22} />
          </button>
          <button type="button" className="gv-cab-marca" onClick={() => irPara('dashboard')}>
            <span className="gv-logo" aria-hidden="true">SR</span>
            <span><small>INSS · GEXSLS · Supervisão Técnica</small><strong>SESTRD — Gestão de ROI/ARO</strong></span>
          </button>
          <form className="gv-busca" role="search" onSubmit={(e) => { e.preventDefault(); abrirLista({ termo: termo.trim() }); }}>
            <label>
              <span className="gv-oculto">Buscar ROI, ARO, NB, servidor ou matrícula</span>
              <input ref={buscaRef} type="search" value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Buscar ROI, ARO, NB, servidor ou matrícula…" />
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1351B4" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            </label>
          </form>
          <div className="gv-usuario">
            <span className="gv-av" aria-hidden="true">{iniciais(u.nome)}</span>
            <div><b>{u.nome}</b><span>{papel}</span></div>
          </div>
        </div>
      </header>
      <div className="gv-corpo">
        {/* Trilho fixo (72px reservados); o ☰ do trilho expande em overlay (só quando pedido).
            Teclado: os ícones do trilho têm nome acessível; Esc recolhe. */}
        <div className="gv-trilho-reserva">
          <div ref={trilhoRef} className={'gv-trilho' + (hover ? ' gv-trilho-aberto' : '')}>
            {hover ? renderAberto(false) : renderTrilho()}
          </div>
        </div>
        {aberto && (
          <div className="gv-gaveta" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="gv-gaveta-fundo" onClick={() => setAberto(false)} />
            <div className="gv-gaveta-corpo">{renderAberto(true)}</div>
          </div>
        )}
        <main className="gv-main" id="conteudo">{children}</main>
      </div>
    </div>
  );
}
