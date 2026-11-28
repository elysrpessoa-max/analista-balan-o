import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { FinancialAnalysisResult } from '../types/financial';
import {
  formatCompactCurrency,
  formatMultiple,
  formatPercent,
  formatStatementNumber,
} from '../utils/formatters';

interface TabSimulatorProps {
  analysis: FinancialAnalysisResult;
}

interface WaterfallStep {
  label: string;
  value: number;
  start: number;
  end: number;
  kind: 'total' | 'positive' | 'negative';
}

export const TabSimulator: React.FC<TabSimulatorProps> = ({ analysis }) => {
  const { demonstracoes, metadata } = analysis;
  const { balanco, dre } = demonstracoes;
  const unit = metadata.moedaUnidade;

  // Controls state
  const [revenueDeltaPct, setRevenueDeltaPct] = useState<number>(0);
  const [variableCostPct, setVariableCostPct] = useState<number>(65);
  const [fixedInflationPct, setFixedInflationPct] = useState<number>(0);
  const [rateShockPp, setRateShockPp] = useState<number>(0);
  const [debtDeltaInput, setDebtDeltaInput] = useState<string>('0');
  const [hoveredStepIdx, setHoveredStepIdx] = useState<number | null>(null);

  const debtDelta = useMemo(() => {
    const cleaned = debtDeltaInput.replace(',', '.').trim();
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }, [debtDeltaInput]);

  // Base year extracted parameters
  const base = useMemo(() => {
    const revenue = dre.receitaLiquida.atual ?? 0;
    const cogs = Math.abs(dre.custosCmv.atual ?? 0);
    const opex = Math.abs(dre.despesasOperacionais.atual ?? 0);
    const ebit = dre.ebit.atual ?? revenue - cogs - opex;
    const totalCosts = Math.max(0, revenue - ebit);
    const da = dre.depreciacaoAmortizacao.atual !== null ? Math.abs(dre.depreciacaoAmortizacao.atual) : null;
    const ebitda = da !== null ? ebit + da : null;

    const finResult = dre.resultadoFinanceiro.atual ?? 0;
    const finExpense =
      dre.despesaFinanceiraBruta.atual !== null
        ? Math.abs(dre.despesaFinanceiraBruta.atual)
        : finResult < 0
          ? Math.abs(finResult)
          : 0;
    const finIncome = Math.max(0, finResult + finExpense);

    const preTax = ebit + finResult;
    const netIncome = dre.lucroLiquido.atual ?? preTax;
    const taxes = preTax - netIncome;
    const effectiveTaxRate =
      preTax > 0 && taxes >= 0 && taxes / preTax <= 0.45 ? taxes / preTax : 0.34;

    const hasGrossDebt = balanco.dividaOnerosaBruta.atual !== null;
    const grossDebt = hasGrossDebt ? Math.max(0, balanco.dividaOnerosaBruta.atual ?? 0) : 0;
    const cash = Math.max(0, balanco.disponivel.atual ?? 0);
    const impliedDebtRate =
      grossDebt > 0 && finExpense > 0 ? finExpense / grossDebt : 0.135; // 13,5% fallback CDI+spread

    const netMargin = revenue > 0 ? (netIncome / revenue) * 100 : null;
    const interestCoverage = finExpense > 0 ? ebit / finExpense : null;
    const netDebt = grossDebt - cash;
    const netDebtToEbit = ebit > 0 && hasGrossDebt ? netDebt / ebit : null;

    return {
      revenue,
      ebit,
      ebitda,
      da,
      totalCosts,
      finExpense,
      finIncome,
      finResult,
      netIncome,
      taxes,
      effectiveTaxRate,
      grossDebt,
      hasGrossDebt,
      cash,
      impliedDebtRate,
      netMargin,
      interestCoverage,
      netDebt,
      netDebtToEbit,
    };
  }, [balanco, dre]);

  // Deterministic projected calculations
  const sim = useMemo(() => {
    const projectedRevenue = base.revenue * (1 + revenueDeltaPct / 100);
    const varShare = variableCostPct / 100;
    const fixShare = 1 - varShare;

    const projectedVarCosts = base.totalCosts * varShare * (1 + revenueDeltaPct / 100);
    const projectedFixCosts = base.totalCosts * fixShare * (1 + fixedInflationPct / 100);
    const projectedTotalCosts = projectedVarCosts + projectedFixCosts;

    const projectedEbit = projectedRevenue - projectedTotalCosts;
    const projectedEbitda = base.da !== null ? projectedEbit + base.da : null;

    const projectedGrossDebt = Math.max(0, base.grossDebt + debtDelta);

    let projectedFinExpense: number;
    if (base.hasGrossDebt && base.grossDebt > 0) {
      const shockedRate = Math.max(0, base.impliedDebtRate + rateShockPp / 100);
      projectedFinExpense = projectedGrossDebt * shockedRate;
    } else {
      // No gross debt reported: apply CDI shock on existing finExpense + new debt if any
      const baseRate = 0.135;
      const shockedRate = Math.max(0, baseRate + rateShockPp / 100);
      const existingShockFactor = baseRate > 0 ? shockedRate / baseRate : 1;
      projectedFinExpense =
        base.finExpense * existingShockFactor + Math.max(0, debtDelta) * shockedRate;
    }

    const projectedFinResult = base.finIncome - projectedFinExpense;
    const projectedPreTax = projectedEbit + projectedFinResult;
    const projectedTaxes = projectedPreTax > 0 ? projectedPreTax * base.effectiveTaxRate : 0;
    const projectedNetIncome = projectedPreTax - projectedTaxes;

    const projectedNetMargin =
      projectedRevenue > 0 ? (projectedNetIncome / projectedRevenue) * 100 : null;
    const projectedInterestCoverage =
      projectedFinExpense > 0 ? projectedEbit / projectedFinExpense : null;
    const projectedNetDebt = projectedGrossDebt - base.cash;
    const projectedNetDebtToEbit =
      projectedEbit > 0 && (base.hasGrossDebt || debtDelta !== 0)
        ? projectedNetDebt / projectedEbit
        : null;

    // Exact waterfall bridge from baseNetIncome to projectedNetIncome
    const deltaRevenue = projectedRevenue - base.revenue;
    const deltaCosts = -(projectedTotalCosts - base.totalCosts);
    const deltaFin = -(projectedFinExpense - base.finExpense);
    const deltaTaxes = -(projectedTaxes - base.taxes);

    const s1 = base.netIncome + deltaRevenue;
    const s2 = s1 + deltaCosts;
    const s3 = s2 + deltaFin;
    const s4 = s3 + deltaTaxes;

    const waterfall: WaterfallStep[] = [
      {
        label: 'Lucro Base',
        value: base.netIncome,
        start: 0,
        end: base.netIncome,
        kind: 'total',
      },
      {
        label: 'Δ Receita',
        value: deltaRevenue,
        start: base.netIncome,
        end: s1,
        kind: deltaRevenue >= 0 ? 'positive' : 'negative',
      },
      {
        label: 'Δ Custos/Desp.',
        value: deltaCosts,
        start: s1,
        end: s2,
        kind: deltaCosts >= 0 ? 'positive' : 'negative',
      },
      {
        label: 'Δ Juros/Dívida',
        value: deltaFin,
        start: s2,
        end: s3,
        kind: deltaFin >= 0 ? 'positive' : 'negative',
      },
      {
        label: 'Δ IR/CSLL',
        value: deltaTaxes,
        start: s3,
        end: s4,
        kind: deltaTaxes >= 0 ? 'positive' : 'negative',
      },
      {
        label: 'Lucro Projetado',
        value: projectedNetIncome,
        start: 0,
        end: projectedNetIncome,
        kind: 'total',
      },
    ];

    const isNegativeNetIncome = projectedNetIncome < 0;
    const isLowCoverage =
      projectedInterestCoverage !== null && projectedInterestCoverage < 1.5;
    const isNegativeEbit = projectedEbit <= 0;

    return {
      projectedRevenue,
      projectedEbit,
      projectedEbitda,
      projectedFinExpense,
      projectedNetIncome,
      projectedNetMargin,
      projectedGrossDebt,
      projectedNetDebt,
      projectedInterestCoverage,
      projectedNetDebtToEbit,
      waterfall,
      isNegativeNetIncome,
      isLowCoverage,
      isNegativeEbit,
      hasCriticalAlert: isNegativeNetIncome || isLowCoverage || isNegativeEbit,
    };
  }, [base, revenueDeltaPct, variableCostPct, fixedInflationPct, rateShockPp, debtDelta]);

  const applyPreset = (type: 'reset' | 'stress' | 'growth') => {
    if (type === 'reset') {
      setRevenueDeltaPct(0);
      setVariableCostPct(65);
      setFixedInflationPct(0);
      setRateShockPp(0);
      setDebtDeltaInput('0');
    } else if (type === 'stress') {
      setRevenueDeltaPct(-15);
      setVariableCostPct(60);
      setFixedInflationPct(8);
      setRateShockPp(4);
      setDebtDeltaInput(
        base.grossDebt > 0 ? String(Math.round(base.grossDebt * 0.15)) : '0'
      );
    } else {
      setRevenueDeltaPct(20);
      setVariableCostPct(65);
      setFixedInflationPct(4.5);
      setRateShockPp(-1.5);
      setDebtDeltaInput(
        base.grossDebt > 0 ? String(-Math.round(base.grossDebt * 0.2)) : '0'
      );
    }
  };

  if (!dre.receitaLiquida.atual) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        A demonstração enviada não possui Receita Líquida extraída para servir de Ano Base ao
        simulador determinístico.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Presets & Context Strip */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white px-6 py-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">
            Simulador de Sensibilidade & Projeções Financeiras
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Cálculo determinístico instantâneo sobre o Ano Base ({metadata.periodoAtual} ·{' '}
            {unit} · Alíquota efetiva IR/CSLL de {(base.effectiveTaxRate * 100).toFixed(1)}%).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => applyPreset('stress')}
            className="min-h-[36px] rounded-lg border border-red-200 bg-red-50/70 px-3 py-1.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100 whitespace-nowrap shrink-0"
          >
            Estresse (-15% Rec. / +4 p.p. Juros)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('growth')}
            className="min-h-[36px] rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap shrink-0"
          >
            Expansão (+20% Rec. / -20% Dívida)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('reset')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Zerar Premissas</span>
          </button>
        </div>
      </div>

      {!base.hasGrossDebt && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            A conta Dívida Onerosa Bruta não estava explicitada na demonstração extraída. O choque
            na taxa de juros incide sobre a despesa financeira base e eventual captação informada no
            campo de dívida.
          </span>
        </div>
      )}

      {/* Main Split: Left Controls (5 cols), Right Outputs (7 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls Column */}
        <section className="space-y-6 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-semibold text-[#0F172A]">Premissas Configuráveis</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Ajuste os parâmetros operacionais e financeiros para testar a resiliência da empresa.
            </p>
          </div>

          {/* Control 1: Revenue Delta */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sim-revenue" className="text-xs font-semibold text-[#0F172A]">
                1. Variação na Receita Líquida
              </label>
              <span
                className={`font-mono text-sm font-semibold tabular-nums ${
                  revenueDeltaPct > 0
                    ? 'text-emerald-700'
                    : revenueDeltaPct < 0
                      ? 'text-red-700'
                      : 'text-[#0F172A]'
                }`}
              >
                {formatPercent(revenueDeltaPct, true)}
              </span>
            </div>
            <input
              id="sim-revenue"
              type="range"
              min={-30}
              max={50}
              step={0.5}
              value={revenueDeltaPct}
              onChange={(e) => setRevenueDeltaPct(Number(e.target.value))}
              className="finsight-slider w-full"
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-400">
              <span>-30%</span>
              <span>0%</span>
              <span>+50%</span>
            </div>
          </div>

          {/* Control 2: Cost Elasticity & Fixed Inflation */}
          <div className="space-y-4 border-t border-slate-100 pt-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sim-variable-share" className="text-xs font-semibold text-[#0F172A]">
                  2a. Parcela de Custos e Despesas Variáveis
                </label>
                <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                  {variableCostPct}% var. / {100 - variableCostPct}% fixo
                </span>
              </div>
              <input
                id="sim-variable-share"
                type="range"
                min={0}
                max={100}
                step={5}
                value={variableCostPct}
                onChange={(e) => setVariableCostPct(Number(e.target.value))}
                className="finsight-slider w-full"
              />
              <p className="text-[11px] text-slate-500">
                Custos variáveis acompanham a variação da receita; custos fixos sofrem apenas a
                inflação abaixo.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sim-fixed-inflation" className="text-xs font-semibold text-[#0F172A]">
                  2b. Inflação sobre Custos e Despesas Fixas
                </label>
                <span
                  className={`font-mono text-sm font-semibold tabular-nums ${
                    fixedInflationPct > 0 ? 'text-amber-700' : 'text-[#0F172A]'
                  }`}
                >
                  {formatPercent(fixedInflationPct, true)}
                </span>
              </div>
              <input
                id="sim-fixed-inflation"
                type="range"
                min={0}
                max={20}
                step={0.5}
                value={fixedInflationPct}
                onChange={(e) => setFixedInflationPct(Number(e.target.value))}
                className="finsight-slider w-full"
              />
              <div className="flex justify-between font-mono text-[11px] text-slate-400">
                <span>0%</span>
                <span>+10%</span>
                <span>+20%</span>
              </div>
            </div>
          </div>

          {/* Control 3: Interest Rate Curve Shock */}
          <div className="space-y-2.5 border-t border-slate-100 pt-5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sim-rate-shock" className="text-xs font-semibold text-[#0F172A]">
                3. Curva de Juros (Choque na Taxa Básica / CDI)
              </label>
              <span
                className={`font-mono text-sm font-semibold tabular-nums ${
                  rateShockPp > 0
                    ? 'text-red-700'
                    : rateShockPp < 0
                      ? 'text-emerald-700'
                      : 'text-[#0F172A]'
                }`}
              >
                {rateShockPp > 0 ? '+' : ''}
                {rateShockPp.toFixed(2).replace('.', ',')} p.p.
              </span>
            </div>
            <input
              id="sim-rate-shock"
              type="range"
              min={-4}
              max={6}
              step={0.25}
              value={rateShockPp}
              onChange={(e) => setRateShockPp(Number(e.target.value))}
              className="finsight-slider w-full"
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-400">
              <span>-4,0 p.p.</span>
              <span>0,0 p.p.</span>
              <span>+6,0 p.p.</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Custo implícito atual da dívida:{' '}
              <span className="font-mono font-medium text-slate-700">
                {(base.impliedDebtRate * 100).toFixed(1).replace('.', ',')}% a.a.
              </span>{' '}
              → Projetado:{' '}
              <span className="font-mono font-medium text-[#0F172A]">
                {Math.max(0, base.impliedDebtRate * 100 + rateShockPp)
                  .toFixed(1)
                  .replace('.', ',')}
                % a.a.
              </span>
            </p>
          </div>

          {/* Control 4: Debt Amortization or New Borrowing */}
          <div className="space-y-2.5 border-t border-slate-100 pt-5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sim-debt-delta" className="text-xs font-semibold text-[#0F172A]">
                4. Amortização (-) ou Nova Dívida (+) ({unit})
              </label>
              {base.hasGrossDebt && (
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  Base: {formatStatementNumber(base.grossDebt)}
                </span>
              )}
            </div>
            <input
              id="sim-debt-delta"
              type="number"
              value={debtDeltaInput}
              onChange={(e) => setDebtDeltaInput(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-[#0F172A] tabular-nums focus:border-[#0F172A] focus:outline-none"
              placeholder="0"
            />
            {base.grossDebt > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDebtDeltaInput(String(-Math.round(base.grossDebt * 0.25)))}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Amortizar 25%
                </button>
                <button
                  type="button"
                  onClick={() => setDebtDeltaInput('0')}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Manter
                </button>
                <button
                  type="button"
                  onClick={() => setDebtDeltaInput(String(Math.round(base.grossDebt * 0.25)))}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Captar +25%
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Dynamic Outputs, Thermometer, and Visual Chart */}
        <div className="space-y-6 lg:col-span-7">
          {/* Comparative Cards: Base vs Projected */}
          <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            <ComparisonMetricCard
              label="Receita Líquida"
              baseVal={base.revenue}
              projVal={sim.projectedRevenue}
              unit={unit}
              higherIsBetter
            />
            <ComparisonMetricCard
              label={sim.projectedEbitda !== null ? 'EBIT (Operacional)' : 'EBIT Projetado'}
              baseVal={base.ebit}
              projVal={sim.projectedEbit}
              unit={unit}
              subInfo={
                sim.projectedEbitda !== null
                  ? `EBITDA Proj.: ${formatCompactCurrency(sim.projectedEbitda, unit)}`
                  : undefined
              }
              higherIsBetter
            />
            <ComparisonMetricCard
              label="Despesa Financeira"
              baseVal={base.finExpense}
              projVal={sim.projectedFinExpense}
              unit={unit}
              higherIsBetter={false}
            />
            <ComparisonMetricCard
              label="Lucro Líquido"
              baseVal={base.netIncome}
              projVal={sim.projectedNetIncome}
              unit={unit}
              higherIsBetter
            />
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 sm:col-span-2 xl:col-span-2">
              <p className="text-xs font-medium text-slate-500">Margem Líquida Projetada</p>
              <div className="mt-2 flex items-baseline justify-between gap-4">
                <div className="flex items-baseline gap-2.5">
                  <span
                    className={`font-mono text-2xl font-semibold tabular-nums ${
                      (sim.projectedNetMargin ?? 0) < 0 ? 'text-red-700' : 'text-[#0F172A]'
                    }`}
                  >
                    {formatPercent(sim.projectedNetMargin)}
                  </span>
                  {base.netMargin !== null && sim.projectedNetMargin !== null && (
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        sim.projectedNetMargin - base.netMargin >= 0
                          ? 'text-emerald-700'
                          : 'text-red-700'
                      }`}
                    >
                      {sim.projectedNetMargin - base.netMargin >= 0 ? '+' : ''}
                      {(sim.projectedNetMargin - base.netMargin).toFixed(1).replace('.', ',')} p.p.
                    </span>
                  )}
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  Base: {formatPercent(base.netMargin)}
                </span>
              </div>
            </div>
          </section>

          {/* Debt Risk Thermometer */}
          <section
            className={`rounded-xl border p-5 ${
              sim.hasCriticalAlert
                ? 'border-red-300 bg-red-50/50'
                : 'border-[#E2E8F0] bg-white'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {sim.hasCriticalAlert ? (
                  <AlertOctagon className="h-5 w-5 text-red-600" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                )}
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Termômetro de Risco de Endividamento
                </h3>
              </div>

              <span
                className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
                  sim.hasCriticalAlert
                    ? 'border-red-200 bg-red-100 text-red-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                {sim.hasCriticalAlert ? 'Alerta de Solvência / Rentabilidade' : 'Cobertura Saudável'}
              </span>
            </div>

            {sim.hasCriticalAlert && (
              <div className="mt-3 rounded-lg border border-red-200 bg-white px-3.5 py-2.5 text-xs text-red-800">
                <span className="font-semibold">Sinalização Crítica: </span>
                {[
                  sim.isNegativeNetIncome
                    ? 'o cenário projetado leva a companhia a Prejuízo Líquido'
                    : null,
                  sim.isLowCoverage
                    ? `Índice de Cobertura de Juros caiu para ${formatMultiple(
                        sim.projectedInterestCoverage
                      )} (abaixo do limite prudencial de 1,50x)`
                    : null,
                  sim.isNegativeEbit ? 'EBIT operacional tornou-se negativo ou nulo' : null,
                ]
                  .filter(Boolean)
                  .join('; ')}
                .
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">
                    Cobertura de Juros (EBIT / Desp. Fin.)
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">Meta ≥ 1,50x</span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span
                    className={`font-mono text-xl font-semibold tabular-nums ${
                      sim.isLowCoverage ? 'text-red-700' : 'text-[#0F172A]'
                    }`}
                  >
                    {formatMultiple(sim.projectedInterestCoverage)}
                  </span>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    Base: {formatMultiple(base.interestCoverage)}
                  </span>
                </div>
                {/* Visual Coverage Meter Bar */}
                <div className="mt-3 space-y-1">
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        sim.projectedInterestCoverage === null
                          ? 'bg-slate-300'
                          : sim.projectedInterestCoverage < 1.5
                            ? 'bg-red-600'
                            : sim.projectedInterestCoverage < 2.5
                              ? 'bg-amber-500'
                              : 'bg-emerald-600'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(4, ((sim.projectedInterestCoverage ?? 0) / 5) * 100)
                        )}%`,
                      }}
                    />
                    {/* 1.5x threshold tick at 30% of 5x scale */}
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-[#0F172A]/60"
                      style={{ left: '30%' }}
                      title="Limite mínimo prudencial: 1,50x"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">
                    Dívida Líquida / EBIT
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    Dív. Líq.: {formatCompactCurrency(sim.projectedNetDebt, unit)}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span
                    className={`font-mono text-xl font-semibold tabular-nums ${
                      (sim.projectedNetDebtToEbit ?? 0) > 3.5 || sim.isNegativeEbit
                        ? 'text-red-700'
                        : 'text-[#0F172A]'
                    }`}
                  >
                    {sim.isNegativeEbit
                      ? 'Crítico (EBIT ≤ 0)'
                      : formatMultiple(sim.projectedNetDebtToEbit)}
                  </span>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    Base: {formatMultiple(base.netDebtToEbit)}
                  </span>
                </div>
                <div className="mt-3">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        sim.isNegativeEbit || (sim.projectedNetDebtToEbit ?? 0) > 3.5
                          ? 'bg-red-600'
                          : (sim.projectedNetDebtToEbit ?? 0) > 2.5
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                      }`}
                      style={{
                        width: `${
                          sim.isNegativeEbit
                            ? 100
                            : Math.min(
                                100,
                                Math.max(4, ((Math.max(0, sim.projectedNetDebtToEbit ?? 0)) / 5) * 100)
                              )
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Interactive SVG Waterfall & Comparison Chart */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Ponte de Impacto no Lucro Líquido (Cenário Base → Projetado)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Decomposição da última linha por efeito de receita, custos, juros e tributos (
                  {unit}).
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#0F172A]" />
                  Totais
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                  Ganho
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-red-600" />
                  Pressão
                </span>
              </div>
            </div>

            <div className="mt-4">
              <WaterfallSvgChart
                steps={sim.waterfall}
                hoveredIdx={hoveredStepIdx}
                onHover={setHoveredStepIdx}
                unit={unit}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

interface ComparisonMetricCardProps {
  label: string;
  baseVal: number;
  projVal: number;
  unit: string;
  higherIsBetter: boolean;
  subInfo?: string;
}

const ComparisonMetricCard: React.FC<ComparisonMetricCardProps> = ({
  label,
  baseVal,
  projVal,
  unit,
  higherIsBetter,
  subInfo,
}) => {
  const delta = projVal - baseVal;
  const pct = baseVal !== 0 ? (delta / Math.abs(baseVal)) * 100 : 0;
  const isFavorable = higherIsBetter ? delta >= 0 : delta <= 0;
  const isNeutral = Math.abs(delta) < 0.01;

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span
          className={`font-mono text-lg font-semibold tabular-nums ${
            projVal < 0 ? 'text-red-700' : 'text-[#0F172A]'
          }`}
        >
          {formatCompactCurrency(projVal, unit)}
        </span>
        {!isNeutral && (
          <span
            className={`inline-flex items-center gap-0.5 font-mono text-xs font-semibold tabular-nums ${
              isFavorable ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {delta > 0 ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            {formatPercent(pct, true)}
          </span>
        )}
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
        <span className="font-mono tabular-nums">Base: {formatCompactCurrency(baseVal, unit)}</span>
        {subInfo && <span className="font-mono tabular-nums text-slate-400">{subInfo}</span>}
      </div>
    </div>
  );
};

interface WaterfallSvgChartProps {
  steps: WaterfallStep[];
  hoveredIdx: number | null;
  onHover: (idx: number | null) => void;
  unit: string;
}

const WaterfallSvgChart: React.FC<WaterfallSvgChartProps> = ({
  steps,
  hoveredIdx,
  onHover,
  unit,
}) => {
  const width = 680;
  const height = 250;
  const padLeft = 64;
  const padRight = 20;
  const padTop = 28;
  const padBottom = 42;

  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allValues = steps.flatMap((s) => [s.start, s.end, 0]);
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const rawRange = maxVal - minVal || 1;
  const paddedMin = minVal - rawRange * 0.12;
  const paddedMax = maxVal + rawRange * 0.16;
  const totalSpan = paddedMax - paddedMin || 1;

  const toY = (v: number) => padTop + ((paddedMax - v) / totalSpan) * plotH;
  const zeroY = toY(0);

  const stepW = plotW / steps.length;
  const barW = Math.min(54, stepW * 0.56);

  const ticks = [paddedMax, (paddedMax + paddedMin) / 2, 0, paddedMin].filter(
    (v, i, arr) => arr.findIndex((x) => Math.abs(x - v) < totalSpan * 0.08) === i
  );

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full select-none"
        role="img"
        aria-label="Gráfico em cascata da projeção do lucro líquido"
      >
        {/* Grid lines */}
        {ticks.map((t, i) => {
          const y = toY(t);
          const isZero = Math.abs(t) < 0.001;
          return (
            <g key={i}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke={isZero ? '#94A3B8' : '#E2E8F0'}
                strokeWidth={isZero ? 1.2 : 1}
                strokeDasharray={isZero ? undefined : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {formatStatementNumber(t)}
              </text>
            </g>
          );
        })}

        {/* Bars & Connectors */}
        {steps.map((step, idx) => {
          const xCenter = padLeft + idx * stepW + stepW / 2;
          const x = xCenter - barW / 2;
          const yTop = toY(Math.max(step.start, step.end));
          const yBottom = toY(Math.min(step.start, step.end));
          const barHeight = Math.max(2, yBottom - yTop);

          let fill = '#0F172A';
          if (step.kind === 'positive') fill = '#059669';
          if (step.kind === 'negative') fill = '#DC2626';
          if (step.kind === 'total' && step.value < 0) fill = '#DC2626';

          const isHovered = hoveredIdx === idx;
          const nextStep = steps[idx + 1];

          return (
            <g
              key={step.label}
              onMouseEnter={() => onHover(idx)}
              onMouseLeave={() => onHover(null)}
              className="cursor-pointer"
            >
              {nextStep && (
                <line
                  x1={x + barW}
                  x2={padLeft + (idx + 1) * stepW + stepW / 2 - barW / 2}
                  y1={toY(step.end)}
                  y2={toY(step.end)}
                  stroke="#CBD5E1"
                  strokeWidth={1}
                  strokeDasharray="2 2"
                />
              )}

              <rect
                x={x}
                y={yTop}
                width={barW}
                height={barHeight}
                rx={4}
                fill={fill}
                opacity={hoveredIdx === null || isHovered ? 1 : 0.65}
              />

              {/* Value label above/below bar */}
              <text
                x={xCenter}
                y={step.end >= step.start ? yTop - 6 : yBottom + 13}
                textAnchor="middle"
                className="fill-[#0F172A] font-mono text-[10px] font-semibold"
              >
                {step.kind !== 'total' && step.value > 0 ? '+' : ''}
                {formatStatementNumber(step.value)}
              </text>

              {/* X-axis label */}
              <text
                x={xCenter}
                y={Math.max(zeroY + 18, height - 12)}
                textAnchor="middle"
                className="fill-slate-600 text-[10.5px] font-medium"
              >
                {step.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && steps[hoveredIdx] && (
        <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-xs">
          <span className="font-semibold text-[#0F172A]">{steps[hoveredIdx].label}</span>
          <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
            {steps[hoveredIdx].kind !== 'total' && steps[hoveredIdx].value > 0 ? '+' : ''}
            {formatCompactCurrency(steps[hoveredIdx].value, unit)}
          </span>
        </div>
      )}
    </div>
  );
};
