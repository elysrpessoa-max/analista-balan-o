import * as XLSX from 'xlsx';
import type {
  FinancialAnalysisResult,
  IndicatorCategory,
  IndicatorUnit,
  StatementLine,
} from '../types/financial';

const CATEGORY_LABELS: Record<IndicatorCategory, string> = {
  liquidez: 'Liquidez & Capital de Giro',
  estrutura: 'Estrutura de Capital & Endividamento',
  rentabilidade: 'Rentabilidade & Retorno',
};

function getUnitLabel(unidade: IndicatorUnit, moedaUnidade: string): string {
  if (unidade === 'indice') return 'Índice (x)';
  if (unidade === 'percentual') return 'Percentual (%)';
  return moedaUnidade || 'R$';
}

function autoFitColumns(rows: unknown[][]): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const maxCols = Math.max(...rows.map((r) => r.length));
  const widths: XLSX.ColInfo[] = [];

  for (let c = 0; c < maxCols; c++) {
    let maxLen = 12;
    for (const row of rows) {
      const val = row[c];
      if (val !== null && val !== undefined) {
        const len = String(val).length;
        if (len > maxLen) maxLen = len;
      }
    }
    widths.push({ wch: Math.min(maxLen + 4, 65) });
  }
  return widths;
}

function buildStatementSheet(
  title: string,
  avHeader: string,
  unit: string,
  currentLabel: string,
  prevLabel: string | null,
  rows: { conta: string; line: StatementLine }[]
): XLSX.WorkSheet {
  const header = prevLabel
    ? ['Conta Contábil', `${currentLabel} (${unit})`, avHeader, `${prevLabel} (${unit})`, `AV% ${prevLabel}`, 'AH% (Variação)']
    : ['Conta Contábil', `${currentLabel} (${unit})`, avHeader];

  const aoa: unknown[][] = [
    [title],
    [`Unidade monetária: ${unit}`],
    [],
    header,
    ...rows.map(({ conta, line }) =>
      prevLabel
        ? [
            conta,
            line.atual ?? null,
            line.avAtualPercent ?? null,
            line.anterior ?? null,
            line.avAnteriorPercent ?? null,
            line.ahPercent ?? null,
          ]
        : [conta, line.atual ?? null, line.avAtualPercent ?? null]
    ),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = autoFitColumns(aoa);
  return ws;
}

export function exportAnalysisToExcel(analysis: FinancialAnalysisResult): void {
  const { metadata, demonstracoes, resumoExecutivo, indicadores, destaques } = analysis;
  const { balanco, dre } = demonstracoes;
  const wb = XLSX.utils.book_new();

  // --- ABA 1: RESUMO EXECUTIVO ---
  const exportTimestamp = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date());

  const resumoAoa: unknown[][] = [
    ['FinSight Contábil AI — Relatório de Análise Fundamentalista'],
    ['Metodologia: Assaf Neto · CPC 00 / CPC 26'],
    [`Gerado em: ${exportTimestamp}`],
    [],
    ['IDENTIFICAÇÃO DA DEMONSTRAÇÃO', 'VALOR'],
    ['Empresa', metadata.empresa],
    ['Tipo de Demonstração', metadata.tipoDemonstracao],
    ['Período Atual', metadata.periodoAtual],
    ['Período Anterior', metadata.periodoAnterior ?? 'Não informado'],
    ['Unidade Monetária', metadata.moedaUnidade],
    ['Arquivo de Origem', metadata.fonteArquivo ?? 'N/D'],
    [],
    ['ALERTAS E AUDITORIA DE DADOS'],
    ...(metadata.alertasAuditoria.length > 0
      ? metadata.alertasAuditoria.map((a, idx) => [`Alerta ${idx + 1}`, a])
      : [['Status', 'Nenhum alerta de ausência de contas críticas.']]),
    [],
    ['DIAGNÓSTICO EXECUTIVO (3 PARÁGRAFOS)', 'TEXTO ANALÍTICO'],
    ['01. Saúde Operacional e Eficiência de Margens', resumoExecutivo.paragrafo1Operacional],
    ['02. Equilíbrio Financeiro, Liquidez e Endividamento', resumoExecutivo.paragrafo2Financeiro],
    ['03. Veredito Gerencial e Prioridade Imediata', resumoExecutivo.paragrafo3Veredito],
    [],
    ['PAINEL DE CLASSIFICAÇÃO DE RISCOS', 'NÍVEL', 'JUSTIFICATIVA'],
    ['Risco de Liquidez', resumoExecutivo.riscos.liquidez.nivel, resumoExecutivo.riscos.liquidez.justificativa],
    ['Risco Operacional', resumoExecutivo.riscos.operacional.nivel, resumoExecutivo.riscos.operacional.justificativa],
    ['Risco Patrimonial', resumoExecutivo.riscos.patrimonial.nivel, resumoExecutivo.riscos.patrimonial.justificativa],
    ['Risco de Endividamento', resumoExecutivo.riscos.endividamento.nivel, resumoExecutivo.riscos.endividamento.justificativa],
    ['Risco de Rentabilidade', resumoExecutivo.riscos.rentabilidade.nivel, resumoExecutivo.riscos.rentabilidade.justificativa],
    [],
    ['QUADRO DE CONCLUSÃO EXECUTIVA', 'SÍNTESE'],
    ['Situação Atual', resumoExecutivo.conclusaoExecutiva.situacaoAtual],
    ['Principal Problema', resumoExecutivo.conclusaoExecutiva.principalProblema],
    ['Principal Risco', resumoExecutivo.conclusaoExecutiva.principalRisco],
    ['Prioridade de Correção', resumoExecutivo.conclusaoExecutiva.prioridadeCorrecao],
  ];

  const wsResumo = XLSX.utils.aoa_to_sheet(resumoAoa);
  wsResumo['!cols'] = autoFitColumns(resumoAoa);
  XLSX.utils.book_append_sheet(wb, wsResumo, 'Resumo Executivo');

  // --- ABA 2: BALANÇO PATRIMONIAL ---
  const wsBalanco = buildStatementSheet(
    `Balanço Patrimonial — ${metadata.empresa}`,
    `AV% ${metadata.periodoAtual} (s/ Ativo Total)`,
    metadata.moedaUnidade,
    metadata.periodoAtual,
    metadata.periodoAnterior,
    [
      { conta: 'Ativo Total', line: balanco.ativoTotal },
      { conta: 'Ativo Circulante (AC)', line: balanco.ativoCirculante },
      { conta: '  Disponível (Caixa e Equivalentes)', line: balanco.disponivel },
      { conta: '  Clientes / Contas a Receber', line: balanco.clientes },
      { conta: '  Estoques', line: balanco.estoques },
      { conta: 'Ativo Não Circulante (ANC)', line: balanco.ativoNaoCirculante },
      { conta: '  Imobilizado Líquido', line: balanco.imobilizado },
      { conta: 'Passivo Circulante (PC)', line: balanco.passivoCirculante },
      { conta: 'Passivo Não Circulante (PNC)', line: balanco.passivoNaoCirculante },
      { conta: 'Dívida Onerosa Bruta (CP + LP)', line: balanco.dividaOnerosaBruta },
      { conta: 'Patrimônio Líquido (PL)', line: balanco.patrimonioLiquido },
    ]
  );
  XLSX.utils.book_append_sheet(wb, wsBalanco, 'Balanço Patrimonial');

  // --- ABA 3: DRE ---
  const wsDre = buildStatementSheet(
    `Demonstração do Resultado (DRE) — ${metadata.empresa}`,
    `AV% ${metadata.periodoAtual} (s/ Receita Líquida)`,
    metadata.moedaUnidade,
    metadata.periodoAtual,
    metadata.periodoAnterior,
    [
      { conta: 'Receita Operacional Líquida', line: dre.receitaLiquida },
      { conta: 'Custos (CPV / CMV / CSP)', line: dre.custosCmv },
      { conta: 'Lucro Bruto', line: dre.lucroBruto },
      { conta: 'Despesas Operacionais', line: dre.despesasOperacionais },
      { conta: 'EBIT (Resultado Operacional)', line: dre.ebit },
      { conta: 'Depreciação & Amortização', line: dre.depreciacaoAmortizacao },
      { conta: 'Despesa Financeira Bruta', line: dre.despesaFinanceiraBruta },
      { conta: 'Resultado Financeiro Líquido', line: dre.resultadoFinanceiro },
      { conta: 'Lucro Líquido do Exercício', line: dre.lucroLiquido },
    ]
  );
  XLSX.utils.book_append_sheet(wb, wsDre, 'DRE');

  // --- ABA 4: INDICADORES FUNDAMENTALISTAS ---
  const indicadoresHeader = [
    'Categoria',
    'Indicador',
    `Valor (${metadata.periodoAtual})`,
    ...(metadata.periodoAnterior ? [`Valor (${metadata.periodoAnterior})`] : []),
    'Unidade',
    'Status',
    'Interpretação',
    'Fórmula',
    'Memória de Cálculo',
  ];

  const indicadoresAoa: unknown[][] = [
    [`Indicadores Fundamentalistas — ${metadata.empresa}`],
    [],
    indicadoresHeader,
    ...indicadores.map((ind) => [
      CATEGORY_LABELS[ind.categoria] ?? ind.categoria,
      ind.nome,
      ind.valorAtual ?? null,
      ...(metadata.periodoAnterior ? [ind.valorAnterior ?? null] : []),
      getUnitLabel(ind.unidade, metadata.moedaUnidade),
      ind.status,
      ind.interpretacao,
      ind.formula,
      ind.memoriaCalculo,
    ]),
  ];

  const wsIndicadores = XLSX.utils.aoa_to_sheet(indicadoresAoa);
  wsIndicadores['!cols'] = autoFitColumns(indicadoresAoa);
  XLSX.utils.book_append_sheet(wb, wsIndicadores, 'Indicadores');

  // --- ABA 5: DESTAQUES & PONTOS DE ATENÇÃO ---
  const destaquesAoa: unknown[][] = [
    [`Destaques Positivos e Pontos de Atenção — ${metadata.empresa}`],
    [],
    ['DESTAQUES POSITIVOS (ALAVANCAS DE VALOR)'],
    ['Título', 'Conta', 'Variação (AH/AV)', 'Impacto Financeiro', 'Análise'],
    ...destaques.positivos.map((p) => [
      p.titulo,
      p.conta,
      p.variacaoTexto,
      p.impactoFinanceiro,
      p.analise,
    ]),
    [],
    ['PONTOS DE ATENÇÃO & FRAGILIDADES'],
    ['Título', 'Severidade', 'Conta', 'Variação (AH/AV)', 'Análise', 'Recomendação Prática'],
    ...destaques.atencao.map((a) => [
      a.titulo,
      a.severidade,
      a.conta,
      a.variacaoTexto,
      a.analise,
      a.recomendacao,
    ]),
  ];

  const wsDestaques = XLSX.utils.aoa_to_sheet(destaquesAoa);
  wsDestaques['!cols'] = autoFitColumns(destaquesAoa);
  XLSX.utils.book_append_sheet(wb, wsDestaques, 'Destaques e Atenção');

  const safeSlug = metadata.empresa
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);

  const safePeriod = (metadata.periodoAtual || 'Periodo')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);

  XLSX.writeFile(wb, `FinSight_${safeSlug || 'Analise'}_${safePeriod || 'Periodo'}.xlsx`);
}
