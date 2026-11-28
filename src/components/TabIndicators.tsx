import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
} from 'lucide-react';
import type {
  FundamentalIndicator,
  IndicatorCategory,
  IndicatorStatus,
} from '../types/financial';
import { formatIndicatorValue } from '../utils/formatters';

interface TabIndicatorsProps {
  indicadores: FundamentalIndicator[];
  moedaUnidade: string;
  periodoAtual: string;
  periodoAnterior: string | null;
}

const CATEGORY_META: {
  id: IndicatorCategory;
  title: string;
  subtitle: string;
}[] = [
  {
    id: 'liquidez',
    title: 'Liquidez & Capital de Giro',
    subtitle: 'Capacidade de pagamento de curto prazo e folga financeira operacional.',
  },
  {
    id: 'estrutura',
    title: 'Estrutura de Capital & Endividamento',
    subtitle: 'Proporção entre capital próprio e de terceiros, imobilização e perfil de prazos.',
  },
  {
    id: 'rentabilidade',
    title: 'Rentabilidade & Retorno',
    subtitle: 'Eficiência operacional, conversão em lucro líquido e retorno sobre ativos e patrimônio.',
  },
];

const STATUS_STYLE: Record<
  IndicatorStatus,
  {
    badgeBg: string;
    badgeBorder: string;
    badgeText: string;
    icon: React.ReactNode;
  }
> = {
  Saudável: {
    badgeBg: 'bg-emerald-50',
    badgeBorder: 'border-emerald-200',
    badgeText: 'text-emerald-800',
    icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />,
  },
  Atenção: {
    badgeBg: 'bg-amber-50',
    badgeBorder: 'border-amber-200',
    badgeText: 'text-amber-800',
    icon: <AlertCircle className="h-3.5 w-3.5 text-amber-600" />,
  },
  Crítico: {
    badgeBg: 'bg-red-50',
    badgeBorder: 'border-red-200',
    badgeText: 'text-red-800',
    icon: <AlertTriangle className="h-3.5 w-3.5 text-red-600" />,
  },
  Indisponível: {
    badgeBg: 'bg-slate-100',
    badgeBorder: 'border-slate-200',
    badgeText: 'text-slate-600',
    icon: <HelpCircle className="h-3.5 w-3.5 text-slate-500" />,
  },
};

export const TabIndicators: React.FC<TabIndicatorsProps> = ({
  indicadores,
  moedaUnidade,
  periodoAtual,
  periodoAnterior,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleMemory = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-10">
      {CATEGORY_META.map((cat) => {
        const items = indicadores.filter((ind) => ind.categoria === cat.id);
        if (items.length === 0) return null;

        return (
          <section key={cat.id} className="space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-lg font-semibold text-[#0F172A]">{cat.title}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{cat.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {items.map((indicator) => {
                const style = STATUS_STYLE[indicator.status] ?? STATUS_STYLE.Indisponível;
                const isOpen = !!expandedIds[indicator.id];

                return (
                  <article
                    key={indicator.id}
                    className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-slate-300"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold leading-snug text-[#0F172A]">
                          {indicator.nome}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${style.badgeBg} ${style.badgeBorder} ${style.badgeText}`}
                        >
                          {style.icon}
                          <span>{indicator.status}</span>
                        </span>
                      </div>

                      <div className="mt-4 flex items-baseline justify-between gap-2">
                        <span
                          className={`font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                            indicator.valorAtual === null ? 'text-slate-400' : 'text-[#0F172A]'
                          }`}
                        >
                          {formatIndicatorValue(
                            indicator.valorAtual,
                            indicator.unidade,
                            moedaUnidade
                          )}
                        </span>

                        {periodoAnterior && indicator.valorAnterior !== null && (
                          <span className="font-mono text-xs text-slate-500 tabular-nums">
                            {periodoAnterior}:{' '}
                            {formatIndicatorValue(
                              indicator.valorAnterior,
                              indicator.unidade,
                              moedaUnidade
                            )}
                          </span>
                        )}
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-slate-600">
                        {indicator.interpretacao}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => toggleMemory(indicator.id)}
                        aria-expanded={isOpen}
                        className="inline-flex w-full items-center justify-between text-xs font-medium text-slate-600 transition-colors hover:text-[#0F172A]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Calculator className="h-3.5 w-3.5 text-slate-400" />
                          <span>Ver memória de cálculo</span>
                        </span>
                        {isOpen ? (
                          <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="mt-2.5 space-y-2 border-t border-dashed border-slate-200 pt-2.5 text-[11px]">
                          <div>
                            <span className="font-semibold text-slate-500">Fórmula: </span>
                            <span className="font-mono text-[#0F172A]">{indicator.formula}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-slate-500">
                              Substituição ({periodoAtual}):{' '}
                            </span>
                            <span className="font-mono text-slate-700 tabular-nums">
                              {indicator.memoriaCalculo}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};
