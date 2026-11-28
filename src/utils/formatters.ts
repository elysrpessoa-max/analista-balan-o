import type { IndicatorUnit } from '../types/financial';

export function formatCurrency(value: number | null | undefined, unitLabel = 'R$'): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'N/D';
  }
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: abs >= 1000 ? 0 : 2,
    maximumFractionDigits: abs >= 1000 ? 0 : 2,
  }).format(value);

  const prefix = unitLabel.toLowerCase().includes('mil') ? 'R$' : unitLabel || 'R$';
  return `${prefix} ${formatted}`;
}

export function formatCompactCurrency(value: number | null | undefined, moedaUnidade = 'R$'): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'N/D';
  }
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
  const suffix = moedaUnidade.toLowerCase().includes('milh')
    ? ' M'
    : moedaUnidade.toLowerCase().includes('mil')
      ? ' mil'
      : '';
  return `R$ ${formatted}${suffix}`;
}

export function formatStatementNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatPercent(value: number | null | undefined, includeSign = false): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  const sign = includeSign && value > 0 ? '+' : '';
  return `${sign}${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)}%`;
}

export function formatMultiple(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value)) {
    return 'N/D';
  }
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}x`;
}

export function formatIndicatorValue(
  value: number | null | undefined,
  unidade: IndicatorUnit,
  moedaUnidade = 'R$'
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'N/D';
  }
  if (unidade === 'indice') {
    return formatMultiple(value);
  }
  if (unidade === 'percentual') {
    return formatPercent(value);
  }
  return formatCompactCurrency(value, moedaUnidade);
}
