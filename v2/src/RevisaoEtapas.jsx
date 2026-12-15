import React, { useState } from 'react';
import { irPara } from './ponte.js';
import { dataBR, emEtapaAntiga, ETAPAS, servidor, texto } from './regras.js';

// Revisão manual das ROIs que ficaram em etapas excluídas na v2 (dez/2026).
// Reclassificar só troca o nome da etapa; as datas já gravadas não mudam.
export default function RevisaoEtapas({ rois }) {
  const w = window;
  const lista = emEtapaAntiga(rois);
  const [escolha, setEscolha] = useState({});
  const [aberto, setAberto] = useState(false);
  if (!lista.length) return null;

  const sugestao = (r) => (typeof w.sugestaoEtapa === 'function' ? w.sugestaoEtapa(r) : '');
  const valor = (r) => (escolha[r.id] !== undefined ? escolha[r.id] : sugestao(r));
  const porEtapa = {};
  lista.forEach((r) => { porEtapa[r.aro.etapa] = (porEtapa[r.aro.etapa] || 0) + 1; });
  const comSugestao = lista.filter((r) => r.aro.etapa === 'Aguardando resposta');

  function aplicar(r) {
    const v = valor(r);
    if (!v) { w.toast && w.toast('Escolha a nova etapa da ROI ' + (r.numero_roi || r.id) + '.'); return; }
    if (w.reclassificarEtapa(r.id, v)) w.toast && w.toast('ROI ' + (r.numero_roi || r.id) + ': ' + texto(v) + '.');
  }
  function aplicarAguardando() {
    if (!window.confirm('Reclassificar as ' + comSugestao.length + ' ROIs em "Aguardando resposta"?\n\n' +
      '• com data de notificação → Servidor(a) notificado(a)\n• sem data de notificação → Aguardando notificação do SEST-RD\n\nAs datas não mudam.')) return;
    let n = 0;
    comSugestao.forEach((r) => { if (w.reclassificarEtapa(r.id, sugestao(r))) n++; });
    w.toast && w.toast(n + ' ROIs reclassificadas.');
  }

  return (
    <section className="gv-cartao gv-revisao" aria-labelledby="t-revisao">
      <div className="gv-cartao-cab">
        <h2 id="t-revisao">Etapas antigas para revisar <span className="gv-revisao-n">{lista.length}</span></h2>
        <button type="button" className="gv-btn gv-btn-txt" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>{aberto ? 'Recolher' : 'Revisar agora →'}</button>
      </div>
      <p className="gv-revisao-txt">
        Estas ROIs estão em etapas que deixaram de existir na v2 ({Object.keys(porEtapa).map((e) => texto(e).replace(' (etapa antiga)', '') + ': ' + porEtapa[e]).join(' · ')}).
        Escolha a etapa atual de cada uma. Reclassificar não altera as datas já gravadas.
      </p>
      {aberto && (
        <>
          {comSugestao.length > 0 && (
            <div className="gv-revisao-lote">
              <button type="button" className="gv-btn" onClick={aplicarAguardando}>Aplicar a sugestão às {comSugestao.length} em “Aguardando resposta”</button>
            </div>
          )}
          <div className="gv-rolagem" style={{ maxHeight: 460 }}>
            <table className="gv-tab" style={{ minWidth: 820 }}>
              <thead><tr><th>ROI / ARO</th><th>Servidor</th><th>Etapa antiga</th><th>Notificação</th><th>Nova etapa</th><th /></tr></thead>
              <tbody>
                {lista.map((r) => (
                  <tr key={r.id}>
                    <td><button type="button" className="gv-roi" onClick={() => irPara('detail', r.id)}>{r.numero_roi || r.id}</button>
                      <div className="gv-sub">ARO {r.numero_aro || '—'}</div></td>
                    <td>{servidor(r)}</td>
                    <td>{texto(r.aro.etapa).replace(' (etapa antiga)', '')}</td>
                    <td>{dataBR(r.aro.data_notificacao)}</td>
                    <td>
                      <select aria-label={'Nova etapa da ROI ' + (r.numero_roi || r.id)} value={valor(r)}
                        onChange={(e) => setEscolha(Object.assign({}, escolha, { [r.id]: e.target.value }))}>
                        <option value="">Escolha…</option>
                        {ETAPAS.map((e) => <option key={e} value={e}>{texto(e)}</option>)}
                      </select>
                    </td>
                    <td><button type="button" className="gv-btn gv-btn-pri" onClick={() => aplicar(r)}>Aplicar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
