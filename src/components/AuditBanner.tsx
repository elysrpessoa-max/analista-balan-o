import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileDown,
  FileSpreadsheet,
  Table2,
} from 'lucide-react';
import type { FinancialAnalysisResult, StatementLine } from '../types/financial';
import { formatCompactCurrency, formatPercent, formatStatementNumber } from '../utils/formatters';
import { exportAnalysisToPdf } from '../utils/pdfExport';
import { exportAnalysisToExcel } from '../utils/excelExport';

interface AuditBannerProps {
  analysis: FinancialAnalysisResult;
}

export const AuditBanner: React.FC<AuditBannerProps> = ({ analysis }) => {
  const [showStatements, setShowStatements] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const { metadata, demonstracoes } = analysis;

  const handleExportPdf = () => {
    setIsExportingPdf(true);
    try {
      exportAnalysisToPdf(analysis);
    } finally {
      setTimeout(() => setIsExportingPdf(false), 400);
    }
  };

  const handleExportExcel = () => {
    setIsExportingExcel(true);
    try {
      exportAnalysisToExcel(analysis);
    } finally {
      setTimeout(() => setIsExportingExcel(false), 400);
    }
  };
  const { balanco, dre } = demonstracoes;

  const hasAlerts = metadata.alertasAuditoria.some(
    (a) =>
      a.toLowerCase().includes('ausent') ||
      a.toLowerCase().includes('não encontrad') ||
      a.toLowerCase().includes('limitaç') ||
      a.toLowerCase().includes('null') ||
      a.toLowerCase().includes('indispon')
  );

  const balanceRows: { label: string; line: StatementLine }[] = [
    { label: 'Ativo Total', line: balanco.ativoTotal },
    { label: 'Ativo Circulante (AC)', line: balanco.ativoCirculante },
    { label: '  Disponível (Caixa e Equivalentes)', line: balanco.disponivel },
    { label: '  Clientes / Contas a Receber', line: balanco.clientes },
    { label: '  Estoques', line: balanco.estoques },
    { label: 'Ativo Não Circulante (ANC)', line: balanco.ativoNaoCirculante },
    { label: '  Imobilizado Líquido', line: balanco.imobilizado },
    { label: 'Passivo Circulante (PC)', line: balanco.passivoCirculante },
    { label: 'Passivo Não Circulante (PNC)', line: balanco.passivoNaoCirculante },
    { label: 'Dívida Onerosa Bruta (CP + LP)', line: balanco.dividaOnerosaBruta },
    { label: 'Patrimônio Líquido (PL)', line: balanco.patrimonioLiquido },
  ];

  const dreRows: { label: string; line: StatementLine }[] = [
    { label: 'Receita Operacional Líquida', line: dre.receitaLiquida },
    { label: 'Custos (CPV / CMV / CSP)', line: dre.custosCmv },
    { label: 'Lucro Bruto', line: dre.lucroBruto },
    { label: 'Despesas Operacionais', line: dre.despesasOperacionais },
    { label: 'EBIT (Resultado Operacional)', line: dre.ebit },
    { label: 'Depreciação & Amortização', line: dre.depreciacaoAmortizacao },
    { label: 'Despesa Financeira Bruta', line: dre.despesaFinanceiraBruta },
    { label: 'Resultado Financeiro Líquido', line: dre.resultadoFinanceiro },
    { label: 'Lucro Líquido do Exercício', line: dre.lucroLiquido },
  ];

  return (
    <section
      aria-label="Conferência de Dados Extraídos"
      className="border-b border-[#E2E8F0] bg-white"
    >
      <div className="mx-auto max-w-[1200px] px-6 py-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-500">
              <span>{metadata.tipoDemonstracao}</span>
              <span aria-hidden="true">·</span>
              <span>
                Período: {metadata.periodoAtual}
                {metadata.periodoAnterior ? ` vs ${metadata.periodoAnterior}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>Unidade: {metadata.moedaUnidade}</span>
              {metadata.fonteArquivo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="max-w-[240px] truncate font-mono text-[11px] text-slate-400">
                    {metadata.fonteArquivo}
                  </span>
                </>
              )}
              {metadata.provedorIA && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-600">{metadata.provedorIA}</span>
                </>
              )}
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-[#0F172A] sm:text-2xl">
              {metadata.empresa}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExportingExcel}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-white" />
              <span>{isExportingExcel ? 'Gerando Excel...' : 'Exportar Excel (.xlsx)'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <FileDown className="h-3.5 w-3.5 text-[#0F172A]" />
              <span>{isExportingPdf ? 'Gerando PDF...' : 'Exportar PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowStatements((prev) => !prev)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Table2 className="h-3.5 w-3.5 text-slate-600" />
              <span>Conferir BP & DRE (AH/AV)</span>
              {showStatements ? (
                <ChevronUp className="h-3.5 w-3.5 text-slate-500" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
              )}
            </button>
          </div>
        </div>

        {/* 4 Key Extracted Baseline Figures */}
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Ativo Total</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-base font-semibold text-[#0F172A] tabular-nums sm:text-lg">
                {formatCompactCurrency(balanco.ativoTotal.atual, metadata.moedaUnidade)}
              </span>
              {balanco.ativoTotal.ahPercent !== null && (
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    balanco.ativoTotal.ahPercent >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatPercent(balanco.ativoTotal.ahPercent, true)}
                </span>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Receita Líquida</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-base font-semibold text-[#0F172A] tabular-nums sm:text-lg">
                {formatCompactCurrency(dre.receitaLiquida.atual, metadata.moedaUnidade)}
              </span>
              {dre.receitaLiquida.ahPercent !== null && (
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    dre.receitaLiquida.ahPercent >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatPercent(dre.receitaLiquida.ahPercent, true)}
                </span>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">EBIT (Operacional)</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-base font-semibold text-[#0F172A] tabular-nums sm:text-lg">
                {formatCompactCurrency(dre.ebit.atual, metadata.moedaUnidade)}
              </span>
              {dre.ebit.ahPercent !== null && (
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    dre.ebit.ahPercent >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatPercent(dre.ebit.ahPercent, true)}
                </span>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Lucro Líquido</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                className={`font-mono text-base font-semibold tabular-nums sm:text-lg ${
                  (dre.lucroLiquido.atual ?? 0) < 0 ? 'text-red-700' : 'text-[#0F172A]'
                }`}
              >
                {formatCompactCurrency(dre.lucroLiquido.atual, metadata.moedaUnidade)}
              </span>
              {dre.lucroLiquido.ahPercent !== null && (
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    dre.lucroLiquido.ahPercent >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatPercent(dre.lucroLiquido.ahPercent, true)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Seamless Fallback Notice */}
        {metadata.fallbackUsado && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div>
              <span className="font-semibold">
                Continuidade via IA Secundária ({metadata.provedorIA}):
              </span>{' '}
              <span>
                {metadata.motivoFallback
                  ? `A análise foi concluída automaticamente pelo fallback configurado após resposta instável do motor principal (${metadata.motivoFallback}).`
                  : 'A análise foi executada diretamente pelo modelo secundário configurado no OpenRouter.'}
              </span>
            </div>
          </div>
        )}

        {/* Audit Alerts */}
        {metadata.alertasAuditoria.length > 0 && (
          <div
            className={`mt-4 flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
              hasAlerts
                ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                : 'border-slate-200 bg-[#F8FAFC] text-slate-700'
            }`}
          >
            {hasAlerts ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <div className="space-y-0.5">
              <span className="font-semibold">
                {hasAlerts ? 'Auditoria de Dados e Limitações:' : 'Conferência de Auditoria:'}
              </span>{' '}
              <span>{metadata.alertasAuditoria.join(' · ')}</span>
            </div>
          </div>
        )}

        {/* Collapsible Extracted BP & DRE Table */}
        {showStatements && (
          <div className="mt-5 grid grid-cols-1 gap-6 border-t border-slate-200 pt-5 lg:grid-cols-2">
            <StatementMiniTable
              title="Balanço Patrimonial — Saldos Principais"
              unit={metadata.moedaUnidade}
              currentLabel={metadata.periodoAtual}
              prevLabel={metadata.periodoAnterior}
              rows={balanceRows}
            />
            <StatementMiniTable
              title="Demonstração do Resultado (DRE)"
              unit={metadata.moedaUnidade}
              currentLabel={metadata.periodoAtual}
              prevLabel={metadata.periodoAnterior}
              rows={dreRows}
            />
          </div>
        )}
      </div>
    </section>
  );
};

interface StatementMiniTableProps {
  title: string;
  unit: string;
  currentLabel: string;
  prevLabel: string | null;
  rows: { label: string; line: StatementLine }[];
}

const StatementMiniTable: React.FC<StatementMiniTableProps> = ({
  title,
  unit,
  currentLabel,
  prevLabel,
  rows,
}) => {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 bg-[#F8FAFC] px-4 py-2.5">
        <h3 className="text-xs font-semibold text-[#0F172A]">{title}</h3>
        <span className="text-[11px] font-medium text-slate-500">{unit}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
              <th className="px-4 py-2">Conta</th>
              <th className="px-3 py-2 text-right font-mono">{currentLabel}</th>
              <th className="px-3 py-2 text-right font-mono">AV%</th>
              {prevLabel && <th className="px-3 py-2 text-right font-mono">{prevLabel}</th>}
              {prevLabel && <th className="px-4 py-2 text-right font-mono">AH%</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ label, line }) => {
              const isSub = label.startsWith('  ');
              return (
                <tr key={label} className="hover:bg-slate-50/70">
                  <td
                    className={`px-4 py-2 ${
                      isSub ? 'pl-7 text-slate-600' : 'font-medium text-[#0F172A]'
                    }`}
                  >
                    {label.trim()}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-[#0F172A] tabular-nums">
                    {formatStatementNumber(line.atual)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-500 tabular-nums">
                    {formatPercent(line.avAtualPercent)}
                  </td>
                  {prevLabel && (
                    <td className="px-3 py-2 text-right font-mono text-slate-600 tabular-nums">
                      {formatStatementNumber(line.anterior)}
                    </td>
                  )}
                  {prevLabel && (
                    <td
                      className={`px-4 py-2 text-right font-mono tabular-nums ${
                        line.ahPercent === null
                          ? 'text-slate-400'
                          : line.ahPercent >= 0
                            ? 'text-emerald-700'
                            : 'text-red-700'
                      }`}
                    >
                      {formatPercent(line.ahPercent, true)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
