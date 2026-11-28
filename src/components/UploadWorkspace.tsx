import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  UploadCloud,
  Sparkles,
  BarChart3,
  ShieldCheck,
  Sliders,
  AlertCircle,
  Loader2,
} from 'lucide-react';

interface UploadWorkspaceProps {
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isLoading: boolean;
  loadingStage: string;
  error: string | null;
}

const ACCEPTED_EXTENSIONS = '.pdf,.xlsx,.xls,.csv,.docx';

export const UploadWorkspace: React.FC<UploadWorkspaceProps> = ({
  onFileSelected,
  onLoadSample,
  isLoading,
  loadingStage,
  error,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isLoading) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (isLoading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
      e.target.value = '';
    }
  };

  return (
    <main className="mx-auto max-w-[1200px] px-6 py-10 lg:py-14">
      <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
        {/* Left column: Executive Positioning */}
        <div className="flex flex-col justify-between lg:col-span-5">
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <span>Metodologia Assaf Neto</span>
              <span aria-hidden="true">·</span>
              <span>CPC 00 & CPC 26</span>
              <span aria-hidden="true">·</span>
              <span>Análise Fundamentalista</span>
            </div>

            <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] [text-wrap:balance] sm:text-4xl">
              Leitura executiva de balanços, DRE e balancetes com rigor contábil.
            </h1>

            <p className="text-[15px] leading-relaxed text-slate-600">
              Converta demonstrações financeiras em diagnóstico executivo de três parágrafos,
              indicadores fundamentalistas auditáveis e simulação determinística de estresse de juros
              e receita.
            </p>
          </div>

          <div className="mt-8 space-y-4 border-t border-slate-200 pt-6">
            <p className="text-xs font-medium text-slate-500">
              Quer validar a plataforma imediatamente em sala de aula ou reunião?
            </p>
            <button
              type="button"
              onClick={onLoadSample}
              disabled={isLoading}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span>Carregar Balanço de Exemplo</span>
            </button>
            <p className="text-xs text-slate-500">
              Metalúrgica Vale Verde S.A. · Exercícios 2024 vs 2025 · Valores em R$ mil
            </p>
          </div>
        </div>

        {/* Right column: Smart Upload Dropzone */}
        <div className="lg:col-span-7">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`flex h-full min-h-[340px] flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white p-8 text-center transition-colors ${
              isDragging
                ? 'border-[#0F172A] bg-slate-50/90'
                : 'border-slate-300 hover:border-slate-400'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              onChange={handleInputChange}
              className="hidden"
              aria-label="Selecionar arquivo de demonstração financeira"
            />

            {isLoading ? (
              <div className="flex max-w-md flex-col items-center space-y-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50">
                  <Loader2 className="h-6 w-6 animate-spin text-[#0F172A]" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-[#0F172A]">
                    Processando demonstração financeira
                  </h2>
                  <p className="text-sm text-slate-600">{loadingStage}</p>
                </div>
                <div className="w-full max-w-xs space-y-2 pt-2">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full w-2/3 animate-pulse rounded-full bg-[#0F172A]" />
                  </div>
                  <p className="text-xs text-slate-400">
                    Auditoria de contas sem alucinação de valores ausentes
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex max-w-md flex-col items-center space-y-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-[#F8FAFC]">
                  <UploadCloud className="h-6 w-6 text-[#0F172A]" />
                </div>

                <div className="space-y-2">
                  <h2 className="text-lg font-semibold text-[#0F172A]">
                    Arraste o arquivo da demonstração contábil
                  </h2>
                  <p className="text-sm text-slate-600">
                    Balanço Patrimonial, DRE ou Balancete de Verificação. Planilhas e documentos são
                    estruturados localmente; PDFs utilizam leitura multimodal nativa.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0F172A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
                >
                  <span>Selecionar Arquivo</span>
                </button>

                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5 text-slate-400" />
                    .pdf
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>.xlsx / .xls</span>
                  <span aria-hidden="true">·</span>
                  <span>.csv</span>
                  <span aria-hidden="true">·</span>
                  <span>.docx</span>
                  <span aria-hidden="true">·</span>
                  <span>PDF até 2,8 MB; demais até 15 MB*</span>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-6 flex w-full max-w-lg items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-left text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom 4-column feature strip */}
      <section className="mt-10 grid grid-cols-1 gap-4 border-t border-slate-200 pt-8 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC]">
            <Sparkles className="h-4 w-4 text-[#0F172A]" />
          </div>
          <h3 className="text-sm font-semibold text-[#0F172A]">01. Resumo Executivo</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Diagnóstico direto em 3 parágrafos sem jargão excessivo, matriz de 5 riscos e plano de
            prioridades.
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC]">
            <BarChart3 className="h-4 w-4 text-[#0F172A]" />
          </div>
          <h3 className="text-sm font-semibold text-[#0F172A]">02. Indicadores & Memória</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            13 índices de liquidez, estrutura e rentabilidade com fórmula e substituição numérica
            auditável.
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC]">
            <ShieldCheck className="h-4 w-4 text-[#0F172A]" />
          </div>
          <h3 className="text-sm font-semibold text-[#0F172A]">03. Alavancas & Fragilidades</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Comparação entre destaques positivos (AH/AV) e anomalias financeiras com recomendações.
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC]">
            <Sliders className="h-4 w-4 text-[#0F172A]" />
          </div>
          <h3 className="text-sm font-semibold text-[#0F172A]">04. Simulador em Tempo Real</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Sensibilidade de receita, inflação de fixos, choque de juros (CDI) e cobertura da dívida.
          </p>
        </div>
      </section>
    </main>
  );
};
