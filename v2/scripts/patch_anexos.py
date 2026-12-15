# Anexos (PDFs das notificações) no bucket privado (dez/2026): links temporários gerados com o login,
# em vez de links públicos permanentes. Roda depois do patch_etapa3.py.
# Uso: python3 scripts/patch_anexos.py legado-fonte/sestrd.html
import sys

caminho = sys.argv[1]
s = open(caminho, encoding='utf-8').read()
if 'abrirAnexo' in s:
    sys.exit('já aplicado')


def troca(velho, novo, n=1):
    global s
    c = s.count(velho)
    if c != n:
        sys.exit('trecho encontrado %d vez(es), esperado %d:\n%s' % (c, n, velho[:300]))
    s = s.replace(velho, novo)


troca("""      h += '<a href="'+(a.url||'#')+'" target="_blank" rel="noopener" style="color:var(--blue);text-decoration:none">📄 '+a.nome+'</a>';""",
      """      h += '<a href="#" onclick="abrirAnexo(\\''+roi.id+'\\','+i+');return false" style="color:var(--blue);text-decoration:none">📄 '+a.nome+'</a>';""")

troca("""    var pub = _supa.storage.from('notificacoes').getPublicUrl(path);
    var url = (pub && pub.data) ? pub.data.publicUrl : '';
    if (!roi.anexos) roi.anexos = [];
    roi.anexos.push({ nome:file.name, path:path, url:url, ts:new Date().toISOString(), user: state.user?state.user.nome:'—' });""",
      """    if (!roi.anexos) roi.anexos = [];
    roi.anexos.push({ nome:file.name, path:path, ts:new Date().toISOString(), user: state.user?state.user.nome:'—' });""")

troca("""  try { if (a.path) await _supa.storage.from('notificacoes').remove([a.path]); }""",
      """  try { var pRem = caminhoAnexo(a); if (pRem) await _supa.storage.from('notificacoes').remove([pRem]); }""")

troca("""async function removerAnexo(roiId, idx) {""",
      """// O bucket "notificacoes" é privado: o PDF abre por um link temporário (5 min) gerado com o login.
// Anexos antigos guardavam só o link público; o caminho do arquivo sai dele.
function caminhoAnexo(a) {
  if (!a) return '';
  if (a.path) return a.path;
  var m = String(a.url || '').match(/\\/notificacoes\\/(.+)$/);
  return m ? decodeURIComponent(m[1].split('?')[0]) : '';
}
async function abrirAnexo(roiId, idx) {
  var roi = state.rois.find(function(r){ return r.id===roiId; });
  var a = roi && roi.anexos ? roi.anexos[idx] : null;
  var p = caminhoAnexo(a);
  if (!p) { toast('Anexo sem arquivo vinculado.'); return; }
  var janela = window.open('', '_blank');   // abre já, no clique (senão o navegador bloqueia a janela)
  try {
    var r = await _supa.storage.from('notificacoes').createSignedUrl(p, 300);
    if (r.error || !r.data || !r.data.signedUrl) throw (r.error || new Error('link não gerado'));
    if (janela) janela.location.href = r.data.signedUrl; else window.location.href = r.data.signedUrl;
  } catch (e) {
    if (janela) janela.close();
    console.error('abrirAnexo:', e);
    toast('Não foi possível abrir o anexo. Entre de novo e tente outra vez. (' + (e.message || e) + ')');
  }
}
async function removerAnexo(roiId, idx) {""")

open(caminho, 'w', encoding='utf-8').write(s)
print('anexos privados aplicado em', caminho)
