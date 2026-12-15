import { describe, it, expect } from 'vitest';
import { DOCUMENTOS, RESULTADOS, blocoFormulario, preencher, dadosDocumento, setoresSEI, anonimizar, restaurar, mapaPessoais,
  maisDiasUteis, montarPrompt, docPorId, docDoResultado, sugeridos, pedeMotivos } from './documentos.js';

// cópia literal do montarPrompt do Formulario_ARO_SEST_RD.html enviado pelo Bruno (08/12/2026)
function originalMontarPrompt(doc) {
  const g = (id) => doc[id];
  const resultado = g('resultado');
  let texto = `PROTOCOLOS E INFORMAÇÕES RELACIONADAS À ARO

Interessado(a): ${g('interessado')}

Protocolo da tarefa ROI: ${g('roi')}

Protocolo da subtarefa ARO: ${g('aro')}

Protocolo da SUPERTEC: ${g('supertec')}

Protocolo do requerimento de origem: ${g('requerimento')}

NB: ${g('nb')}


1. DESPACHO DA SUPERTEC:

${g('supertec_texto')}


2. DESPACHO DA ROI:

${g('roi_texto')}


RESULTADO DA ANÁLISE DO SEST RD:

${resultado}
`;
  if (resultado === 'Não ratificação da revisão' || resultado === 'Ratificação parcial da revisão' ||
      resultado === 'Necessidade de abertura de Suporte Técnico/Parecer de Área Técnica' || resultado === 'Divergência fundamentada em relação à SUPERTEC') {
    texto += `

MOTIVOS DA DECISÃO E/OU ORIENTAÇÕES PROCEDIMENTAIS:

${g('motivos')}
`;
  }
  return texto;
}

const FORM = { interessado: 'Maria da Silva', roi: '1234567', aro: '7654321', supertec: '999888', requerimento: '555444', nb: '123.456.789-0',
  supertec_texto: 'Despacho da SUPERTEC\ncom duas linhas', roi_texto: 'Despacho da ROI', motivos: 'Faltou recalcular a RMI.' };
const ROI = { id: 'r1', numero_roi: '1234567', numero_aro: '7654321', protocolo_supervisao: '999888', protocolo_tarefa: '555444', nb: '123.456.789-0',
  data_criacao: '2026-09-28', status: 'Pendente',
  aro: { nome_servidor: 'João Pereira', matricula: '1100002', nome_interessado: 'Maria da Silva', cpf_interessado: '123.456.789-00',
    data_notificacao: '2026-11-21', data_limite: '2026-11-28', etapa: 'Aguardando resposta' },
  sei: { numero: '35014.000001/2026-11', data_abertura: '2026-12-01', manif_sgca: '2026-12-03' } };

describe('formulário ARO integrado', () => {
  it('prompt idêntico ao formulário original para os 6 resultados', () => {
    RESULTADOS.forEach((res) => {
      const f = { ...FORM, resultado: res };
      expect(blocoFormulario(f)).toBe(originalMontarPrompt(f));
    });
  });
  it('mesma regra de "motivos" do original', () => {
    expect(RESULTADOS.filter(pedeMotivos)).toEqual([RESULTADOS[1], RESULTADOS[2], RESULTADOS[4], RESULTADOS[5]]);
  });
  it('cada resultado tem o seu documento', () => {
    RESULTADOS.forEach((r) => expect(docDoResultado(r), r).toBeTruthy());
    expect(docDoResultado(RESULTADOS[1]).seguinte).toBe('renotificacao');
  });
  it('catálogo: 19 documentos (15 + 4 renotificações da v2), ids únicos, modelos com texto', () => {
    expect(DOCUMENTOS.length).toBe(19);
    expect(new Set(DOCUMENTOS.map((d) => d.id)).size).toBe(19);
    DOCUMENTOS.filter((d) => d.tipo !== 'legado').forEach((d) => expect(d.padrao.length, d.id).toBeGreaterThan(80));
  });
});

describe('preenchimento dos modelos', () => {
  const hoje = new Date(2026, 11, 8);
  const dados = dadosDocumento(ROI, { hoje, analise: { resultado: RESULTADOS[1], motivos: 'Recalcular a RMI.' } });
  it('preenche os campos e marca o que falta', () => {
    expect(preencher('ROI {{numero_roi}} de {{servidor}}; SEI {{sei_numero}}', dados)).toBe('ROI 1234567 de João Pereira; SEI 35014.000001/2026-11');
    expect(preencher('Suporte {{suporte_subtarefa}}', dados)).toBe('Suporte [PREENCHER: nº da subtarefa de suporte]');
  });
  it('novo prazo = hoje + 5 dias úteis (pula fim de semana)', () => {
    expect(maisDiasUteis(new Date(2026, 11, 8), 5)).toBe('2026-12-15');
    expect(dados.novo_prazo).toBe('15/12/2026');
  });
  it('reiteração lista só os setores sem manifestação', () => {
    const set = setoresSEI(ROI);
    expect(set.pendentes.map((x) => x.k)).toEqual(['manif_chefia', 'manif_sard']);
    const txt = preencher(docPorId('sei_reiteracao').padrao, dados);
    expect(txt).toContain('chefia imediata e Seção de Análise de Reconhecimento de Direitos - SARD');
    expect(txt).toContain('a) Chefia imediata');
    expect(txt).toContain('c) SARD');
    expect(txt).not.toContain('b) SGCA');
  });
  it('nenhum modelo fixo usa campo inexistente', () => {
    DOCUMENTOS.filter((d) => d.tipo === 'modelo').forEach((d) => {
      (d.padrao.match(/\{\{\s*([a-z_]+)\s*\}\}/g) || []).forEach((m) => {
        const k = m.replace(/[{}\s]/g, '');
        expect(Object.prototype.hasOwnProperty.call(dados, k), d.id + ' usa ' + k).toBe(true);
      });
    });
  });
});

describe('prompt para IA', () => {
  const ctx = { hoje: new Date(2026, 11, 8), providencias: [{ data: '2026-12-02T10:00:00Z', texto: 'Contato por e-mail com a chefia.' }],
    reincidencia: { total: 3, negadas: 2, sei: 1, ro: 0, reincidente: true } };
  it('análise: instrução + regras + bloco do formulário + contexto do sistema', () => {
    const p = montarPrompt(docPorId('negativa'), null, { ...FORM, resultado: RESULTADOS[1] }, ROI, ctx, '');
    expect(p).toContain('NÃO RATIFICAÇÃO');
    expect(p).toContain('Não invente fatos');
    expect(p).toContain(blocoFormulario({ ...FORM, resultado: RESULTADOS[1] }));
    expect(p).toContain('Contato por e-mail com a chefia.');
    expect(p).toContain('REINCIDENTE');
    expect(p).toContain('Sem manifestação: chefia imediata; Seção de Análise');
  });
  it('Gerência Executiva: dados da ROI no lugar do formulário + complemento', () => {
    const p = montarPrompt(docPorId('sei_gerencia'), 'INSTRUÇÃO EDITADA', {}, ROI, ctx, 'Servidor não respondeu e-mails.');
    expect(p.startsWith('INSTRUÇÃO EDITADA')).toBe(true);
    expect(p).toContain('Servidor(a): João Pereira');
    expect(p).toContain('INFORMAÇÕES COMPLEMENTARES:\n\nServidor não respondeu e-mails.');
  });
});

describe('anonimização', () => {
  const mapa = mapaPessoais(ROI, FORM);
  it('troca nomes (qualquer caixa), CPF, NB e matrícula por marcadores', () => {
    const t = anonimizar('Interessada MARIA DA SILVA, CPF 123.456.789-00, NB 123.456.789-0, servidor João Pereira mat. 1100002; outro CPF 98765432100', mapa);
    expect(t).toBe('Interessada [INTERESSADO], CPF [CPF], NB [NB], servidor [SERVIDOR] mat. [MATRÍCULA]; outro CPF [CPF]');
  });
  it('restaura a resposta da IA com os dados reais', () => {
    expect(restaurar('Benefício [NB] de [INTERESSADO]; responsável [SERVIDOR] ([MATRÍCULA]).', mapa))
      .toBe('Benefício 123.456.789-0 de Maria da Silva; responsável João Pereira (1100002).');
  });
});

describe('sugestões', () => {
  it('pelo resultado e pela situação do SEI', () => {
    const dia8 = new Date(2026, 11, 8), dia16 = new Date(2026, 11, 16);
    expect(sugeridos(ROI, RESULTADOS[1], dia8)).toEqual(['negativa', 'renotificacao', 'sei_reiteracao']);
    expect(sugeridos(ROI, '', dia16)).toEqual(['sei_reiteracao', 'sei_gerencia']); // 10 d.u. após 01/12 = 15/12
    expect(sugeridos({ ...ROI, status: 'Concluido' }, '', dia8)).toEqual(['sei_desbloqueio']);
  });
});

describe('renotificações da v2 (dez/2026)', () => {
  const hoje = new Date(2026, 11, 14);
  it('cada etapa "Renotificar" sugere o seu texto, primeiro da lista', () => {
    expect(sugeridos({ aro: { etapa: 'Renotificar servidor(a) – diligência concluída' } }, '', hoje)[0]).toBe('renotif_diligencia');
    expect(sugeridos({ aro: { etapa: 'Renotificar servidor(a) – exigência cumprida' } }, '', hoje)[0]).toBe('renotif_exigencia');
  });
  it('prazo de 10 d.u. e motivo da exigência vencida', () => {
    const r = { numero_roi: '1', aro: { exigencia_data_limite: '2026-12-10', exigencia_cumprida: false }, logs: [] };
    const t = preencher(docPorId('renotif_concluir').padrao, dadosDocumento(r, { hoje }));
    expect(t).toContain('até 29/12/2026'); // 25/12 (Natal) não conta
    expect(t).toContain('encerramento, em 10/12/2026, do prazo da exigência');
  });
  it('motivo da baixa negada', () => {
    const r = { numero_roi: '1', aro: {}, logs: [{ acao: 'Baixa negada pela Chefia' }, { acao: 'Etapa: Renotificar servidor(a) – concluir a análise do processo', detalhe: 'Baixa negada pela Chefia | De: Análise de Baixa' }] };
    expect(preencher(docPorId('renotif_concluir').padrao, dadosDocumento(r, { hoje }))).toContain('não ratificação, por este SEST-RD');
  });
});
