import React from 'react';
import { AlertTriangle, ArrowUpRight, ShieldAlert, TrendingUp } from 'lucide-react';
import type { AttentionPoint, PositiveHighlight } from '../types/financial';

interface TabHighlightsProps {
  positivos: PositiveHighlight[];
  atencao: AttentionPoint[];
}

export const TabHighlights: React.FC<TabHighlightsProps> = ({ positivos, atencao }) => {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      {/* Left Column: Positive Highlights (Value Drivers) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-emerald-200 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Destaques Positivos (Alavancas de Valor)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Linhas do Balanço e DRE com ganho de eficiência, margem ou liquidez.
            </p>
          </div>
          <TrendingUp className="h-5 w-5 shrink-0 text-emerald-600" />
        </div>

        {positivos.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            Nenhum destaque positivo específico foi isolado nas demonstrações enviadas.
          </div>
        ) : (
          <div className="space-y-4">
            {positivos.map((item, idx) => (
              <article
                key={`${item.titulo}-${idx}`}
                className="rounded-xl border border-emerald-200/90 bg-white p-5 shadow-[inset_3px_0_0_0_#059669]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-emerald-700">{item.conta}</span>
                  <span className="font-mono font-medium text-emerald-800 tabular-nums">
                    {item.variacaoTexto}
                  </span>
                </div>

                <h3 className="mt-2 text-base font-semibold text-[#0F172A]">{item.titulo}</h3>

                <div className="mt-2.5 flex items-start gap-1.5 text-xs font-medium text-emerald-800">
                  <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className="tabular-nums">{item.impactoFinanceiro}</span>
                </div>

                <p className="mt-3 border-t border-slate-100 pt-3 text-sm leading-relaxed text-slate-600">
                  {item.analise}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Right Column: Attention Points & Fragilities */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-amber-200 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Pontos de Atenção & Fragilidades
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Anomalias, descasamentos de prazo e pressões financeiras com plano de ação.
            </p>
          </div>
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
        </div>

        {atencao.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            Nenhum ponto crítico ou anomalia relevante identificada.
          </div>
        ) : (
          <div className="space-y-4">
            {atencao.map((item, idx) => {
              const isCritical = item.severidade === 'Crítico';
              return (
                <article
                  key={`${item.titulo}-${idx}`}
                  className={`rounded-xl border bg-white p-5 ${
                    isCritical
                      ? 'border-red-200/90 shadow-[inset_3px_0_0_0_#DC2626]'
                      : 'border-amber-200/90 shadow-[inset_3px_0_0_0_#D97706]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-semibold ${
                          isCritical
                            ? 'border-red-200 bg-red-50 text-red-800'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {isCritical ? (
                          <ShieldAlert className="h-3 w-3 text-red-600" />
                        ) : (
                          <AlertTriangle className="h-3 w-3 text-amber-600" />
                        )}
                        <span>{item.severidade}</span>
                      </span>
                      <span className="font-medium text-slate-600">{item.conta}</span>
                    </div>

                    <span
                      className={`font-mono text-xs font-medium tabular-nums ${
                        isCritical ? 'text-red-700' : 'text-amber-800'
                      }`}
                    >
                      {item.variacaoTexto}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-base font-semibold text-[#0F172A]">{item.titulo}</h3>

                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.analise}</p>

                  <div className="mt-3.5 border-t border-slate-100 pt-3">
                    <p className="text-xs font-semibold text-[#0F172A]">Recomendação Prática</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {item.recomendacao}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
