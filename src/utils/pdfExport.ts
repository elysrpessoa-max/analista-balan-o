import { jsPDF } from 'jspdf';
import type {
  FinancialAnalysisResult,
  FundamentalIndicator,
  IndicatorCategory,
  IndicatorStatus,
  RiskLevel,
} from '../types/financial';
import { formatCompactCurrency, formatIndicatorValue } from './formatters';

function sanitizePdfText(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/×/g, 'x')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/•/g, '-')
    .replace(/Δ/g, 'Var.');
}

function getRiskRgb(level: RiskLevel): [number, number, number] {
  switch (level) {
    case 'Baixo':
      return [5, 150, 105]; // #059669
    case 'Moderado':
      return [217, 119, 6]; // #D97706
    case 'Elevado':
      return [234, 88, 12]; // #EA580C
    case 'Crítico':
      return [220, 38, 38]; // #DC2626
    default:
      return [71, 85, 105];
  }
}

function getStatusRgb(status: IndicatorStatus): [number, number, number] {
  switch (status) {
    case 'Saudável':
      return [5, 150, 105];
    case 'Atenção':
      return [217, 119, 6];
    case 'Crítico':
      return [220, 38, 38];
    default:
      return [100, 116, 139];
  }
}

export function exportAnalysisToPdf(analysis: FinancialAnalysisResult): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 18;

  let y = 0;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > bottomLimit) {
      doc.addPage();
      y = 18;
    }
  };

  const drawSectionHeading = (title: string, subtitle?: string) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(title), marginX, y);
    y += 4.5;

    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(sanitizePdfText(subtitle), marginX, y);
      y += 3.5;
    }

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 5;
  };

  // --- TOP EXECUTIVE HEADER ---
  doc.setFillColor(15, 23, 42); // #0F172A
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('FinSight Contábil AI', marginX, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    'Relatório Executivo de Análise Fundamentalista (Assaf Neto · CPC 00 / CPC 26)',
    marginX,
    18.5
  );

  const todayStr = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date());
  doc.setFontSize(8);
  doc.text(`Gerado em ${todayStr}`, pageWidth - marginX, 12, { align: 'right' });

  y = 36;

  // --- COMPANY & METADATA BLOCK ---
  const { metadata, demonstracoes, resumoExecutivo, indicadores } = analysis;
  const { balanco, dre } = demonstracoes;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  const companyLines = doc.splitTextToSize(sanitizePdfText(metadata.empresa), contentWidth);
  doc.text(companyLines, marginX, y);
  y += companyLines.length * 6;

  const periodoStr = metadata.periodoAnterior
    ? `${metadata.periodoAtual} vs ${metadata.periodoAnterior}`
    : metadata.periodoAtual;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    sanitizePdfText(
      `${metadata.tipoDemonstracao} · Período: ${periodoStr} · Unidade: ${metadata.moedaUnidade}`
    ),
    marginX,
    y
  );
  y += 6;

  // 4 Key Figures Strip
  const boxWidth = contentWidth / 4 - 2.25;
  const kpis = [
    {
      label: 'Ativo Total',
      val: formatCompactCurrency(balanco.ativoTotal.atual, metadata.moedaUnidade),
    },
    {
      label: 'Receita Líquida',
      val: formatCompactCurrency(dre.receitaLiquida.atual, metadata.moedaUnidade),
    },
    {
      label: 'EBIT (Operacional)',
      val: formatCompactCurrency(dre.ebit.atual, metadata.moedaUnidade),
    },
    {
      label: 'Lucro Líquido',
      val: formatCompactCurrency(dre.lucroLiquido.atual, metadata.moedaUnidade),
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (boxWidth + 3);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, boxWidth, 16, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(sanitizePdfText(kpi.label), x + 3, y + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(kpi.val), x + 3, y + 12);
  });

  y += 22;

  // Audit Notes if present
  if (metadata.alertasAuditoria.length > 0) {
    const auditText = sanitizePdfText(
      `Auditoria de Dados: ${metadata.alertasAuditoria.join(' | ')}`
    );
    const auditLines = doc.splitTextToSize(auditText, contentWidth - 6);
    const boxH = auditLines.length * 4 + 5;
    ensureSpace(boxH + 4);
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(253, 230, 138);
    doc.roundedRect(marginX, y, contentWidth, boxH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(146, 64, 14);
    doc.text(auditLines, marginX + 3, y + 4.8);
    y += boxH + 6;
  }

  // --- SECTION 1: RESUMO TÉCNICO EXECUTIVO ---
  drawSectionHeading(
    '1. Resumo Técnico Executivo (Para Não Contadores)',
    'Diagnóstico objetivo da operação, equilíbrio financeiro e veredito gerencial.'
  );

  const paragraphs = [
    {
      title: '01. Saúde Operacional e Eficiência de Margens',
      body: resumoExecutivo.paragrafo1Operacional,
    },
    {
      title: '02. Equilíbrio Financeiro, Liquidez e Endividamento',
      body: resumoExecutivo.paragrafo2Financeiro,
    },
    {
      title: '03. Veredito Gerencial e Prioridade Imediata',
      body: resumoExecutivo.paragrafo3Veredito,
    },
  ];

  paragraphs.forEach((p) => {
    const bodyLines = doc.splitTextToSize(sanitizePdfText(p.body), contentWidth);
    const blockH = 5 + bodyLines.length * 4.3 + 4;
    ensureSpace(blockH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(sanitizePdfText(p.title), marginX, y);
    y += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(bodyLines, marginX, y);
    y += bodyLines.length * 4.3 + 4;
  });

  // Painel de Classificação de Riscos
  ensureSpace(45);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Painel de Classificação de Riscos', marginX, y);
  y += 4;

  const riskRows = [
    { label: 'Risco de Liquidez', data: resumoExecutivo.riscos.liquidez },
    { label: 'Risco Operacional', data: resumoExecutivo.riscos.operacional },
    { label: 'Risco Patrimonial', data: resumoExecutivo.riscos.patrimonial },
    { label: 'Risco de Endividamento', data: resumoExecutivo.riscos.endividamento },
    { label: 'Risco de Rentabilidade', data: resumoExecutivo.riscos.rentabilidade },
  ];

  riskRows.forEach((row) => {
    const justLines = doc.splitTextToSize(sanitizePdfText(row.data.justificativa), contentWidth - 46);
    const rowH = Math.max(8, justLines.length * 3.8 + 4);
    ensureSpace(rowH);

    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(255, 255, 255);
    doc.rect(marginX, y, contentWidth, rowH, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(row.label), marginX + 3, y + 5);

    const [r, g, b] = getRiskRgb(row.data.nivel);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(r, g, b);
    doc.text(sanitizePdfText(row.data.nivel.toUpperCase()), marginX + 3, y + 9.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(71, 85, 105);
    doc.text(justLines, marginX + 44, y + 4.8);

    y += rowH;
  });

  y += 6;

  // Quadro de Conclusão Executiva
  const conclusions = [
    { label: 'Situação Atual', text: resumoExecutivo.conclusaoExecutiva.situacaoAtual },
    { label: 'Principal Problema', text: resumoExecutivo.conclusaoExecutiva.principalProblema },
    { label: 'Principal Risco', text: resumoExecutivo.conclusaoExecutiva.principalRisco },
    { label: 'Prioridade de Correção', text: resumoExecutivo.conclusaoExecutiva.prioridadeCorrecao },
  ];

  ensureSpace(14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Quadro de Conclusão Executiva', marginX, y);
  y += 4;

  conclusions.forEach((item) => {
    const lines = doc.splitTextToSize(sanitizePdfText(item.text), contentWidth - 6);
    const h = lines.length * 4 + 7;
    ensureSpace(h + 2);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.rect(marginX, y, contentWidth, h, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(51, 65, 85);
    doc.text(sanitizePdfText(item.label), marginX + 3, y + 4.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(lines, marginX + 3, y + 8.8);

    y += h + 1.5;
  });

  // --- SECTION 2: INDICADORES FUNDAMENTALISTAS ---
  y += 6;
  drawSectionHeading(
    '2. Indicadores Fundamentalistas e Memória de Cálculo',
    'Índices de Liquidez, Estrutura de Capital e Rentabilidade calculados sobre as demonstrações.'
  );

  const categories: { id: IndicatorCategory; title: string }[] = [
    { id: 'liquidez', title: 'Liquidez & Capital de Giro' },
    { id: 'estrutura', title: 'Estrutura de Capital & Endividamento' },
    { id: 'rentabilidade', title: 'Rentabilidade & Retorno' },
  ];

  const renderIndicatorRow = (ind: FundamentalIndicator) => {
    const interpLines = doc.splitTextToSize(
      sanitizePdfText(ind.interpretacao),
      contentWidth - 6
    );
    const memLines = doc.splitTextToSize(
      sanitizePdfText(`Fórmula: ${ind.formula} | Cálculo: ${ind.memoriaCalculo}`),
      contentWidth - 6
    );
    const rowH = 10 + interpLines.length * 3.8 + memLines.length * 3.6 + 3;
    ensureSpace(rowH + 2);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(marginX, y, contentWidth, rowH, 1.2, 1.2, 'FD');

    // Name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(ind.nome), marginX + 3, y + 5.2);

    // Status
    const [sr, sg, sb] = getStatusRgb(ind.status);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(sr, sg, sb);
    doc.text(sanitizePdfText(ind.status.toUpperCase()), pageWidth - marginX - 3, y + 5.2, {
      align: 'right',
    });

    // Values line
    const currentStr = formatIndicatorValue(
      ind.valorAtual,
      ind.unidade,
      metadata.moedaUnidade
    );
    const prevStr =
      metadata.periodoAnterior && ind.valorAnterior !== null
        ? `   (${metadata.periodoAnterior}: ${formatIndicatorValue(
            ind.valorAnterior,
            ind.unidade,
            metadata.moedaUnidade
          )})`
        : '';

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      sanitizePdfText(`${metadata.periodoAtual}: ${currentStr}${prevStr}`),
      marginX + 3,
      y + 10.2
    );

    // Interpretation
    let textY = y + 14.8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(51, 65, 85);
    doc.text(interpLines, marginX + 3, textY);
    textY += interpLines.length * 3.8 + 1;

    // Formula & Calculation Memory
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(memLines, marginX + 3, textY);

    y += rowH + 2.5;
  };

  categories.forEach((cat) => {
    const items = indicadores.filter((i) => i.categoria === cat.id);
    if (items.length === 0) return;

    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(cat.title), marginX, y);
    y += 4.5;

    items.forEach(renderIndicatorRow);
    y += 3;
  });

  // --- PAGE FOOTERS ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'FinSight Contábil AI · Análise Fundamentalista (Assaf Neto · CPC 00 / CPC 26)',
      marginX,
      pageHeight - 8
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
      align: 'right',
    });
  }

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

  doc.save(`FinSight_${safeSlug || 'Analise'}_${safePeriod || 'Periodo'}.pdf`);
}
