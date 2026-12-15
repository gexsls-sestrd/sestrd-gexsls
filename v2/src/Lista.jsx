import React, { useEffect, useState } from 'react';
import { acionar, irPara } from './ponte.js';
import { ETAPAS, corFiltro, dataBR, distintos, filtrar, prazoDaROI, servidor, SITUACAO, texto } from './regras.js';
import { Selo } from './Selo.jsx';

const PARECERES = ['Ratifica a concessao com indicativo de revisao', 'Ratifica o indeferimento', 'Nao ratifica a concessao', 'Nao ratifica o indeferimento'];
const CHIPS = [['todas', 'Todas'], ['v', 'No prazo'], ['a', 'Atenção'], ['r', 'Abrir SEI'], ['x', 'SEI aberto'], ['xv', 'SEI expirado'], ['xi', 'SEI instaurado'], ['xe', 'SEI encaminhado'], ['sei', 'Com processo SEI']];

function exportarExcel(linhas, cor) {
  const X = window.XLSX;
  if (!X) { window.toast && window.toast('Biblioteca de Excel não carregada.'); return; }
  const dados = linhas.map((r) => {
    const c = cor(r), p = prazoDaROI(r, c);
    return {
      'ROI': r.numero_roi || '', 'ARO': r.numero_aro || '', 'Servidor': servidor(r), 'Matrícula': (r.aro && r.aro.matricula) || '',
      'Parecer': texto(r.parecer), 'Tipo de revisão': r.tipo_revisao || '', 'Etapa': texto(r.aro && r.aro.etapa),
      'Limite ARO': dataBR(r.aro && r.aro.data_limite), 'Prazo': p.texto, 'SEI': (r.sei && r.sei.numero) || '',
      'Situação': (SITUACAO[c] || {}).rotulo || '', 'Notificador': r.notificador || ''
    };
  });
  const ws = X.utils.json_to_sheet(dados), wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, ws, 'ROIs');
  X.writeFile(wb, 'SESTRD_ROIs_' + new Date().toISOString().slice(0, 10) + '.xlsx');
}

export default function Lista({ filtroInicial }) {
  const w = window, rois = w.state.rois || [];
  const cor = w.getColor, ordenar = w.sortByPriority;
  const [f, setF] = useState(filtroInicial);
  const [menu, setMenu] = useState(null);
  useEffect(() => { setF(filtroInicial); }, [filtroInicial]);
  useEffect(() => {
    if (menu === null) return undefined;
    const fechar = () => setMenu(null);
    document.addEventListener('click', fechar);
    return () => document.removeEventListener('click', fechar);
  }, [menu]);

  const { linhas, contagem } = filtrar(rois, cor, ordenar, f);
  const servidores = distintos(rois, servidor);
  const set = (campo) => (e) => setF(Object.assign({}, f, { [campo]: e.target.value }));

  return (
    <>
      <div className="gv-topo">
        <div>
          <div className="gv-trilha"><button type="button" onClick={() => irPara('dashboard')}>Início</button> › ROIs / AROs</div>
          <h1>{f.situacao === 'sei' ? 'Processos SEI' : 'ROIs e AROs'}</h1>
          <p aria-live="polite">Mostrando {linhas.length} {linhas.length === 1 ? 'registro' : 'registros'} · ordenados por prioridade e prazo</p>
        </div>
        <div className="gv-acoes">
          <button type="button" className="gv-btn" onClick={() => exportarExcel(linhas, cor)}>Exportar Excel</button>
          <button type="button" className="gv-btn" onClick={() => acionar('btn-importar-csv')}>Importar em lote</button>
          <button type="button" className="gv-btn gv-btn-pri" onClick={() => acionar('btn-nova-roi')}>+ Nova ROI</button>
        </div>
      </div>

      <div className="gv-chips" role="group" aria-label="Filtrar por situação">
        {CHIPS.map(([k, nome]) => {
          const c = corFiltro(k);
          return (
            <button type="button" key={k} className="gv-chip" aria-pressed={(f.situacao || 'todas') === k}
              style={{ '--c-bg': c.bg, '--c-fg': c.fg, '--c-forte': c.forte, '--c-forte-tx': c.forteTx }}
              onClick={() => setF(Object.assign({}, f, { situacao: k }))}>
              {k !== 'todas' && <i aria-hidden="true" />}{nome}<span>{contagem[k]}</span>
            </button>
          );
        })}
      </div>

      <div className="gv-filtros">
        <label className="gv-campo">Buscar
          <input type="search" value={f.termo || ''} onChange={set('termo')} placeholder="ROI, ARO, NB, servidor…" />
        </label>
        <label className="gv-campo">Etapa
          <select value={f.etapa || ''} onChange={set('etapa')}>
            <option value="">Todas as etapas</option>
            {ETAPAS.map((e) => <option key={e} value={e}>{texto(e)}</option>)}
          </select>
        </label>
        <label className="gv-campo">Parecer
          <select value={f.parecer || ''} onChange={set('parecer')}>
            <option value="">Todos</option>
            {PARECERES.map((p) => <option key={p} value={p}>{texto(p)}</option>)}
          </select>
        </label>
        <label className="gv-campo">Servidor supervisionado
          <select value={f.servidor || ''} onChange={set('servidor')}>
            <option value="">Qualquer um</option>
            {servidores.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        {(f.termo || f.etapa || f.parecer || f.servidor || (f.situacao && f.situacao !== 'todas')) &&
          <button type="button" className="gv-btn gv-btn-txt" onClick={() => setF({ situacao: 'todas' })}>Limpar filtros</button>}
      </div>

      <section className="gv-cartao gv-rolagem">
        <table className="gv-tab" style={{ minWidth: 980 }}>
          <thead><tr>
            <th>ROI / ARO</th><th>Servidor</th><th>Parecer · Tipo</th><th>Etapa</th><th>Limite ARO</th><th>SEI</th><th>Situação</th>
            <th><span className="gv-oculto">Ações</span></th>
          </tr></thead>
          <tbody>
            {linhas.map((r) => {
              const c = cor(r), p = prazoDaROI(r, c), s = SITUACAO[c] || SITUACAO.v;
              return (
                <tr key={r.id} onClick={() => irPara('detail', r.id)}>
                  <td style={{ borderLeft: '4px solid ' + s.barra }}>
                    <button type="button" className="gv-roi" onClick={(e) => { e.stopPropagation(); irPara('detail', r.id); }}>{r.numero_roi || r.id}</button>
                    <div className="gv-sub">ARO {r.numero_aro || '—'}</div>
                  </td>
                  <td>{servidor(r)}{r.aro && r.aro.matricula && <div className="gv-sub">Mat. {r.aro.matricula}</div>}</td>
                  <td>{texto(r.parecer)}<div className="gv-sub">{r.tipo_revisao || ''}</div></td>
                  <td>{texto(r.aro && r.aro.etapa)}</td>
                  <td>{dataBR(r.aro && r.aro.data_limite)}<div className="gv-sub" style={{ fontWeight: 600, color: s.fg === '#FFFFFF' ? s.bg : s.fg }}>{p.texto}</div></td>
                  <td style={{ fontSize: 13 }}>{(r.sei && r.sei.numero) || '—'}</td>
                  <td><Selo cor={c} /></td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="gv-menu-acoes">
                      <button type="button" className="gv-icone" aria-label={'Ações da ROI ' + (r.numero_roi || r.id)} aria-haspopup="true" aria-expanded={menu === r.id}
                        onClick={(e) => { e.stopPropagation(); setMenu(menu === r.id ? null : r.id); }}>
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
                      </button>
                      {menu === r.id && (
                        <ul role="menu">
                          <li><button type="button" role="menuitem" onClick={() => irPara('detail', r.id)}>Abrir detalhe</button></li>
                          <li><button type="button" role="menuitem" onClick={() => irPara('notificacao', r.id)}>Gerar notificação</button></li>
                          <li><button type="button" role="menuitem" onClick={() => irPara('documentos', r.id)}>Análise e documentos</button></li>
                        </ul>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {linhas.length === 0 && <p className="gv-vazio">Nenhuma ROI com esses filtros.</p>}
      </section>
    </>
  );
}
