import React from 'react';
import { acionar, irPara } from './ponte.js';
import { corFiltro, exigeAcao, filaPorEtapa, indicadores, prazoDaROI, servidor, SITUACAO, texto } from './regras.js';
import { Selo } from './Selo.jsx';
import RevisaoEtapas from './RevisaoEtapas.jsx';

function hojeExtenso() {
  const s = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function Painel({ abrirLista }) {
  const w = window, rois = w.state.rois || [];
  const cor = w.getColor, ordenar = w.sortByPriority;
  const k = indicadores(rois, cor);
  const criticas = exigeAcao(rois, cor, ordenar);
  const fila = filaPorEtapa(rois);

  // cada card na cor característica da sua situação (paleta única de regras.js)
  const kpis = [
    { rot: 'ROIs ativas', val: k.ativas, sub: k.total + ' no total', c: corFiltro('todas'), ir: () => abrirLista({}) },
    { rot: 'No prazo', val: k.noPrazo, sub: 'dentro do prazo', c: corFiltro('v'), ir: () => abrirLista({ situacao: 'v' }) },
    { rot: 'Atenção', val: k.atencao, sub: 'últimos 3 d.u. ou prazo suspenso', c: corFiltro('a'), ir: () => abrirLista({ situacao: 'a' }) },
    { rot: 'Abrir SEI', val: k.abrirSEI, sub: 'prazo da ARO vencido', c: corFiltro('r'), ir: () => abrirLista({ situacao: 'r' }) },
    { rot: 'SEI aberto', val: k.seiAberto, sub: 'aguardando instauração', c: corFiltro('x'), ir: () => abrirLista({ situacao: 'x' }) },
    { rot: 'SEI expirado', val: k.seiExpirado, sub: 'SEST-RD atrasado no SEI', c: corFiltro('xv'), ir: () => abrirLista({ situacao: 'xv' }) },
    { rot: 'SEI instaurado', val: k.seiInstaurado, sub: k.seiEncaminhado + ' encaminhado(s) à SRD/COBEN', c: corFiltro('xi'), ir: () => abrirLista({ situacao: 'xi' }) },
    { rot: 'Não ratifica a concessão', val: k.nrcPendentes, sub: 'pendentes · ' + k.nrcTotal + ' no total', c: { bg: '#FFEFE0', fg: '#A34400', forte: '#C2410C' }, ir: () => w.anAtalhoNRC && w.anAtalhoNRC() },
    { rot: 'Concluídas', val: k.concluidas, sub: 'no arquivo', c: corFiltro('c'), ir: () => irPara('arquivo') }
  ];

  return (
    <>
      <div className="gv-topo">
        <div>
          <div className="gv-trilha">Início › Painel</div>
          <h1>Painel de acompanhamento</h1>
          <p>{hojeExtenso()}</p>
        </div>
        <div className="gv-acoes">
          <button type="button" className="gv-btn" onClick={() => acionar('btn-importar-pat')}>Importar do PAT</button>
          <button type="button" className="gv-btn gv-btn-pri" onClick={() => acionar('btn-nova-roi')}>+ Nova ROI</button>
        </div>
      </div>

      <div className="gv-kpis">
        {kpis.map((c) => (
          <button type="button" key={c.rot} className="gv-kpi" onClick={c.ir}
            style={{ borderTopColor: c.c.forte, background: 'linear-gradient(180deg, ' + c.c.bg + ' 0%, #FFFFFF 78%)' }}>
            <span className="gv-kpi-rot" style={{ color: c.c.fg }}><i className="gv-kpi-bola" style={{ background: c.c.forte }} aria-hidden="true" />{c.rot}</span>
            <span className="gv-kpi-val">{c.val}</span>
            <span className="gv-kpi-sub">{c.sub}</span>
          </button>
        ))}
      </div>

      <RevisaoEtapas rois={rois} />

      <div className="gv-linha2">
        <section className="gv-cartao" style={{ flex: '2 1 560px' }} aria-labelledby="t-acao">
          <div className="gv-cartao-cab">
            <h2 id="t-acao">Exige ação hoje</h2>
            <button type="button" className="gv-btn gv-btn-txt" onClick={() => abrirLista({})}>Ver todas as ROIs →</button>
          </div>
          <div className="gv-rolagem">
            {criticas.length === 0 ? <p className="gv-vazio">Nenhuma ROI vencida ou vencendo. 👍</p> : (
              <table className="gv-tab" style={{ minWidth: 640 }}>
                <thead><tr><th>ROI / ARO</th><th>Servidor</th><th>Etapa</th><th>Prazo</th><th>Situação</th></tr></thead>
                <tbody>
                  {criticas.map((r) => {
                    const c = cor(r), p = prazoDaROI(r, c);
                    return (
                      <tr key={r.id} onClick={() => irPara('detail', r.id)}>
                        <td><button type="button" className="gv-roi" onClick={(e) => { e.stopPropagation(); irPara('detail', r.id); }}>{r.numero_roi || r.id}</button>
                          <div className="gv-sub">ARO {r.numero_aro || '—'}</div></td>
                        <td>{servidor(r)}</td>
                        <td>{texto(r.aro && r.aro.etapa)}</td>
                        <td style={{ fontWeight: 700, color: (SITUACAO[c] || SITUACAO.v).fg === '#FFFFFF' ? SITUACAO[c].bg : (SITUACAO[c] || SITUACAO.v).fg }}>{p.texto}</td>
                        <td><Selo cor={c} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="gv-cartao" style={{ flex: '1 1 300px' }} aria-labelledby="t-fila">
          <div className="gv-cartao-cab"><h2 id="t-fila">Fila por etapa</h2></div>
          <div className="gv-fila">
            {fila.length === 0 && <p className="gv-vazio">Sem ROIs ativas.</p>}
            {fila.map((e) => (
              <button type="button" key={e.etapa} className="gv-fila-item" onClick={() => abrirLista({ etapa: e.etapa })}>
                <div><span>{e.nome}</span><b style={{ color: '#071D41' }}>{e.qtd}</b></div>
                <div className="gv-barra"><i style={{ width: e.pct + '%' }} /></div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
