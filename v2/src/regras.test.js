import { describe, it, expect } from 'vitest';
import { ehDiaUtil, maisDU, emEtapaAntiga, ETAPAS, diasUteis, textoPrazo, indicadores, exigeAcao, filaPorEtapa, filtrar, busca, texto, dataBR, prazoDaROI, iniciais } from './regras.js';

// cor e ordem simples para teste (no app vêm de getColor/sortByPriority do app atual)
const cor = (r) => r._c;
const ordem = { r: 0, xv: 1, x: 2, a: 3, v: 4, c: 99 };
const ordenar = (l) => l.slice().sort((a, b) => ordem[cor(a)] - ordem[cor(b)]);
const roi = (id, c, extra = {}) => Object.assign({ id, _c: c, status: c === 'c' ? 'Concluido' : 'Pendente', numero_roi: 'ROI-' + id, aro: { etapa: 'Aguardando resposta', nome_servidor: 'Servidor ' + id } }, extra);

describe('dias úteis', () => {
  const seg = new Date(2026, 11, 7); // segunda, 07/12/2026
  it('conta só seg–sex', () => {
    expect(diasUteis('2026-12-07', seg)).toBe(0);
    expect(diasUteis('2026-12-08', seg)).toBe(1);
    expect(diasUteis('2026-12-14', seg)).toBe(5);   // próxima segunda
    expect(diasUteis('2026-12-12', seg)).toBe(4);   // sábado não conta
  });
  it('negativo quando venceu', () => {
    expect(diasUteis('2026-12-04', seg)).toBe(-1);  // sexta anterior
    expect(diasUteis('2026-11-30', seg)).toBe(-5);
  });
  it('sem data → null', () => { expect(diasUteis(null, seg)).toBeNull(); expect(diasUteis('lixo', seg)).toBeNull(); });
  it('texto do prazo', () => {
    expect(textoPrazo(-2)).toBe('Venceu há 2 d.u.');
    expect(textoPrazo(0)).toBe('Vence hoje');
    expect(textoPrazo(1)).toBe('Vence amanhã');
    expect(textoPrazo(5)).toBe('5 d.u. restantes');
    expect(textoPrazo(null)).toBe('Sem prazo');
  });
  it('usa o prazo do SEI quando há SEI aberto', () => {
    const r = { aro: { data_limite: '2026-12-01' }, sei: { numero: '1', data_limite: '2026-12-09' } };
    expect(prazoDaROI(r, 'x', seg).texto).toBe('SEI: 2 d.u. restantes');
    expect(prazoDaROI(r, 'r', seg).texto).toBe('Venceu há 4 d.u.');
  });
});

describe('painel', () => {
  const rois = [roi(1, 'v'), roi(2, 'a'), roi(3, 'r'), roi(4, 'x'), roi(5, 'xv'), roi(6, 'c'),
    roi(7, 'v', { parecer: 'Nao ratifica a concessao' }), roi(8, 'c', { parecer: 'Nao ratifica a concessao' })];
  it('indicadores', () => {
    expect(indicadores(rois, cor)).toEqual({ total: 8, ativas: 6, concluidas: 2, noPrazo: 2, atencao: 1, abrirSEI: 1,
      seiAberto: 1, seiExpirado: 1, seiInstaurado: 0, seiEncaminhado: 0, comSEI: 2, nrcPendentes: 1, nrcTotal: 2 });
  });
  it('exige ação: abrir SEI, SEI expirado, SEI aberto (instaurar) e atenção, nessa ordem', () => {
    expect(exigeAcao(rois, cor, ordenar).map((r) => r.id)).toEqual([3, 5, 4, 2]);
  });
  it('fila por etapa só com ativas, na ordem do app', () => {
    const f = filaPorEtapa([roi(1, 'v'), roi(2, 'v', { aro: { etapa: 'Analise de Baixa' } }), roi(3, 'c', { aro: { etapa: 'Analise de Baixa' } })]);
    // etapas da v2 primeiro; etapa antiga (excluída) no fim, marcada
    expect(f.map((e) => [e.nome, e.qtd, e.pct])).toEqual([['Análise de baixa', 1, 100], ['Aguardando resposta (etapa antiga)', 1, 100]]);
  });
});

describe('lista', () => {
  const rois = [roi(1, 'v'), roi(2, 'r', { nb: '123.456.789-0' }), roi(3, 'x', { sei: { numero: '35014.1/2026' } }), roi(4, 'c')];
  it('filtra por situação e conta os chips', () => {
    const r = filtrar(rois, cor, ordenar, { situacao: 'r' });
    expect(r.linhas.map((x) => x.id)).toEqual([2]);
    expect(r.contagem).toMatchObject({ todas: 3, v: 1, r: 1, x: 1, sei: 1 });
    expect(filtrar(rois, cor, ordenar, { situacao: 'sei' }).linhas.map((x) => x.id)).toEqual([3]);
  });
  it('busca sem acento e por NB', () => {
    expect(busca(rois[1], '123.456')).toBe(true);
    expect(busca({ aro: { nome_servidor: 'João Ávila' } }, 'joao avila')).toBe(true);
    expect(busca(rois[0], 'nada')).toBe(false);
  });
  it('concluídas ficam fora', () => {
    expect(filtrar(rois, cor, ordenar, {}).linhas.some((x) => x.id === 4)).toBe(false);
  });
});

describe('textos', () => {
  it('acentua os valores gravados sem acento', () => {
    expect(texto('Nao ratifica a concessao')).toBe('Não ratifica a concessão');
    expect(texto('Analise de Baixa')).toBe('Análise de baixa');
    expect(texto('')).toBe('—');
  });
  it('datas e iniciais', () => {
    expect(dataBR('2026-12-08')).toBe('08/12/2026');
    expect(iniciais('Mirlane Mendes')).toBe('MM');
  });
});

import { SITUACAO, corFiltro } from './regras.js';
describe('paleta de prazo', () => {
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  it('toda situação tem selo, tom forte e barra', () => {
    Object.entries(SITUACAO).forEach(([k, s]) => { ['rotulo', 'bg', 'fg', 'forte', 'forteTx', 'barra'].forEach((c) => expect(s[c], k + '.' + c).toBeTruthy()); });
  });
  it('texto legível (WCAG AA 4,5:1) no selo e no botão selecionado', () => {
    Object.entries(SITUACAO).forEach(([k, s]) => {
      expect(contraste(s.fg, s.bg), 'selo ' + k).toBeGreaterThanOrEqual(4.5);
      expect(contraste(s.forteTx, s.forte), 'botão ' + k).toBeGreaterThanOrEqual(4.5);
    });
  });
  it('SEI expirado tem cor própria (vermelho-escuro), diferente do SEI aberto', () => {
    expect(SITUACAO.xv.forte).toBe('#B21A1A');
    expect(SITUACAO.xv.forte).not.toBe(SITUACAO.x.forte);
    expect(corFiltro('xv').bg).toBe('#FDE0DB'); // botão não selecionado fica claro
  });
});

describe('etapas da v2 (dez/2026)', () => {
  it('lista nova sem as etapas excluídas', () => {
    expect(ETAPAS).toContain('Outras Diligências');
    expect(ETAPAS).not.toContain('Aguardando resposta');
    expect(ETAPAS).not.toContain('Processo SEI Aberto');
  });
  it('parecer com o nome completo', () => {
    expect(texto('Ratifica o indeferimento')).toBe('Ratifica o indeferimento com indicativo de revisão');
  });
  it('etapa suspensiva mostra "Prazo suspenso"', () => {
    expect(prazoDaROI({ aro: { etapa: 'Outras Diligências', data_limite: '2026-01-01' } }, 'a').texto).toBe('Prazo suspenso');
  });
  it('separa as ROIs em etapas antigas (só pendentes)', () => {
    const l = emEtapaAntiga([
      { status: 'Pendente', aro: { etapa: 'Aguardando resposta' } },
      { status: 'Pendente', aro: { etapa: 'Servidor(a) notificado(a)' } },
      { status: 'Concluido', aro: { etapa: 'Baixa negada — Renotificar' } }
    ]);
    expect(l.length).toBe(1);
  });
});

describe('SEI na v2 (item 12)', () => {
  const seg = new Date(2026, 11, 14);
  it('SEI aberto mostra o prazo para instaurar (3 d.u. do registro)', () => {
    const r = { aro: {}, sei: { numero: '1', data_registro: '2026-12-11' } };
    expect(prazoDaROI(r, 'x', seg).texto).toBe('Instaurar SEI: 2 d.u. restantes'); // 11/12 + 3 d.u. = 16/12
  });
  it('SEI encaminhado mostra o prazo da análise de baixa', () => {
    expect(prazoDaROI({ aro: { data_limite_baixa: '2026-12-17' }, sei: { numero: '1' } }, 'xe', seg).texto).toBe('Análise de baixa: 3 d.u. restantes');
  });
});

describe('feriados nacionais (etapa 3)', () => {
  it('Natal, Tiradentes, Consciência Negra e Sexta-feira Santa não são dias úteis', () => {
    expect(ehDiaUtil(new Date(2026, 11, 25))).toBe(false);
    expect(ehDiaUtil(new Date(2027, 3, 21))).toBe(false);
    expect(ehDiaUtil(new Date(2026, 10, 20))).toBe(false);
    expect(ehDiaUtil(new Date(2027, 2, 26))).toBe(false); // Páscoa 2027 = 28/03
    expect(ehDiaUtil(new Date(2027, 2, 25))).toBe(true);
  });
  it('prazos em dias úteis pulam os feriados', () => {
    expect(maisDU('2026-12-14', 10)).toBe('2026-12-29');
    expect(diasUteis('2026-12-28', new Date(2026, 11, 22))).toBe(3); // 23, 24, 28
  });
});
