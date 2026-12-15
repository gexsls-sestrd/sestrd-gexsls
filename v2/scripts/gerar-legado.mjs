// Extrai do código legado (legado-fonte/sestrd.html — o antigo index.html da raiz, aposentado em dez/2026)
// tudo o que o /v2 reaproveita:
//   public/legado/legado.css    — o <style> do app atual
//   public/legado/sestrd-N.js   — cada bloco <script> do app atual, sem alteração
//   index.html                  — gerado a partir de index.template.html com o HTML dos modais/botões do app atual
// A regra de negócio das telas antigas fica num só lugar: legado-fonte/sestrd.html.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, '..');
const origem = process.env.SESTRD_ORIGEM || join(raiz, 'legado-fonte', 'sestrd.html');
const html = readFileSync(origem, 'utf8');

const [head, resto] = html.split(/<body[^>]*>/);
if (!resto) throw new Error('index.html de origem sem <body>');
const corpo = resto.split(/<\/body>/)[0];

// 1) CSS do app atual
const estilos = [...head.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
if (!estilos.length) throw new Error('nenhum <style> no index.html de origem');

// 2) Scripts externos do <head> (jsPDF, supabase-js, SheetJS, Chart.js) — o código atual usa como globais
const externos = [...head.matchAll(/<script\s+src="([^"]+)"[^>]*><\/script>/g)].map((m) => m[1]);
if (!externos.some((u) => u.includes('supabase'))) throw new Error('supabase-js não encontrado no <head>');

// 3) Blocos <script> inline do corpo, na ordem
const blocos = [...corpo.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (blocos.length < 1) throw new Error('nenhum bloco <script> no corpo');

// 4) HTML do corpo sem os scripts (tela de login antiga, #app, modais, overlay de carregamento)
const marcacao = corpo.replace(/<script>[\s\S]*?<\/script>/g, '').trim();
for (const id of ['main-content', 'inp-username', 'inp-senha', 'login-erro', 'btn-nova-roi', 'btn-importar-pat', 'btn-importar-csv', 'loading-overlay']) {
  if (!marcacao.includes('id="' + id + '"')) throw new Error('o app atual não tem mais o elemento #' + id + ' — a ponte do /v2 precisa ser revista');
}

const dirLegado = join(raiz, 'public', 'legado');
mkdirSync(dirLegado, { recursive: true });
for (const f of readdirSync(dirLegado)) if (/^sestrd-\d+\.js$/.test(f)) unlinkSync(join(dirLegado, f));
writeFileSync(join(dirLegado, 'legado.css'), estilos.join('\n'));
blocos.forEach((b, i) => writeFileSync(join(dirLegado, 'sestrd-' + (i + 1) + '.js'), b));

const tagsExternas = externos.map((u) => '<script src="' + u + '"></script>').join('\n');
const tagsLegado = blocos.map((_, i) => '<script src="./legado/sestrd-' + (i + 1) + '.js"></script>').join('\n');
const modelo = readFileSync(join(raiz, 'index.template.html'), 'utf8');
const saida = modelo
  .replace('<!--EXTERNOS-->', tagsExternas)
  .replace('<!--LEGADO_HTML-->', marcacao)
  .replace('<!--LEGADO_JS-->', tagsLegado);
writeFileSync(join(raiz, 'index.html'), saida);
console.log('legado gerado: ' + blocos.length + ' blocos de script, ' + externos.length + ' bibliotecas, origem ' + origem);
