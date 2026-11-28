export type RiskLevel = 'Baixo' | 'Moderado' | 'Elevado' | 'Crítico';

export type IndicatorStatus = 'Saudável' | 'Atenção' | 'Crítico' | 'Indisponível';

export type IndicatorCategory = 'liquidez' | 'estrutura' | 'rentabilidade';

export type IndicatorUnit = 'indice' | 'percentual' | 'moeda';

export interface StatementLine {
  atual: number | null;
  anterior: number | null;
  ahPercent: number | null;
  avAtualPercent: number | null;
  avAnteriorPercent: number | null;
}

export interface BalanceSheetData {
  ativoTotal: StatementLine;
  ativoCirculante: StatementLine;
  disponivel: StatementLine;
  clientes: StatementLine;
  estoques: StatementLine;
  ativoNaoCirculante: StatementLine;
  imobilizado: StatementLine;
  passivoCirculante: StatementLine;
  passivoNaoCirculante: StatementLine;
  dividaOnerosaBruta: StatementLine;
  patrimonioLiquido: StatementLine;
}

export interface IncomeStatementData {
  receitaLiquida: StatementLine;
  custosCmv: StatementLine;
  lucroBruto: StatementLine;
  despesasOperacionais: StatementLine;
  ebit: StatementLine;
  resultadoFinanceiro: StatementLine;
  despesaFinanceiraBruta: StatementLine;
  depreciacaoAmortizacao: StatementLine;
  lucroLiquido: StatementLine;
}

export interface RiskDimension {
  nivel: RiskLevel;
  justificativa: string;
}

export interface ExecutiveSummary {
  paragrafo1Operacional: string;
  paragrafo2Financeiro: string;
  paragrafo3Veredito: string;
  riscos: {
    liquidez: RiskDimension;
    operacional: RiskDimension;
    patrimonial: RiskDimension;
    endividamento: RiskDimension;
    rentabilidade: RiskDimension;
  };
  conclusaoExecutiva: {
    situacaoAtual: string;
    principalProblema: string;
    principalRisco: string;
    prioridadeCorrecao: string;
  };
}

export interface FundamentalIndicator {
  id: string;
  categoria: IndicatorCategory;
  nome: string;
  valorAtual: number | null;
  valorAnterior: number | null;
  unidade: IndicatorUnit;
  status: IndicatorStatus;
  interpretacao: string;
  formula: string;
  memoriaCalculo: string;
}

export interface PositiveHighlight {
  titulo: string;
  conta: string;
  variacaoTexto: string;
  impactoFinanceiro: string;
  analise: string;
}

export interface AttentionPoint {
  titulo: string;
  conta: string;
  variacaoTexto: string;
  severidade: 'Atenção' | 'Crítico';
  analise: string;
  recomendacao: string;
}

export interface StatementMetadata {
  empresa: string;
  periodoAtual: string;
  periodoAnterior: string | null;
  moedaUnidade: string;
  tipoDemonstracao: string;
  fonteArquivo?: string;
  provedorIA?: string;
  fallbackUsado?: boolean;
  motivoFallback?: string;
  alertasAuditoria: string[];
}

export interface FinancialAnalysisResult {
  metadata: StatementMetadata;
  demonstracoes: {
    balanco: BalanceSheetData;
    dre: IncomeStatementData;
  };
  resumoExecutivo: ExecutiveSummary;
  indicadores: FundamentalIndicator[];
  destaques: {
    positivos: PositiveHighlight[];
    atencao: AttentionPoint[];
  };
}

export interface OpenRouterFallbackConfig {
  enabled: boolean;
  apiKey: string;
  model: string;
  temperature: number;
  forceFallback: boolean;
}

export interface AnalyzeRequestPayload {
  fileName: string;
  mimeType: string;
  extractedText?: string;
  pdfBase64?: string;
  openRouterFallback?: OpenRouterFallbackConfig;
}
