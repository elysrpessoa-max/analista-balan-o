import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  FileSpreadsheet,
  FileText,
  Scale,
  ServerCog,
  Sliders,
  Upload,
} from 'lucide-react';
import type {
  FinancialAnalysisResult,
  OpenRouterFallbackConfig,
} from './types/financial';
import { parseFinancialFile } from './utils/fileParser';
import { exportAnalysisToExcel } from './utils/excelExport';
import { SAMPLE_COMPANY_ANALYSIS } from './data/sampleCompany';
import { UploadWorkspace } from './components/UploadWorkspace';
import { AuditBanner } from './components/AuditBanner';
import { TabExecutiveSummary } from './components/TabExecutiveSummary';
import { TabIndicators } from './components/TabIndicators';
import { TabHighlights } from './components/TabHighlights';
import { TabSimulator } from './components/TabSimulator';
import { TabOpenRouterConfig } from './components/TabOpenRouterConfig';

type ActiveTab = 'resumo' | 'indicadores' | 'destaques' | 'simulador' | 'fallback';
type PreAnalysisView = 'upload' | 'fallback';

const STORAGE_KEY = 'finsight_openrouter_fallback_v1';

const DEFAULT_FALLBACK_CONFIG: OpenRouterFallbackConfig = {
  enabled: true,
  apiKey: '',
  model: 'openai/gpt-4o-mini',
  temperature: 0.1,
  forceFallback: false,
};

const TABS: {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'resumo', label: 'Resumo Técnico Executivo', icon: FileText },
  { id: 'indicadores', label: 'Indicadores Fundamentalistas', icon: BarChart3 },
  { id: 'destaques', label: 'Destaques & Pontos de Atenção', icon: Scale },
  { id: 'simulador', label: 'Simulador de Projeções', icon: Sliders },
  { id: 'fallback', label: 'Fallback OpenRouter', icon: ServerCog },
];

export default function App() {
  const [analysis, setAnalysis] = useState<FinancialAnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('resumo');
  const [preAnalysisView, setPreAnalysisView] = useState<PreAnalysisView>('upload');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [serverHasEnvKey, setServerHasEnvKey] = useState(false);
  const [defaultServerModel, setDefaultServerModel] = useState('openai/gpt-4o-mini');
  const [openRouterConfig, setOpenRouterConfig] = useState<OpenRouterFallbackConfig>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<OpenRouterFallbackConfig>;
        return { ...DEFAULT_FALLBACK_CONFIG, ...parsed };
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_FALLBACK_CONFIG;
  });

  useEffect(() => {
    fetch('/api/openrouter/status', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { serverConfigured?: boolean; defaultModel?: string } | null) => {
        if (data) {
          setServerHasEnvKey(Boolean(data.serverConfigured));
          if (data.defaultModel) {
            setDefaultServerModel(data.defaultModel);
            setOpenRouterConfig((prev) =>
              prev.model ? prev : { ...prev, model: data.defaultModel! }
            );
          }
        }
      })
      .catch(() => {
        // Ignore non-critical status check failure
      });
  }, []);

  const updateOpenRouterConfig = (next: OpenRouterFallbackConfig) => {
    setOpenRouterConfig(next);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const hasFallbackReady =
    openRouterConfig.enabled &&
    (Boolean(openRouterConfig.apiKey.trim()) || serverHasEnvKey);

  const handleFileSelected = async (file: File) => {
    setError(null);
    setIsLoading(true);

    try {
      setLoadingStage(`Lendo e estruturando "${file.name}" no navegador...`);
      const payload = await parseFinancialFile(file);

      setLoadingStage(
        openRouterConfig.forceFallback
          ? `Executando análise diretamente via OpenRouter (${openRouterConfig.model})...`
          : hasFallbackReady
            ? 'Executando auditoria contábil (com contingência automática OpenRouter ativa)...'
            : 'Executando auditoria contábil, Análise Horizontal/Vertical e indicadores fundamentalistas...'
      );

      const requestBody = JSON.stringify({ ...payload, openRouterFallback: openRouterConfig });
      if (new TextEncoder().encode(requestBody).byteLength > 4_000_000) {
        throw new Error('O conteúdo preparado excede o limite de envio. Para PDFs, utilize até 2,8 MB ou divida o documento; para outros formatos, reduza o conteúdo.');
      }

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        credentials: 'same-origin',
        body: requestBody,
      });

      const rawBody = await response.text();
      let data: Record<string, unknown> | null = null;
      const trimmed = rawBody.trim();

      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          data = JSON.parse(trimmed) as Record<string, unknown>;
        } catch {
          data = null;
        }
      }

      if (!response.ok) {
        const apiErr = typeof data?.error === 'string' ? data.error : null;
        if (apiErr) {
          throw new Error(apiErr);
        }
        if (response.status === 504 || response.status === 502 || response.status === 408) {
          throw new Error(
            'O tempo limite de processamento foi excedido para este arquivo. Tente enviar apenas as páginas do Balanço Patrimonial e da DRE.'
          );
        }
        if (response.status === 413) {
          throw new Error(
            'O conteúdo excede o limite de transmissão da Vercel. Para PDFs, utilize até 2,8 MB ou divida o documento.'
          );
        }
        if (response.status === 404) {
          throw new Error('Rota de análise não encontrada. Verifique a publicação das funções de API na Vercel.');
        }
        throw new Error(
          `Falha no servidor (HTTP ${response.status}). Recarregue a página e tente novamente.`
        );
      }

      if (!data) {
        throw new Error(
          'O servidor retornou uma resposta inesperada (HTML em vez de JSON). Recarregue a página ou tente um arquivo menor contendo apenas o Balanço e a DRE.'
        );
      }

      setAnalysis(data as unknown as FinancialAnalysisResult);
      setActiveTab('resumo');
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Erro inesperado ao processar o arquivo financeiro.';
      setError(message);
    } finally {
      setIsLoading(false);
      setLoadingStage('');
    }
  };

  const handleLoadSample = () => {
    setError(null);
    setAnalysis(SAMPLE_COMPANY_ANALYSIS);
    setActiveTab('resumo');
  };

  const handleReset = () => {
    setAnalysis(null);
    setError(null);
    setActiveTab('resumo');
    setPreAnalysisView('upload');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Executive Top Navigation Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-3.5 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={handleReset}
            className="text-left text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
          >
            FinSight Contábil AI
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-6 text-xs font-medium text-slate-600 md:flex"
          >
            {analysis ? (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('resumo')}
                  className={`transition-colors hover:text-[#0F172A] whitespace-nowrap shrink-0 ${
                    activeTab === 'resumo' ? 'font-semibold text-[#0F172A]' : ''
                  }`}
                >
                  Resumo
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('indicadores')}
                  className={`transition-colors hover:text-[#0F172A] whitespace-nowrap shrink-0 ${
                    activeTab === 'indicadores' ? 'font-semibold text-[#0F172A]' : ''
                  }`}
                >
                  Indicadores
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('destaques')}
                  className={`transition-colors hover:text-[#0F172A] whitespace-nowrap shrink-0 ${
                    activeTab === 'destaques' ? 'font-semibold text-[#0F172A]' : ''
                  }`}
                >
                  Destaques
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('simulador')}
                  className={`transition-colors hover:text-[#0F172A] whitespace-nowrap shrink-0 ${
                    activeTab === 'simulador' ? 'font-semibold text-[#0F172A]' : ''
                  }`}
                >
                  Simulador
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('fallback')}
                  className={`transition-colors hover:text-[#0F172A] whitespace-nowrap shrink-0 ${
                    activeTab === 'fallback' ? 'font-semibold text-[#0F172A]' : ''
                  }`}
                >
                  Fallback IA
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setPreAnalysisView('upload')}
                  className={`transition-colors hover:text-[#0F172A] whitespace-nowrap shrink-0 ${
                    preAnalysisView === 'upload' ? 'font-semibold text-[#0F172A]' : ''
                  }`}
                >
                  Analisar Arquivo
                </button>
                <button
                  type="button"
                  onClick={() => setPreAnalysisView('fallback')}
                  className={`transition-colors hover:text-[#0F172A] whitespace-nowrap shrink-0 ${
                    preAnalysisView === 'fallback' ? 'font-semibold text-[#0F172A]' : ''
                  }`}
                >
                  Fallback OpenRouter
                </button>
                <span className="text-slate-400 whitespace-nowrap shrink-0">CPC 00 & CPC 26</span>
                <span className="text-slate-400 whitespace-nowrap shrink-0">Assaf Neto</span>
              </>
            )}
          </nav>

          {/* Zone 3: Primary Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            {analysis ? (
              <>
                <button
                  type="button"
                  onClick={() => exportAnalysisToExcel(analysis)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>Exportar Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Nova Análise</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={isLoading}
                className="inline-flex min-h-[38px] items-center rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                Carregar Exemplo
              </button>
            )}
          </div>
        </div>
      </header>

      {!analysis ? (
        <div>
          {/* Pre-analysis workspace switcher for Upload vs Fallback OpenRouter */}
          <div className="border-b border-[#E2E8F0] bg-white">
            <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-2">
              <div role="tablist" aria-label="Configuração e Envio" className="flex items-center gap-1">
                <button
                  role="tab"
                  aria-selected={preAnalysisView === 'upload'}
                  type="button"
                  onClick={() => setPreAnalysisView('upload')}
                  className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    preAnalysisView === 'upload'
                      ? 'bg-[#F8FAFC] text-[#0F172A] ring-1 ring-[#E2E8F0]'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Enviar Demonstração</span>
                </button>
                <button
                  role="tab"
                  aria-selected={preAnalysisView === 'fallback'}
                  type="button"
                  onClick={() => setPreAnalysisView('fallback')}
                  className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    preAnalysisView === 'fallback'
                      ? 'bg-[#F8FAFC] text-[#0F172A] ring-1 ring-[#E2E8F0]'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  <ServerCog className="h-3.5 w-3.5" />
                  <span>Fallback OpenRouter</span>
                </button>
              </div>

              <div className="hidden items-center gap-2 text-xs text-slate-500 sm:flex">
                <span>Contingência IA:</span>
                <span className={hasFallbackReady ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
                  {hasFallbackReady
                    ? `Ativa · ${openRouterConfig.model}`
                    : openRouterConfig.enabled
                      ? 'Aguardando chave OpenRouter'
                      : 'Desativada'}
                </span>
              </div>
            </div>
          </div>

          {preAnalysisView === 'upload' ? (
            <UploadWorkspace
              onFileSelected={handleFileSelected}
              onLoadSample={handleLoadSample}
              isLoading={isLoading}
              loadingStage={loadingStage}
              error={error}
            />
          ) : (
            <main className="mx-auto max-w-[1200px] px-6 py-8">
              <TabOpenRouterConfig
                config={openRouterConfig}
                onChange={updateOpenRouterConfig}
                serverHasEnvKey={serverHasEnvKey}
                defaultServerModel={defaultServerModel}
              />
            </main>
          )}
        </div>
      ) : (
        <div>
          {/* Top Extracted Data Audit Banner */}
          <AuditBanner analysis={analysis} />

          {/* 5-Tab Navigation Bar */}
          <div className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <div className="mx-auto max-w-[1200px] px-6">
              <div
                role="tablist"
                aria-label="Módulos de Análise Financeira"
                className="flex items-center gap-1 overflow-x-auto py-2"
              >
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      aria-selected={isActive}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]'
                          : 'text-slate-600 hover:bg-white/60 hover:text-[#0F172A]'
                      }`}
                    >
                      <Icon
                        className={`h-3.5 w-3.5 ${
                          isActive ? 'text-[#0F172A]' : 'text-slate-400'
                        }`}
                      />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Tab Content */}
          <main className="mx-auto max-w-[1200px] px-6 py-8">
            {activeTab === 'resumo' && (
              <TabExecutiveSummary summary={analysis.resumoExecutivo} />
            )}

            {activeTab === 'indicadores' && (
              <TabIndicators
                indicadores={analysis.indicadores}
                moedaUnidade={analysis.metadata.moedaUnidade}
                periodoAtual={analysis.metadata.periodoAtual}
                periodoAnterior={analysis.metadata.periodoAnterior}
              />
            )}

            {activeTab === 'destaques' && (
              <TabHighlights
                positivos={analysis.destaques.positivos}
                atencao={analysis.destaques.atencao}
              />
            )}

            {activeTab === 'simulador' && <TabSimulator analysis={analysis} />}

            {activeTab === 'fallback' && (
              <TabOpenRouterConfig
                config={openRouterConfig}
                onChange={updateOpenRouterConfig}
                serverHasEnvKey={serverHasEnvKey}
                defaultServerModel={defaultServerModel}
              />
            )}
          </main>
        </div>
      )}
    </div>
  );
}
