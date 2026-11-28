import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ServerCog,
  ShieldCheck,
  AlertCircle,
  Zap,
} from 'lucide-react';
import type { OpenRouterFallbackConfig } from '../types/financial';

interface TabOpenRouterConfigProps {
  config: OpenRouterFallbackConfig;
  onChange: (next: OpenRouterFallbackConfig) => void;
  serverHasEnvKey: boolean;
  defaultServerModel: string;
}

const RECOMMENDED_MODELS: { id: string; label: string; note: string }[] = [
  {
    id: 'openai/gpt-4o-mini',
    label: 'OpenAI · GPT-4o Mini',
    note: 'Rápido, econômico e compatível com JSON estruturado.',
  },
  {
    id: 'anthropic/claude-3.5-sonnet',
    label: 'Anthropic · Claude 3.5 Sonnet',
    note: 'Alta precisão analítica em pareceres e leitura contábil.',
  },
  {
    id: 'google/gemini-2.5-flash',
    label: 'Google · Gemini 2.5 Flash (OpenRouter)',
    note: 'Baixa latência e leitura nativa de PDFs extensos.',
  },
  {
    id: 'deepseek/deepseek-chat',
    label: 'DeepSeek · V3 Chat',
    note: 'Custo reduzido para planilhas e balancetes em texto.',
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct',
    label: 'Meta · Llama 3.3 70B Instruct',
    note: 'Modelo aberto de alta capacidade analítica.',
  },
];

export const TabOpenRouterConfig: React.FC<TabOpenRouterConfigProps> = ({
  config,
  onChange,
  serverHasEnvKey,
  defaultServerModel,
}) => {
  const [showKey, setShowKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/openrouter/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          apiKey: config.apiKey,
          model: config.model,
        }),
      });
      const text = await res.text();
      let json: Record<string, unknown> | null = null;
      try {
        json = JSON.parse(text) as Record<string, unknown>;
      } catch {
        json = null;
      }

      if (!res.ok || !json?.ok) {
        throw new Error(
          (json?.error as string) || `Falha na validação (HTTP ${res.status}).`
        );
      }

      setTestResult({
        ok: true,
        message: `Conexão validada com "${json.model}" em ${json.latencyMs} ms.`,
      });
    } catch (err: unknown) {
      setTestResult({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Não foi possível validar a conexão com o OpenRouter.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const isReady = config.enabled && (Boolean(config.apiKey.trim()) || serverHasEnvKey);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Main Configuration Form */}
      <section className="space-y-6 rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 lg:col-span-7">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Camada de Fallback via OpenRouter
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Padrão compatível OpenRouter API (`/api/v1/chat/completions`) acionado automaticamente
              em caso de falha na IA principal.
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => onChange({ ...config, enabled: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-[#0F172A] focus:ring-[#0F172A]"
            />
            <span className="text-xs font-semibold text-[#0F172A]">
              Ativar Fallback Automático
            </span>
          </label>
        </div>

        {/* Access Key Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="openrouter-key" className="text-xs font-semibold text-[#0F172A]">
              Chave de Acesso OpenRouter (API Key)
            </label>
            {serverHasEnvKey && !config.apiKey.trim() && (
              <span className="text-[11px] font-medium text-emerald-700">
                Chave detectada no ambiente do servidor
              </span>
            )}
          </div>

          <div className="relative">
            <input
              id="openrouter-key"
              type={showKey ? 'text' : 'password'}
              value={config.apiKey}
              onChange={(e) => onChange({ ...config, apiKey: e.target.value })}
              placeholder={
                serverHasEnvKey
                  ? 'Usando OPENROUTER_API_KEY do servidor (ou informe outra para sobrescrever)'
                  : 'sk-or-v1-...'
              }
              autoComplete="off"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white pr-11 pl-3.5 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-[#0F172A]"
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            A chave informada aqui fica armazenada apenas na sessão atual do navegador e é enviada
            pelo proxy seguro do servidor apenas quando o fallback é acionado.
          </p>
        </div>

        {/* Model Selection */}
        <div className="space-y-3 border-t border-slate-100 pt-5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="openrouter-model" className="text-xs font-semibold text-[#0F172A]">
              Identificador do Modelo OpenRouter
            </label>
            <button
              type="button"
              onClick={() => onChange({ ...config, model: defaultServerModel })}
              className="text-[11px] font-medium text-slate-500 underline-offset-2 hover:text-[#0F172A] hover:underline"
            >
              Restaurar padrão ({defaultServerModel})
            </button>
          </div>

          <input
            id="openrouter-model"
            type="text"
            value={config.model}
            onChange={(e) => onChange({ ...config, model: e.target.value })}
            placeholder="ex: openai/gpt-4o-mini"
            className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {RECOMMENDED_MODELS.map((m) => {
              const selected = config.model.trim() === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ ...config, model: m.id })}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    selected
                      ? 'border-[#0F172A] bg-slate-50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#0F172A]">{m.label}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">{m.id}</p>
                  <p className="mt-1 text-[11px] leading-snug text-slate-500">{m.note}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Temperature & Direct Execution Toggle */}
        <div className="grid grid-cols-1 gap-5 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="openrouter-temp" className="text-xs font-semibold text-[#0F172A]">
                Temperatura Analítica
              </label>
              <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                {config.temperature.toFixed(1).replace('.', ',')}
              </span>
            </div>
            <input
              id="openrouter-temp"
              type="range"
              min={0}
              max={0.5}
              step={0.1}
              value={config.temperature}
              onChange={(e) => onChange({ ...config, temperature: Number(e.target.value) })}
              className="finsight-slider w-full"
            />
            <p className="text-[11px] text-slate-500">
              Recomendado 0,0–0,1 para preservar rigor matemático nos indicadores.
            </p>
          </div>

          <div className="flex flex-col justify-center rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={config.forceFallback}
                onChange={(e) => onChange({ ...config, forceFallback: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F172A] focus:ring-[#0F172A]"
              />
              <span>
                <span className="block text-xs font-semibold text-[#0F172A]">
                  Priorizar OpenRouter diretamente
                </span>
                <span className="mt-0.5 block text-[11px] text-slate-500">
                  Útil para testar o julgamento pela IA secundária sem aguardar erro da principal.
                </span>
              </span>
            </label>
          </div>
        </div>

        {/* Test Connection Action */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={isTesting}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F172A] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isTesting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5" />
            )}
            <span>{isTesting ? 'Validando conexão...' : 'Testar Conexão OpenRouter'}</span>
          </button>

          <span className="text-xs font-medium text-slate-600">
            Estado atual:{' '}
            <strong className={isReady ? 'text-emerald-700' : 'text-amber-700'}>
              {isReady ? 'Pronto para contingência automática' : 'Aguardando chave ou ativação'}
            </strong>
          </span>
        </div>

        {testResult && (
          <div
            role="status"
            className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs ${
              testResult.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{testResult.message}</span>
          </div>
        )}
      </section>

      {/* Right Column: Architecture & Execution Flow */}
      <aside className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
            <ServerCog className="h-4 w-4 text-[#0F172A]" />
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Fluxo de Contingência em Execução
            </h3>
          </div>

          <ol className="mt-4 space-y-4 text-xs text-slate-600">
            <li className="space-y-1">
              <p className="font-semibold text-[#0F172A]">01. Julgamento pela IA Principal</p>
              <p className="leading-relaxed">
                O documento enviado é processado primeiro pelo motor Gemini principal com schema
                contábil rígido e retentativas de baixa latência.
              </p>
            </li>
            <li className="space-y-1 border-t border-slate-100 pt-3.5">
              <p className="font-semibold text-[#0F172A]">
                02. Acionamento Silencioso do OpenRouter
              </p>
              <p className="leading-relaxed">
                Se ocorrer erro de execução, limite de requisições (429) ou indisponibilidade (503),
                o backend redireciona imediatamente a análise para o modelo OpenRouter configurado,
                sem exibir tela de falha ao usuário.
              </p>
            </li>
            <li className="space-y-1 border-t border-slate-100 pt-3.5">
              <p className="font-semibold text-[#0F172A]">03. Normalização e Auditoria Contábil</p>
              <p className="leading-relaxed">
                A resposta da IA secundária passa pela mesma normalização estrutural, alimentando
                todas as 4 abas, o Simulador de Sensibilidade e as exportações em Excel e PDF.
              </p>
            </li>
          </ol>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Recomendações para PDFs via OpenRouter
            </h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Para arquivos <span className="font-mono">.xlsx</span>, <span className="font-mono">.csv</span> e{' '}
            <span className="font-mono">.docx</span>, qualquer modelo OpenRouter funciona de forma
            imediata. Para arquivos <span className="font-mono">.pdf</span> enviados como fallback,
            prefira modelos com suporte nativo multimodal ou o plugin padrão do OpenRouter (como{' '}
            <span className="font-mono text-[#0F172A]">openai/gpt-4o-mini</span>,{' '}
            <span className="font-mono text-[#0F172A]">anthropic/claude-3.5-sonnet</span> ou{' '}
            <span className="font-mono text-[#0F172A]">google/gemini-2.5-flash</span>).
          </p>
        </div>
      </aside>
    </div>
  );
};
