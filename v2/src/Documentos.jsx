import React, { useEffect, useMemo, useRef, useState } from 'react';
import { irPara } from './ponte.js';
import { Selo } from './Selo.jsx';
import {
  CAMPOS, DOCUMENTOS, GRUPOS_DOC, RESULTADOS, anonimizar, dadosDocumento, docDoResultado, docPorId, mapaPessoais,
  montarPrompt, pedeMotivos, preencher, restaurar, sugeridos
} from './documentos.js';

// Análise SEST-RD (o Formulário ARO integrado) + documentos de notificação e SEI.
// roiId = null → formulário avulso (menu), só com os documentos da análise.
const TIPO = { modelo: 'Modelo pronto', ia: 'Prompt para IA', legado: 'Tela do sistema' };

function lerRascunho(chave) { try { const v = window.localStorage.getItem(chave); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function gravarRascunho(chave, v) { try { if (v) window.localStorage.setItem(chave, JSON.stringify(v)); else window.localStorage.removeItem(chave); } catch (e) { /* sem storage */ } }
function avisar(msg) { if (typeof window.toast === 'function') window.toast(msg); }
async function copiar(texto, area) {
  try { await navigator.clipboard.writeText(texto); return true; } catch (e) {
    if (area) { area.focus(); area.select(); try { return document.execCommand('copy'); } catch (e2) { return false; } }
    return false;
  }
}
function baixar(texto, nome) {
  const blob = new Blob([texto], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

function formDaROI(roi) {
  const a = (roi && roi.aro) || {}, an = (roi && roi.analise_sestrd) || {};
  return {
    interessado: a.nome_interessado || '', roi: (roi && roi.numero_roi) || '', aro: (roi && roi.numero_aro) || '',
    supertec: (roi && roi.protocolo_supervisao) || '', requerimento: (roi && roi.protocolo_tarefa) || '', nb: (roi && roi.nb) || '',
    supertec_texto: an.despacho_supertec || '', roi_texto: an.despacho_roi || '', resultado: an.resultado || '', motivos: an.motivos || ''
  };
}

export default function Documentos({ roiId }) {
  const w = window;
  const roi = roiId ? (w.state.rois || []).find((r) => String(r.id) === String(roiId)) : null;
  const ehChefia = w.state.user && w.state.user.perfil === 'chefia';
  const chaveRascunho = 'sestrd-analise-' + (roi ? roi.id : 'avulso');

  const [form, setForm] = useState(() => lerRascunho(chaveRascunho) || formDaROI(roi));
  const [rascunho, setRascunho] = useState(() => !!lerRascunho(chaveRascunho));
  const [erros, setErros] = useState({});
  const [modelos, setModelos] = useState({ map: {}, disponivel: null });
  const [docSel, setDocSel] = useState(null);
  const [texto, setTexto] = useState('');
  const [complemento, setComplemento] = useState('');
  const [anon, setAnon] = useState(true);
  const [resposta, setResposta] = useState('');
  const [editando, setEditando] = useState(null); // { id, texto }
  const areaRef = useRef(null), editorRef = useRef(null), modeloRef = useRef(null);
  const registrados = useRef({});

  // rascunho automático enquanto digita
  useEffect(() => {
    const t = setTimeout(() => {
      const base = formDaROI(roi);
      const mudou = Object.keys(form).some((k) => (form[k] || '') !== (base[k] || ''));
      gravarRascunho(chaveRascunho, mudou ? form : null); setRascunho(mudou);
    }, 400);
    return () => clearTimeout(t);
  }, [form]); // eslint-disable-line

  // modelos ajustados pela chefia (tabela sestrd_modelos)
  async function carregarModelos() {
    try {
      const r = await w._supa.from('sestrd_modelos').select('*');
      if (r.error) throw r.error;
      const map = {}; (r.data || []).forEach((x) => { map[x.id] = x.data || {}; });
      setModelos({ map, disponivel: true });
    } catch (e) { setModelos({ map: {}, disponivel: false }); }
  }
  useEffect(() => { carregarModelos(); }, []); // eslint-disable-line

  // aberto pelo botão "Texto da renotificação" do detalhe: já abre o documento da etapa (depois de ler os modelos)
  useEffect(() => {
    if (modelos.disponivel === null || !w.__gvDocInicial) return;
    const d = roi ? docPorId(w.__gvDocInicial) : null;
    w.__gvDocInicial = null;
    if (d) gerar(d);
  }, [modelos.disponivel]); // eslint-disable-line

  const ctx = useMemo(() => {
    let providencias = [], reincidencia = null;
    try {
      if (roi && w.idmeAchar && w.idmeNumARO) { const it = w.idmeAchar(w.idmeNumARO(roi)); providencias = (it && it.providencias) || []; }
      if (roi && w.anReincidencia && w.idmeServNome) { reincidencia = w.anReincidencia(w.state.rois || []).find((x) => x.s === w.idmeServNome(roi)) || null; }
    } catch (e) { /* contexto é opcional */ }
    return { hoje: new Date(), providencias, reincidencia, form, analise: { resultado: form.resultado, motivos: form.motivos } };
  }, [roi, form]);
  const mapa = useMemo(() => mapaPessoais(roi, form), [roi, form]);
  const sugestoes = sugeridos(roi, form.resultado);
  const modeloDe = (doc) => (modelos.map[doc.id] && modelos.map[doc.id].texto) || doc.padrao;
  const set = (k) => (e) => { const v = e.target.value; setForm((f) => Object.assign({}, f, { [k]: v })); setErros((x) => Object.assign({}, x, { [k]: '' })); };

  function validar(paraPrompt) {
    const e = {};
    if (!form.resultado) e.resultado = 'Escolha o resultado da análise.';
    if (pedeMotivos(form.resultado) && !form.motivos.trim()) e.motivos = 'Este resultado pede os motivos e/ou orientações.';
    if (paraPrompt && !form.supertec_texto.trim()) e.supertec_texto = 'Cole o despacho da SUPERTEC.';
    if (paraPrompt && !form.roi_texto.trim()) e.roi_texto = 'Cole o despacho da ROI.';
    setErros(e);
    return !Object.keys(e).length;
  }

  function registrar(acao, detalhe) {
    if (!roi) return;
    roi.logs = roi.logs || [];
    roi.logs.push({ ts: new Date().toISOString(), user: w.state.user.nome, acao, detalhe: detalhe || '' });
    if (typeof w.saveSingle === 'function') w.saveSingle(roi);
  }

  function salvarAnalise() {
    if (!roi || !validar(false)) return;
    const ant = roi.analise_sestrd;
    roi.analise_sestrd = {
      resultado: form.resultado, motivos: pedeMotivos(form.resultado) ? form.motivos : '',
      despacho_supertec: form.supertec_texto, despacho_roi: form.roi_texto,
      em: new Date().toISOString(), por: w.state.user.nome
    };
    if (ant) roi.analise_sestrd_hist = (roi.analise_sestrd_hist || []).concat([ant]).slice(-20);
    registrar('Análise SEST-RD registrada', form.resultado);
    gravarRascunho(chaveRascunho, null); setRascunho(false);
    avisar('Análise salva na ROI.');
  }

  function gerar(doc, opcoes) {
    const o = Object.assign({ complemento, anon }, opcoes || {});
    if (doc.tipo === 'legado') { if (roi) irPara(doc.view, roi.id); return; }
    let t;
    if (doc.tipo === 'modelo') t = preencher(modeloDe(doc), dadosDocumento(roi, ctx));
    else {
      if (doc.comFormulario && !validar(true)) { document.getElementById('gv-analise').scrollIntoView({ behavior: 'smooth' }); return; }
      const p = montarPrompt(doc, modeloDe(doc), form, roi, ctx, o.complemento);
      t = o.anon ? anonimizar(p, mapa) : p;
    }
    setDocSel(doc.id); setTexto(t); setResposta(''); setEditando(null);
    setTimeout(() => { if (editorRef.current) editorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30);
  }

  async function usar(doc, comoArquivo) {
    if (comoArquivo) baixar(texto, (doc.tipo === 'ia' ? 'PROMPT_' : '') + doc.id.toUpperCase() + (roi ? '_ROI_' + roi.numero_roi : '') + '.txt');
    else avisar((await copiar(texto, areaRef.current)) ? 'Copiado para a área de transferência.' : 'Não foi possível copiar. Use "Baixar .txt".');
    if (!registrados.current[doc.id]) { registrados.current[doc.id] = true; registrar('Documento gerado: ' + doc.titulo, doc.tipo === 'ia' ? 'prompt para IA' + (anon ? ' (anonimizado)' : '') : 'modelo'); }
  }

  async function salvarModelo() {
    const doc = docPorId(editando.id);
    const r = await w._supa.from('sestrd_modelos').upsert({ id: doc.id, data: { texto: editando.texto, atualizado_em: new Date().toISOString(), por: w.state.user.nome } });
    if (r.error) { avisar('Não foi possível salvar o modelo: ' + r.error.message); return; }
    await carregarModelos(); setEditando(null); avisar('Modelo salvo para toda a equipe.');
  }
  async function restaurarPadrao() {
    const doc = docPorId(editando.id);
    const r = await w._supa.from('sestrd_modelos').delete().eq('id', doc.id);
    if (r.error) { avisar('Não foi possível restaurar: ' + r.error.message); return; }
    await carregarModelos(); setEditando({ id: doc.id, texto: doc.padrao }); avisar('Modelo voltou ao texto-padrão.');
  }
  function inserirCampo(k) {
    const el = modeloRef.current, ins = '{{' + k + '}}';
    if (!el) return;
    const a = el.selectionStart, b = el.selectionEnd, v = editando.texto;
    setEditando({ id: editando.id, texto: v.slice(0, a) + ins + v.slice(b) });
    setTimeout(() => { el.focus(); el.selectionStart = el.selectionEnd = a + ins.length; }, 0);
  }

  const doc = docSel ? docPorId(docSel) : null;
  const docRes = docDoResultado(form.resultado);
  const sit = roi && typeof w.getColor === 'function' ? w.getColor(roi) : null;

  return (
    <>
      <div className="gv-topo">
        <div>
          <div className="gv-trilha">
            <button type="button" onClick={() => irPara('dashboard')}>Início</button> ›{' '}
            {roi ? <><button type="button" onClick={() => irPara('detail', roi.id)}>ROI {roi.numero_roi}</button> › </> : null}Análise e documentos
          </div>
          <h1>Análise e documentos</h1>
          <p>{roi ? <>ROI {roi.numero_roi} · ARO {roi.numero_aro || '—'} · {(roi.aro && roi.aro.nome_servidor) || '—'} {sit && <span style={{ marginLeft: 8 }}><Selo cor={sit} /></span>}</>
            : 'Formulário avulso — para ROIs que ainda não estão no sistema. Pela ROI, os dados vêm preenchidos.'}</p>
        </div>
        {roi && <div className="gv-acoes"><button type="button" className="gv-btn" onClick={() => irPara('detail', roi.id)}>← Voltar à ROI</button></div>}
      </div>

      <div className="gv-docs-grade">
        {/* ---------- Formulário ARO (análise SEST-RD) ---------- */}
        <section className="gv-cartao gv-docs-form" id="gv-analise" aria-labelledby="t-analise">
          <div className="gv-cartao-cab">
            <h2 id="t-analise">Análise SEST-RD</h2>
            {rascunho && <span className="gv-tag">rascunho salvo neste navegador</span>}
          </div>
          <div className="gv-form-corpo">
            <fieldset className="gv-fs">
              <legend>Protocolos e informações relacionadas à ARO</legend>
              <div className="gv-form-2">
                <label className="gv-campo">Interessado(a)<input value={form.interessado} onChange={set('interessado')} /></label>
                <label className="gv-campo">NB<input value={form.nb} onChange={set('nb')} /></label>
                <label className="gv-campo">Protocolo da tarefa ROI<input value={form.roi} onChange={set('roi')} /></label>
                <label className="gv-campo">Protocolo da subtarefa ARO<input value={form.aro} onChange={set('aro')} /></label>
                <label className="gv-campo">Protocolo da SUPERTEC<input value={form.supertec} onChange={set('supertec')} /></label>
                <label className="gv-campo">Protocolo do requerimento de origem<input value={form.requerimento} onChange={set('requerimento')} /></label>
              </div>
            </fieldset>
            <label className="gv-campo">1. Despacho da SUPERTEC
              <textarea rows="7" value={form.supertec_texto} onChange={set('supertec_texto')} placeholder="Cole aqui o despacho da Supervisão Técnica" aria-invalid={!!erros.supertec_texto} />
              <span className="gv-campo-rodape">{erros.supertec_texto ? <em>{erros.supertec_texto}</em> : <span />}<span>{form.supertec_texto.length} caracteres</span></span>
            </label>
            <label className="gv-campo">2. Despacho da ROI
              <textarea rows="7" value={form.roi_texto} onChange={set('roi_texto')} placeholder="Cole aqui o despacho da ROI" aria-invalid={!!erros.roi_texto} />
              <span className="gv-campo-rodape">{erros.roi_texto ? <em>{erros.roi_texto}</em> : <span />}<span>{form.roi_texto.length} caracteres</span></span>
            </label>
            <label className="gv-campo">Resultado da análise do SEST-RD
              <select value={form.resultado} onChange={set('resultado')} aria-invalid={!!erros.resultado}>
                <option value="">Selecione uma opção</option>
                {RESULTADOS.map((r, i) => <option key={r} value={r}>{(i + 1) + '. ' + r}</option>)}
              </select>
              {erros.resultado && <span className="gv-campo-rodape"><em>{erros.resultado}</em></span>}
            </label>
            {pedeMotivos(form.resultado) && (
              <label className="gv-campo">Motivos da decisão e/ou orientações procedimentais
                <textarea rows="5" value={form.motivos} onChange={set('motivos')} aria-invalid={!!erros.motivos} />
                {erros.motivos && <span className="gv-campo-rodape"><em>{erros.motivos}</em></span>}
              </label>
            )}
            <label className="gv-check"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />
              <span><b>Anonimizar dados pessoais no prompt</b><small>Troca nome, CPF, NB e matrícula por marcadores como [INTERESSADO] antes de copiar para a IA.</small></span>
            </label>
            <div className="gv-acoes">
              {docRes && <button type="button" className="gv-btn gv-btn-pri" onClick={() => gerar(docRes)}>Gerar: {docRes.titulo}</button>}
              {roi && <button type="button" className="gv-btn" onClick={salvarAnalise}>Salvar análise na ROI</button>}
              <button type="button" className="gv-btn gv-btn-txt" onClick={() => { setForm(formDaROI(null)); setErros({}); }}>Limpar</button>
            </div>
            {roi && roi.analise_sestrd && (
              <p className="gv-nota" style={{ textAlign: 'left' }}>Última análise salva: <b>{roi.analise_sestrd.resultado}</b> — {roi.analise_sestrd.por}, {new Date(roi.analise_sestrd.em).toLocaleString('pt-BR')}{roi.analise_sestrd_hist ? ' · ' + roi.analise_sestrd_hist.length + ' anterior(es) no histórico' : ''}</p>
            )}
          </div>
        </section>

        {/* ---------- Catálogo de documentos ---------- */}
        <section className="gv-cartao gv-docs-lista" aria-labelledby="t-docs">
          <div className="gv-cartao-cab"><h2 id="t-docs">Documentos</h2>
            {modelos.disponivel === false && <span className="gv-tag gv-tag-aviso" title="Rode documentos_setup.sql no Supabase">modelos ajustados indisponíveis</span>}
          </div>
          {GRUPOS_DOC.map((g) => (
            <div key={g.id} className="gv-doc-grupo">
              <span className="gv-grupo" style={{ paddingLeft: 20 }}>{g.titulo}</span>
              {DOCUMENTOS.filter((d) => d.grupo === g.id).map((d) => {
                const precisaRoi = !roi && !d.comFormulario;
                const sug = sugestoes.indexOf(d.id) !== -1;
                return (
                  <button type="button" key={d.id} className={'gv-doc-item' + (sug ? ' gv-doc-sug' : '') + (docSel === d.id ? ' gv-doc-sel' : '')}
                    disabled={precisaRoi} title={precisaRoi ? 'Abra pela ROI para gerar este documento' : ''} onClick={() => gerar(d)}>
                    <span className="gv-doc-tit">{d.titulo}{sug && <span className="gv-tag gv-tag-sug">sugerido</span>}{modelos.map[d.id] && <span className="gv-tag">ajustado</span>}</span>
                    <span className="gv-doc-sub"><span className={'gv-doc-tipo gv-doc-' + d.tipo}>{TIPO[d.tipo]}</span>{d.quando}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </section>
      </div>

      {/* ---------- Documento gerado (editável) ---------- */}
      {doc && (
        <section className="gv-cartao" ref={editorRef} aria-labelledby="t-doc">
          <div className="gv-cartao-cab">
            <div><h2 id="t-doc">{doc.titulo}</h2><span className="gv-sub">{TIPO[doc.tipo]} · {doc.tipo === 'ia' ? 'cole na IA (ChatGPT, Claude…); depois traga a resposta abaixo' : 'revise e ajuste o texto antes de usar'}</span></div>
            <div className="gv-acoes">
              {ehChefia && <button type="button" className="gv-btn gv-btn-txt" onClick={() => setEditando({ id: doc.id, texto: modeloDe(doc) })} disabled={modelos.disponivel === false}>✎ Editar modelo</button>}
              <button type="button" className="gv-btn gv-btn-txt" onClick={() => gerar(doc)}>↺ Gerar de novo</button>
              <button type="button" className="gv-btn" onClick={() => usar(doc, true)}>Baixar .txt</button>
              <button type="button" className="gv-btn gv-btn-pri" onClick={() => usar(doc, false)}>{doc.tipo === 'ia' ? 'Copiar prompt' : 'Copiar texto'}</button>
            </div>
          </div>
          <div className="gv-form-corpo">
            {doc.tipo === 'ia' && (
              <label className="gv-campo">Informações complementares para a IA (opcional)
                <textarea rows="3" value={complemento} onChange={(e) => setComplemento(e.target.value)} onBlur={() => gerar(doc)} placeholder={doc.id === 'sei_gerencia' ? 'Ex.: conduta observada, contatos feitos, respostas recebidas…' : 'Ex.: ponto que a IA deve destacar'} />
              </label>
            )}
            {doc.comFormulario && form.resultado !== doc.resultado && (
              <div className="gv-alerta">O resultado escolhido no formulário é “{form.resultado || '—'}”, mas este documento é para “{doc.resultado}”.</div>
            )}
            <label className="gv-campo">{doc.tipo === 'ia' ? 'Prompt' : 'Texto'} (pode editar)
              <textarea ref={areaRef} className="gv-doc-texto" rows="18" value={texto} onChange={(e) => setTexto(e.target.value)} />
            </label>
            {doc.tipo === 'modelo' && texto.indexOf('[PREENCHER') !== -1 && <p className="gv-nota" style={{ textAlign: 'left' }}>⚠ Há trechos marcados com [PREENCHER] — complete antes de usar.</p>}
            {doc.tipo === 'ia' && anon && (
              <div className="gv-resposta">
                <label className="gv-campo">Resposta da IA (cole aqui para devolver os dados reais)
                  <textarea rows="8" value={resposta} onChange={(e) => setResposta(e.target.value)} placeholder="Cole o despacho que a IA redigiu, com os marcadores [INTERESSADO], [NB]…" />
                </label>
                {resposta && (
                  <div className="gv-acoes">
                    <button type="button" className="gv-btn gv-btn-pri" onClick={async () => avisar((await copiar(restaurar(resposta, mapa))) ? 'Texto final copiado, com os dados reais.' : 'Não foi possível copiar.')}>Copiar com os dados reais</button>
                    <button type="button" className="gv-btn" onClick={() => setResposta(restaurar(resposta, mapa))}>Trocar os marcadores aqui</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ---------- Editor do modelo (chefia) ---------- */}
      {editando && (
        <section className="gv-cartao gv-modelo-editor" aria-labelledby="t-mod">
          <div className="gv-cartao-cab">
            <div><h2 id="t-mod">Modelo: {docPorId(editando.id).titulo}</h2><span className="gv-sub">Vale para toda a equipe. {docPorId(editando.id).tipo === 'ia' ? 'Este texto é a instrução que abre o prompt.' : 'Clique num campo para inseri-lo onde está o cursor.'}</span></div>
          </div>
          <div className="gv-form-corpo">
            {docPorId(editando.id).tipo === 'modelo' && (
              <div className="gv-campos-chips">
                {Object.keys(CAMPOS).map((k) => <button key={k} type="button" className="gv-chip-campo" onClick={() => inserirCampo(k)} title={'{{' + k + '}}'}>{CAMPOS[k]}</button>)}
              </div>
            )}
            <textarea ref={modeloRef} className="gv-doc-texto" rows="16" value={editando.texto} onChange={(e) => setEditando({ id: editando.id, texto: e.target.value })} aria-label="Texto do modelo" />
            <div className="gv-acoes">
              <button type="button" className="gv-btn gv-btn-pri" onClick={salvarModelo}>Salvar modelo</button>
              {modelos.map[editando.id] && <button type="button" className="gv-btn" onClick={restaurarPadrao}>Restaurar texto-padrão</button>}
              <button type="button" className="gv-btn gv-btn-txt" onClick={() => setEditando(null)}>Cancelar</button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}

