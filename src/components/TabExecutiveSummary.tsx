import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { ExecutiveSummary, RiskDimension, RiskLevel } from '../types/financial';

interface TabExecutiveSummaryProps {
  summary: ExecutiveSummary;
}

const RISK_STYLE: Record<
  RiskLevel,
  {
    textClass: string;
    bgClass: string;
    borderClass: string;
    icon: React.ReactNode;
  }
> = {
  Baixo: {
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
    icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />,
  },
  Moderado: {
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    icon: <AlertCircle className="h-3.5 w-3.5 text-amber-600" />,
  },
  Elevado: {
    textClass: 'text-orange-800',
    bgClass: 'bg-orange-50',
    borderClass: 'border-orange-200',
    icon: <AlertTriangle className="h-3.5 w-3.5 text-orange-600" />,
  },
  Crítico: {
    textClass: 'text-red-800',
    bgClass: 'bg-red-50',
    borderClass: 'border-red-200',
    icon: <ShieldAlert className="h-3.5 w-3.5 text-red-600" />,
  },
};

export const TabExecutiveSummary: React.FC<TabExecutiveSummaryProps> = ({ summary }) => {
  const riskEntries: { key: string; label: string; data: RiskDimension }[] = [
    { key: 'liquidez', label: 'Risco de Liquidez', data: summary.riscos.liquidez },
    { key: 'operacional', label: 'Risco Operacional', data: summary.riscos.operacional },
    { key: 'patrimonial', label: 'Risco Patrimonial', data: summary.riscos.patrimonial },
    { key: 'endividamento', label: 'Risco de Endividamento', data: summary.riscos.endividamento },
    { key: 'rentabilidade', label: 'Risco de Rentabilidade', data: summary.riscos.rentabilidade },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 3-Paragraph Executive Diagnosis */}
        <article className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 lg:col-span-7">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Diagnóstico Executivo em 3 Parágrafos
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Leitura gerencial objetiva da performance operacional, equilíbrio financeiro e geração
              de valor.
            </p>
          </div>

          <div className="mt-6 space-y-6">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                01. Saúde Operacional e Eficiência de Margens
              </h3>
              <p className="text-[15px] leading-relaxed text-[#0F172A]">
                {summary.paragrafo1Operacional}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-5 space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                02. Equilíbrio Financeiro, Liquidez e Endividamento
              </h3>
              <p className="text-[15px] leading-relaxed text-[#0F172A]">
                {summary.paragrafo2Financeiro}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-5 space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                03. Veredito Gerencial e Prioridade Imediata
              </h3>
              <p className="text-[15px] leading-relaxed text-[#0F172A]">
                {summary.paragrafo3Veredito}
              </p>
            </div>
          </div>
        </article>

        {/* Risk Classification Panel */}
        <aside className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Painel de Classificação de Riscos
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Avaliação nas 5 dimensões fundamentalistas (Baixo, Moderado, Elevado ou Crítico).
            </p>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {riskEntries.map((item) => {
              const style = RISK_STYLE[item.data.nivel] ?? RISK_STYLE.Moderado;
              return (
                <div key={item.key} className="py-3.5 first:pt-1 last:pb-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#0F172A]">{item.label}</span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap shrink-0 ${style.bgClass} ${style.borderClass} ${style.textClass}`}
                    >
                      {style.icon}
                      <span>{item.data.nivel}</span>
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {item.data.justificativa}
                  </p>
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Executive Conclusion Grid */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Quadro de Conclusão Executiva</h2>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-100 md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="space-y-5 p-6">
            <div>
              <p className="text-xs font-semibold text-slate-500">Situação Atual</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#0F172A]">
                {summary.conclusaoExecutiva.situacaoAtual}
              </p>
            </div>
            <div className="border-t border-slate-100 pt-5">
              <p className="text-xs font-semibold text-amber-700">Principal Problema</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#0F172A]">
                {summary.conclusaoExecutiva.principalProblema}
              </p>
            </div>
          </div>

          <div className="space-y-5 p-6">
            <div>
              <p className="text-xs font-semibold text-red-700">Principal Risco</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#0F172A]">
                {summary.conclusaoExecutiva.principalRisco}
              </p>
            </div>
            <div className="border-t border-slate-100 pt-5">
              <p className="text-xs font-semibold text-emerald-700">Prioridade de Correção</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#0F172A]">
                {summary.conclusaoExecutiva.prioridadeCorrecao}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
