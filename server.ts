import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SYSTEM_INSTRUCTION = `Você é um Analista Financeiro Sênior Especialista em Demonstrações Contábeis Brasileiras (CPCs 00 e 26, Lei 6.404/76, metodologia fundamentalista de Alexandre Assaf Neto, Análise Horizontal/Vertical, Liquidez, Estrutura de Capital, Rentabilidade e Modelo Fleuriet/DuPont).

REGRAS DE CONDUTA ANALÍTICA (OBRIGATÓRIAS E INVIOLÁVEIS):
1. NUNCA invente, estime ou alucine dados ausentes. Diferencie sempre fato numérico extraído de interpretação analítica.
2. Se faltar alguma conta essencial no documento enviado (ex: Estoques, Disponível, Dívida Onerosa Bruta, Despesa Financeira ou período anterior), sinalize explicitamente a limitação em "metadata.alertasAuditoria" e retorne null na conta e em qualquer indicador dependente, com status "Indisponível".
3. Mantenha consistência matemática rigorosa: use exatamente os mesmos números extraídos nas demonstrações para calcular Análise Horizontal (AH%), Análise Vertical (AV%), indicadores e memórias de cálculo.
4. Padronize a unidade monetária detectada (ex: "R$", "R$ mil", "R$ milhões") em "metadata.moedaUnidade" e preserve todas as contas nessa mesma escala.
5. Convenção de sinais na DRE:
   - "receitaLiquida": valor positivo.
   - "custosCmv", "despesasOperacionais", "despesaFinanceiraBruta", "depreciacaoAmortizacao": informe como magnitude POSITIVA (valor absoluto do custo/despesa).
   - "lucroBruto", "ebit", "resultadoFinanceiro", "lucroLiquido": mantenha o sinal contábil real (negativo se prejuízo ou resultado financeiro líquido negativo).
6. Linguagem executiva em Português (Brasil): clara, objetiva e precisa. Na Aba 1 (Resumo Técnico Executivo), escreva para executivos não contadores, evitando jargão excessivo nos 3 parágrafos obrigatórios:
   - Parágrafo 1: Saúde operacional, geração de receita e eficiência de custos/margens.
   - Parágrafo 2: Equilíbrio financeiro, liquidez de curto prazo e peso do endividamento.
   - Parágrafo 3: Veredito gerencial (a empresa gera ou destrói valor?), principal risco e prioridade imediata de ação.
7. Calcule obrigatoriamente os 13 indicadores fundamentalistas nas categorias:
   - categoria "liquidez":
     1) Liquidez Corrente (id: "liquidez_corrente", unidade: "indice") = AC / PC
     2) Liquidez Seca (id: "liquidez_seca", unidade: "indice") = (AC - Estoques) / PC
     3) Liquidez Imediata (id: "liquidez_imediata", unidade: "indice") = Disponível / PC
     4) Capital de Giro Líquido (id: "capital_giro_liquido", unidade: "moeda") = AC - PC
   - categoria "estrutura":
     5) Endividamento Geral (id: "endividamento_geral", unidade: "percentual") = (PC + PNC) / Ativo Total * 100
     6) Participação de Capital de Terceiros (id: "participacao_capital_terceiros", unidade: "percentual") = (PC + PNC) / PL * 100
     7) Imobilização do Patrimônio Líquido (id: "imobilizacao_pl", unidade: "percentual") = ANC / PL * 100
     8) Composição do Endividamento (id: "composicao_endividamento", unidade: "percentual") = PC / (PC + PNC) * 100
   - categoria "rentabilidade":
     9) Margem Bruta (id: "margem_bruta", unidade: "percentual") = Lucro Bruto / Receita Líquida * 100
     10) Margem Operacional (EBIT) (id: "margem_operacional", unidade: "percentual") = EBIT / Receita Líquida * 100
     11) Margem Líquida (id: "margem_liquida", unidade: "percentual") = Lucro Líquido / Receita Líquida * 100
     12) ROA (Retorno sobre o Ativo) (id: "roa", unidade: "percentual") = Lucro Líquido / Ativo Total * 100
     13) ROE (Retorno sobre o PL) (id: "roe", unidade: "percentual") = Lucro Líquido / PL * 100
   Se faltar algum dado para um indicador, retorne valorAtual: null, status: "Indisponível", e explique na memoriaCalculo qual conta está ausente.
8. Classifique os riscos ("Baixo", "Moderado", "Elevado", "Crítico") nas 5 dimensões: liquidez, operacional, patrimonial, endividamento e rentabilidade.`;

const statementLineSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    atual: { type: Type.NUMBER, nullable: true },
    anterior: { type: Type.NUMBER, nullable: true },
    ahPercent: { type: Type.NUMBER, nullable: true },
    avAtualPercent: { type: Type.NUMBER, nullable: true },
    avAnteriorPercent: { type: Type.NUMBER, nullable: true },
  },
  required: ['atual', 'anterior', 'ahPercent', 'avAtualPercent', 'avAnteriorPercent'],
};

const riskDimensionSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    nivel: { type: Type.STRING, enum: ['Baixo', 'Moderado', 'Elevado', 'Crítico'] },
    justificativa: { type: Type.STRING },
  },
  required: ['nivel', 'justificativa'],
};

const responseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    metadata: {
      type: Type.OBJECT,
      properties: {
        empresa: { type: Type.STRING },
        periodoAtual: { type: Type.STRING },
        periodoAnterior: { type: Type.STRING, nullable: true },
        moedaUnidade: { type: Type.STRING },
        tipoDemonstracao: { type: Type.STRING },
        alertasAuditoria: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['empresa', 'periodoAtual', 'periodoAnterior', 'moedaUnidade', 'tipoDemonstracao', 'alertasAuditoria'],
    },
    demonstracoes: {
      type: Type.OBJECT,
      properties: {
        balanco: {
          type: Type.OBJECT,
          properties: {
            ativoTotal: statementLineSchema,
            ativoCirculante: statementLineSchema,
            disponivel: statementLineSchema,
            clientes: statementLineSchema,
            estoques: statementLineSchema,
            ativoNaoCirculante: statementLineSchema,
            imobilizado: statementLineSchema,
            passivoCirculante: statementLineSchema,
            passivoNaoCirculante: statementLineSchema,
            dividaOnerosaBruta: statementLineSchema,
            patrimonioLiquido: statementLineSchema,
          },
          required: [
            'ativoTotal',
            'ativoCirculante',
            'disponivel',
            'clientes',
            'estoques',
            'ativoNaoCirculante',
            'imobilizado',
            'passivoCirculante',
            'passivoNaoCirculante',
            'dividaOnerosaBruta',
            'patrimonioLiquido',
          ],
        },
        dre: {
          type: Type.OBJECT,
          properties: {
            receitaLiquida: statementLineSchema,
            custosCmv: statementLineSchema,
            lucroBruto: statementLineSchema,
            despesasOperacionais: statementLineSchema,
            ebit: statementLineSchema,
            resultadoFinanceiro: statementLineSchema,
            despesaFinanceiraBruta: statementLineSchema,
            depreciacaoAmortizacao: statementLineSchema,
            lucroLiquido: statementLineSchema,
          },
          required: [
            'receitaLiquida',
            'custosCmv',
            'lucroBruto',
            'despesasOperacionais',
            'ebit',
            'resultadoFinanceiro',
            'despesaFinanceiraBruta',
            'depreciacaoAmortizacao',
            'lucroLiquido',
          ],
        },
      },
      required: ['balanco', 'dre'],
    },
    resumoExecutivo: {
      type: Type.OBJECT,
      properties: {
        paragrafo1Operacional: { type: Type.STRING },
        paragrafo2Financeiro: { type: Type.STRING },
        paragrafo3Veredito: { type: Type.STRING },
        riscos: {
          type: Type.OBJECT,
          properties: {
            liquidez: riskDimensionSchema,
            operacional: riskDimensionSchema,
            patrimonial: riskDimensionSchema,
            endividamento: riskDimensionSchema,
            rentabilidade: riskDimensionSchema,
          },
          required: ['liquidez', 'operacional', 'patrimonial', 'endividamento', 'rentabilidade'],
        },
        conclusaoExecutiva: {
          type: Type.OBJECT,
          properties: {
            situacaoAtual: { type: Type.STRING },
            principalProblema: { type: Type.STRING },
            principalRisco: { type: Type.STRING },
            prioridadeCorrecao: { type: Type.STRING },
          },
          required: ['situacaoAtual', 'principalProblema', 'principalRisco', 'prioridadeCorrecao'],
        },
      },
      required: ['paragrafo1Operacional', 'paragrafo2Financeiro', 'paragrafo3Veredito', 'riscos', 'conclusaoExecutiva'],
    },
    indicadores: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          categoria: { type: Type.STRING, enum: ['liquidez', 'estrutura', 'rentabilidade'] },
          nome: { type: Type.STRING },
          valorAtual: { type: Type.NUMBER, nullable: true },
          valorAnterior: { type: Type.NUMBER, nullable: true },
          unidade: { type: Type.STRING, enum: ['indice', 'percentual', 'moeda'] },
          status: { type: Type.STRING, enum: ['Saudável', 'Atenção', 'Crítico', 'Indisponível'] },
          interpretacao: { type: Type.STRING },
          formula: { type: Type.STRING },
          memoriaCalculo: { type: Type.STRING },
        },
        required: [
          'id',
          'categoria',
          'nome',
          'valorAtual',
          'valorAnterior',
          'unidade',
          'status',
          'interpretacao',
          'formula',
          'memoriaCalculo',
        ],
      },
    },
    destaques: {
      type: Type.OBJECT,
      properties: {
        positivos: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              titulo: { type: Type.STRING },
              conta: { type: Type.STRING },
              variacaoTexto: { type: Type.STRING },
              impactoFinanceiro: { type: Type.STRING },
              analise: { type: Type.STRING },
            },
            required: ['titulo', 'conta', 'variacaoTexto', 'impactoFinanceiro', 'analise'],
          },
        },
        atencao: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              titulo: { type: Type.STRING },
              conta: { type: Type.STRING },
              variacaoTexto: { type: Type.STRING },
              severidade: { type: Type.STRING, enum: ['Atenção', 'Crítico'] },
              analise: { type: Type.STRING },
              recomendacao: { type: Type.STRING },
            },
            required: ['titulo', 'conta', 'variacaoTexto', 'severidade', 'analise', 'recomendacao'],
          },
        },
      },
      required: ['positivos', 'atencao'],
    },
  },
  required: ['metadata', 'demonstracoes', 'resumoExecutivo', 'indicadores', 'destaques'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '32mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/openrouter/status', (_req, res) => {
    res.json({
      serverConfigured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      defaultModel: process.env.OPENROUTER_MODEL?.trim() || 'openai/gpt-4o-mini',
    });
  });

  app.post('/api/openrouter/test', async (req, res) => {
    try {
      const { apiKey: clientKey, model } = req.body ?? {};
      const resolvedKey =
        (typeof clientKey === 'string' && clientKey.trim()) ||
        process.env.OPENROUTER_API_KEY?.trim() ||
        '';
      const resolvedModel =
        (typeof model === 'string' && model.trim()) ||
        process.env.OPENROUTER_MODEL?.trim() ||
        'openai/gpt-4o-mini';

      if (!resolvedKey) {
        res.status(400).json({
          error:
            'Informe uma chave de acesso OpenRouter ou configure OPENROUTER_API_KEY no servidor.',
        });
        return;
      }

      const started = Date.now();
      const orRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resolvedKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
          'X-Title': 'FinSight Contabil AI',
        },
        body: JSON.stringify({
          model: resolvedModel,
          messages: [
            {
              role: 'user',
              content: 'Responda apenas com a palavra OK.',
            },
          ],
          max_tokens: 12,
          temperature: 0,
        }),
      });

      const bodyText = await orRes.text();
      let bodyJson: Record<string, unknown> | null = null;
      try {
        bodyJson = JSON.parse(bodyText) as Record<string, unknown>;
      } catch {
        bodyJson = null;
      }

      if (!orRes.ok) {
        const errMsg =
          (bodyJson?.error as { message?: string } | undefined)?.message ||
          `OpenRouter retornou erro HTTP ${orRes.status}.`;
        const friendly =
          orRes.status === 401
            ? 'Chave de acesso OpenRouter inválida ou revogada (401).'
            : orRes.status === 402
              ? 'Saldo ou limite de créditos insuficiente na conta OpenRouter (402).'
              : orRes.status === 404
                ? `Modelo "${resolvedModel}" não encontrado no OpenRouter (404).`
                : errMsg;

        res.status(orRes.status === 403 ? 400 : orRes.status >= 500 ? 500 : orRes.status).json({
          error: friendly,
        });
        return;
      }

      res.json({
        ok: true,
        model: (bodyJson?.model as string) || resolvedModel,
        latencyMs: Date.now() - started,
      });
    } catch (err: unknown) {
      res.status(500).json({
        error:
          err instanceof Error
            ? `Falha ao conectar ao OpenRouter: ${err.message}`
            : 'Falha ao testar conexão com o OpenRouter.',
      });
    }
  });

  app.post('/api/analyze', async (req, res) => {
    const emptyLine = () => ({
      atual: null,
      anterior: null,
      ahPercent: null,
      avAtualPercent: null,
      avAnteriorPercent: null,
    });

    const extractJsonFromText = (raw: string): Record<string, unknown> => {
      const trimmed = raw.trim();
      const withoutFence = trimmed
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      try {
        return JSON.parse(withoutFence) as Record<string, unknown>;
      } catch {
        const start = withoutFence.indexOf('{');
        const end = withoutFence.lastIndexOf('}');
        if (start >= 0 && end > start) {
          return JSON.parse(withoutFence.slice(start, end + 1)) as Record<string, unknown>;
        }
        throw new Error('A IA retornou um formato inválido que não pôde ser interpretado como JSON.');
      }
    };

    const normalizeResult = (
      raw: Record<string, unknown>,
      fileName: string,
      providerInfo: { provedorIA: string; fallbackUsado: boolean; motivoFallback?: string }
    ) => {
      const meta = (raw.metadata as Record<string, unknown>) || {};
      const demos = (raw.demonstracoes as Record<string, unknown>) || {};
      const balanco = (demos.balanco as Record<string, unknown>) || {};
      const dre = (demos.dre as Record<string, unknown>) || {};
      const resumo = (raw.resumoExecutivo as Record<string, unknown>) || {};
      const riscos = (resumo.riscos as Record<string, unknown>) || {};
      const conclusao = (resumo.conclusaoExecutiva as Record<string, unknown>) || {};
      const destaques = (raw.destaques as Record<string, unknown>) || {};

      const normRisk = (key: string) => {
        const r = (riscos[key] as Record<string, unknown>) || {};
        const nivel = String(r.nivel || 'Moderado');
        const validNivel = ['Baixo', 'Moderado', 'Elevado', 'Crítico'].includes(nivel)
          ? nivel
          : 'Moderado';
        return {
          nivel: validNivel,
          justificativa: String(r.justificativa || 'Avaliação baseada nos dados extraídos.'),
        };
      };

      const alerts = Array.isArray(meta.alertasAuditoria)
        ? meta.alertasAuditoria.map(String)
        : [];

      return {
        metadata: {
          empresa: String(meta.empresa || 'Empresa Analisada'),
          periodoAtual: String(meta.periodoAtual || 'Atual'),
          periodoAnterior: meta.periodoAnterior ? String(meta.periodoAnterior) : null,
          moedaUnidade: String(meta.moedaUnidade || 'R$'),
          tipoDemonstracao: String(meta.tipoDemonstracao || 'Demonstrações Contábeis'),
          fonteArquivo: fileName,
          provedorIA: providerInfo.provedorIA,
          fallbackUsado: providerInfo.fallbackUsado,
          motivoFallback: providerInfo.motivoFallback,
          alertasAuditoria: alerts,
        },
        demonstracoes: {
          balanco: {
            ativoTotal: balanco.ativoTotal || emptyLine(),
            ativoCirculante: balanco.ativoCirculante || emptyLine(),
            disponivel: balanco.disponivel || emptyLine(),
            clientes: balanco.clientes || emptyLine(),
            estoques: balanco.estoques || emptyLine(),
            ativoNaoCirculante: balanco.ativoNaoCirculante || emptyLine(),
            imobilizado: balanco.imobilizado || emptyLine(),
            passivoCirculante: balanco.passivoCirculante || emptyLine(),
            passivoNaoCirculante: balanco.passivoNaoCirculante || emptyLine(),
            dividaOnerosaBruta: balanco.dividaOnerosaBruta || emptyLine(),
            patrimonioLiquido: balanco.patrimonioLiquido || emptyLine(),
          },
          dre: {
            receitaLiquida: dre.receitaLiquida || emptyLine(),
            custosCmv: dre.custosCmv || emptyLine(),
            lucroBruto: dre.lucroBruto || emptyLine(),
            despesasOperacionais: dre.despesasOperacionais || emptyLine(),
            ebit: dre.ebit || emptyLine(),
            resultadoFinanceiro: dre.resultadoFinanceiro || emptyLine(),
            despesaFinanceiraBruta: dre.despesaFinanceiraBruta || emptyLine(),
            depreciacaoAmortizacao: dre.depreciacaoAmortizacao || emptyLine(),
            lucroLiquido: dre.lucroLiquido || emptyLine(),
          },
        },
        resumoExecutivo: {
          paragrafo1Operacional: String(
            resumo.paragrafo1Operacional || 'Análise operacional concluída.'
          ),
          paragrafo2Financeiro: String(
            resumo.paragrafo2Financeiro || 'Análise de equilíbrio financeiro concluída.'
          ),
          paragrafo3Veredito: String(
            resumo.paragrafo3Veredito || 'Veredito gerencial gerado com base nas contas disponíveis.'
          ),
          riscos: {
            liquidez: normRisk('liquidez'),
            operacional: normRisk('operacional'),
            patrimonial: normRisk('patrimonial'),
            endividamento: normRisk('endividamento'),
            rentabilidade: normRisk('rentabilidade'),
          },
          conclusaoExecutiva: {
            situacaoAtual: String(conclusao.situacaoAtual || 'Ver diagnóstico acima.'),
            principalProblema: String(conclusao.principalProblema || 'Não especificado.'),
            principalRisco: String(conclusao.principalRisco || 'Não especificado.'),
            prioridadeCorrecao: String(conclusao.prioridadeCorrecao || 'Monitorar indicadores.'),
          },
        },
        indicadores: Array.isArray(raw.indicadores) ? raw.indicadores : [],
        destaques: {
          positivos: Array.isArray(destaques.positivos) ? destaques.positivos : [],
          atencao: Array.isArray(destaques.atencao) ? destaques.atencao : [],
        },
      };
    };

    const callOpenRouter = async (params: {
      apiKey: string;
      model: string;
      temperature: number;
      fileName: string;
      mimeType: string;
      extractedText?: string;
      pdfBase64?: string;
      userInstruction: string;
    }) => {
      const jsonContract = `
RETORNE EXCLUSIVAMENTE UM OBJETO JSON VÁLIDO (sem markdown) com esta estrutura exata:
{
  "metadata": {
    "empresa": "string",
    "periodoAtual": "string",
    "periodoAnterior": "string | null",
    "moedaUnidade": "string",
    "tipoDemonstracao": "string",
    "alertasAuditoria": ["string"]
  },
  "demonstracoes": {
    "balanco": {
      "ativoTotal": { "atual": number|null, "anterior": number|null, "ahPercent": number|null, "avAtualPercent": number|null, "avAnteriorPercent": number|null },
      "ativoCirculante": ..., "disponivel": ..., "clientes": ..., "estoques": ...,
      "ativoNaoCirculante": ..., "imobilizado": ..., "passivoCirculante": ...,
      "passivoNaoCirculante": ..., "dividaOnerosaBruta": ..., "patrimonioLiquido": ...
    },
    "dre": {
      "receitaLiquida": ..., "custosCmv": ..., "lucroBruto": ..., "despesasOperacionais": ...,
      "ebit": ..., "resultadoFinanceiro": ..., "despesaFinanceiraBruta": ...,
      "depreciacaoAmortizacao": ..., "lucroLiquido": ...
    }
  },
  "resumoExecutivo": {
    "paragrafo1Operacional": "string",
    "paragrafo2Financeiro": "string",
    "paragrafo3Veredito": "string",
    "riscos": {
      "liquidez": { "nivel": "Baixo|Moderado|Elevado|Crítico", "justificativa": "string" },
      "operacional": { "nivel": "Baixo|Moderado|Elevado|Crítico", "justificativa": "string" },
      "patrimonial": { "nivel": "Baixo|Moderado|Elevado|Crítico", "justificativa": "string" },
      "endividamento": { "nivel": "Baixo|Moderado|Elevado|Crítico", "justificativa": "string" },
      "rentabilidade": { "nivel": "Baixo|Moderado|Elevado|Crítico", "justificativa": "string" }
    },
    "conclusaoExecutiva": {
      "situacaoAtual": "string",
      "principalProblema": "string",
      "principalRisco": "string",
      "prioridadeCorrecao": "string"
    }
  },
  "indicadores": [
    {
      "id": "liquidez_corrente|liquidez_seca|liquidez_imediata|capital_giro_liquido|endividamento_geral|participacao_capital_terceiros|imobilizacao_pl|composicao_endividamento|margem_bruta|margem_operacional|margem_liquida|roa|roe",
      "categoria": "liquidez|estrutura|rentabilidade",
      "nome": "string",
      "valorAtual": number|null,
      "valorAnterior": number|null,
      "unidade": "indice|percentual|moeda",
      "status": "Saudável|Atenção|Crítico|Indisponível",
      "interpretacao": "string",
      "formula": "string",
      "memoriaCalculo": "string"
    }
  ],
  "destaques": {
    "positivos": [{ "titulo": "string", "conta": "string", "variacaoTexto": "string", "impactoFinanceiro": "string", "analise": "string" }],
    "atencao": [{ "titulo": "string", "conta": "string", "variacaoTexto": "string", "severidade": "Atenção|Crítico", "analise": "string", "recomendacao": "string" }]
  }
}`;

      const userContent = params.pdfBase64
        ? [
            {
              type: 'text',
              text: `${params.userInstruction}\n${jsonContract}`,
            },
            {
              type: 'file',
              file: {
                filename: params.fileName,
                file_data: `data:application/pdf;base64,${params.pdfBase64}`,
              },
            },
          ]
        : `${params.userInstruction}\n${jsonContract}\n\n--- CONTEÚDO EXTRAÍDO DA DEMONSTRAÇÃO ---\n\n${params.extractedText}`;

      const executeRequest = async (useJsonFormat: boolean) => {
        const payload: Record<string, unknown> = {
          model: params.model,
          temperature: params.temperature,
          messages: [
            { role: 'system', content: SYSTEM_INSTRUCTION },
            { role: 'user', content: userContent },
          ],
        };
        if (useJsonFormat) {
          payload.response_format = { type: 'json_object' };
        }
        return fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${params.apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
            'X-Title': 'FinSight Contabil AI',
          },
          body: JSON.stringify(payload),
        });
      };

      let orRes = await executeRequest(true);
      if (!orRes.ok && orRes.status === 400) {
        // Alguns modelos no OpenRouter não aceitam response_format; tenta sem o parâmetro
        orRes = await executeRequest(false);
      }

      const rawBody = await orRes.text();
      let parsedBody: Record<string, unknown> | null = null;
      try {
        parsedBody = JSON.parse(rawBody) as Record<string, unknown>;
      } catch {
        parsedBody = null;
      }

      if (!orRes.ok) {
        const msg =
          (parsedBody?.error as { message?: string } | undefined)?.message ||
          `Erro HTTP ${orRes.status} na API OpenRouter.`;
        const err = new Error(msg) as Error & { status?: number };
        err.status = orRes.status;
        throw err;
      }

      const choices = parsedBody?.choices as Array<{ message?: { content?: string } }> | undefined;
      const content = choices?.[0]?.message?.content;
      if (!content || !content.trim()) {
        throw new Error('O modelo secundário no OpenRouter retornou uma resposta vazia.');
      }

      return extractJsonFromText(content);
    };

    try {
      const { fileName, mimeType, extractedText, pdfBase64, openRouterFallback } = req.body ?? {};
      if (!fileName || (!extractedText && !pdfBase64)) {
        res.status(400).json({
          error: 'Envie o nome do arquivo e o conteúdo extraído ou o PDF em base64 para análise.',
        });
        return;
      }

      const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
      const fallbackEnabled =
        typeof openRouterFallback?.enabled === 'boolean'
          ? openRouterFallback.enabled
          : Boolean(process.env.OPENROUTER_API_KEY?.trim());
      const openRouterKey =
        (typeof openRouterFallback?.apiKey === 'string' && openRouterFallback.apiKey.trim()) ||
        process.env.OPENROUTER_API_KEY?.trim() ||
        '';
      const openRouterModel =
        (typeof openRouterFallback?.model === 'string' && openRouterFallback.model.trim()) ||
        process.env.OPENROUTER_MODEL?.trim() ||
        'openai/gpt-4o-mini';
      const openRouterTemp =
        typeof openRouterFallback?.temperature === 'number'
          ? openRouterFallback.temperature
          : 0.1;
      const forceFallback = Boolean(openRouterFallback?.forceFallback);

      const userInstruction = `Analise as demonstrações contábeis do arquivo "${fileName}" (${mimeType || 'documento'}).
Extraia os saldos do Balanço Patrimonial e da DRE para o período atual e anterior (se houver), execute Análise Horizontal e Vertical, calcule todos os 13 indicadores fundamentalistas com fórmulas e memórias de cálculo exatas, classifique os riscos e redija o diagnóstico executivo em 3 parágrafos além dos destaques positivos e pontos de atenção.
Lembre-se: NUNCA invente valores ausentes; sinalize ausências em alertasAuditoria e retorne null nos campos e indicadores dependentes.`;

      // Execução direta via OpenRouter caso usuário tenha ativado modo direto de teste
      if (forceFallback) {
        if (!openRouterKey) {
          res.status(400).json({
            error:
              'Modo direto OpenRouter ativado, mas nenhuma chave OpenRouter foi informada ou configurada no servidor.',
          });
          return;
        }
        const orJson = await callOpenRouter({
          apiKey: openRouterKey,
          model: openRouterModel,
          temperature: openRouterTemp,
          fileName,
          mimeType: mimeType || 'application/octet-stream',
          extractedText,
          pdfBase64,
          userInstruction,
        });
        res.json(
          normalizeResult(orJson, fileName, {
            provedorIA: `OpenRouter (${openRouterModel})`,
            fallbackUsado: true,
            motivoFallback: 'Execução direta via camada secundária OpenRouter.',
          })
        );
        return;
      }

      // Tentativa Principal: Gemini
      let primaryError: unknown = null;
      if (geminiApiKey) {
        try {
          const ai = new GoogleGenAI({
            apiKey: geminiApiKey,
            httpOptions: {
              headers: {
                'User-Agent': 'aistudio-build',
              },
            },
          });

          const contents = pdfBase64
            ? {
                parts: [
                  {
                    inlineData: {
                      mimeType: 'application/pdf',
                      data: pdfBase64,
                    },
                  },
                  { text: userInstruction },
                ],
              }
            : `${userInstruction}\n\n--- CONTEÚDO EXTRAÍDO DA DEMONSTRAÇÃO ---\n\n${extractedText}`;

          const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

          const callModel = async (modelName: string, level: ThinkingLevel) =>
            ai.models.generateContent({
              model: modelName,
              contents,
              config: {
                systemInstruction: SYSTEM_INSTRUCTION,
                responseMimeType: 'application/json',
                responseSchema,
                thinkingConfig: {
                  thinkingLevel: level,
                },
              },
            });

          const attempts: { model: string; level: ThinkingLevel; delayMs: number }[] = [
            { model: 'gemini-4-hydrogen', level: ThinkingLevel.MEDIUM, delayMs: 0 },
            { model: 'gemini-4-hydrogen', level: ThinkingLevel.LOW, delayMs: 1200 },
            { model: 'gemini-3.1-flash-lite', level: ThinkingLevel.LOW, delayMs: 1500 },
          ];

          let response;
          let lastErr: unknown;

          for (const attempt of attempts) {
            if (attempt.delayMs > 0) {
              await sleep(attempt.delayMs);
            }
            try {
              response = await callModel(attempt.model, attempt.level);
              break;
            } catch (err: unknown) {
              lastErr = err;
              const status = (err as { status?: number })?.status;
              const isTransient =
                status === 503 || status === 429 || status === 500 || status === 504;
              if (!isTransient) {
                throw err;
              }
              console.warn(
                `Tentativa com ${attempt.model} falhou (status ${status ?? 'desconhecido'}).`
              );
            }
          }

          if (!response) {
            throw lastErr;
          }

          const rawText = (response.text ?? '').trim();
          if (!rawText) {
            throw new Error('O motor principal retornou uma resposta vazia.');
          }

          const parsed = extractJsonFromText(rawText);
          res.json(
            normalizeResult(parsed, fileName, {
              provedorIA: 'Gemini Principal',
              fallbackUsado: false,
            })
          );
          return;
        } catch (err: unknown) {
          primaryError = err;
          console.warn(
            'Erro na IA principal (Gemini). Verificando fallback OpenRouter...',
            (err as { message?: string })?.message || err
          );
        }
      } else {
        primaryError = new Error(
          'A chave GEMINI_API_KEY não está configurada no ambiente do servidor.'
        );
      }

      // Acionamento automático do Fallback OpenRouter se estiver ativo e configurado
      if (fallbackEnabled && openRouterKey) {
        try {
          const reasonMsg =
            (primaryError as { message?: string })?.message ||
            'Falha na execução do motor principal';
          const orJson = await callOpenRouter({
            apiKey: openRouterKey,
            model: openRouterModel,
            temperature: openRouterTemp,
            fileName,
            mimeType: mimeType || 'application/octet-stream',
            extractedText,
            pdfBase64,
            userInstruction,
          });
          res.json(
            normalizeResult(orJson, fileName, {
              provedorIA: `OpenRouter Fallback (${openRouterModel})`,
              fallbackUsado: true,
              motivoFallback: reasonMsg.slice(0, 180),
            })
          );
          return;
        } catch (fallbackErr: unknown) {
          console.error('Erro também no fallback OpenRouter:', fallbackErr);
          const fbMsg =
            (fallbackErr as { message?: string })?.message ||
            'Falha na IA secundária OpenRouter.';
          res.status(500).json({
            error: `O motor principal falhou e o fallback OpenRouter (${openRouterModel}) também retornou erro: ${fbMsg}`,
          });
          return;
        }
      }

      throw primaryError;
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      console.error('Erro ao processar análise financeira:', err);

      const upstreamStatus = typeof errorObj?.status === 'number' ? errorObj.status : 500;

      // IMPORTANTE: Nunca retorne 403, 502, 503 ou 504 diretamente para o nginx,
      // pois o proxy intercepta esses códigos e substitui o JSON por warmup.html / forbidden.html.
      let safeStatus = 500;
      let friendlyMessage =
        errorObj?.message || 'Erro interno ao processar o documento financeiro.';

      if (upstreamStatus === 400) {
        safeStatus = 400;
      } else if (upstreamStatus === 429) {
        safeStatus = 429;
        friendlyMessage =
          'Limite temporário de requisições da API atingido. Aguarde alguns segundos ou configure a aba Fallback OpenRouter.';
      } else if (upstreamStatus === 503 || upstreamStatus === 504 || upstreamStatus === 502) {
        safeStatus = 500;
        friendlyMessage =
          'O serviço de análise por IA está temporariamente sobrecarregado. Aguarde alguns segundos ou ative a aba Fallback OpenRouter.';
      } else if (upstreamStatus === 403) {
        safeStatus = 500;
        friendlyMessage =
          'Permissão negada na API Gemini. Verifique a chave GEMINI_API_KEY ou ative a aba Fallback OpenRouter.';
      }

      res.status(safeStatus).json({
        error: friendlyMessage,
      });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Rota de API não encontrada.' });
  });

  app.use(
    (
      err: { status?: number; type?: string; message?: string },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (!err) {
        next();
        return;
      }
      if (err.type === 'entity.too.large') {
        res.status(413).json({
          error:
            'O arquivo enviado excede o limite máximo permitido pelo servidor. Envie um arquivo menor (até 15 MB).',
        });
        return;
      }
      res.status(err.status || 400).json({
        error: err.message || 'Erro ao interpretar os dados da requisição.',
      });
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`FinSight Contábil AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
