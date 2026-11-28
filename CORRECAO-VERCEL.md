# Correção HTTP 404 — FinSight Contábil AI

## Publicação
O projeto mantém Vite para o front-end. As funções em `api/` exportam o aplicativo Express compartilhado em `backend/app.ts`, sem iniciar uma porta HTTP na Vercel. O servidor local continua disponível por `npm run dev`.

1. Extraia este ZIP. Copie **o conteúdo** da pasta `analista-balan-o-main` para a raiz do repositório GitHub existente (incluindo `api/`, `backend/`, `src/`, `server.ts` e `vercel.json`). Não envie chaves ou arquivos `.env` reais.
2. Na Vercel, em Settings > Environment Variables, configure `GEMINI_API_KEY` e/ou `OPENROUTER_API_KEY`, conforme o provedor utilizado. `OPENROUTER_MODEL` é opcional. `APP_URL` pode ser `https://analistadebalancoelys.vercel.app`.
3. Confirme o commit e aguarde o deployment automático. Se alterar variáveis após o build, faça novo deployment. Teste primeiro em preview, se possível.
4. Abra `/api/health` (esperado: HTTP 200 e `{"ok":true}`) e `/api/openrouter/status` (esperado: HTTP 200, `serverConfigured` booleano e `defaultModel`). Um `false` significa ausência da chave OpenRouter no servidor, não falha da rota.
5. Teste o envio de um PDF pequeno fictício e o teste OpenRouter pela interface. Não use dados reais até configurar autenticação e revisar privacidade.

## Limites e segurança
- O corpo JSON é limitado preventivamente a 4.000.000 bytes; PDFs a 2.800.000 bytes, por causa do base64. Outros formatos mantêm limite local de 15 MiB e dependem do tamanho do texto extraído. A função de análise tem duração configurada em 60 segundos; análises mais longas podem expirar.
- As rotas originais não implementam autenticação nem rate limiting. Antes de uso real, restrinja acesso e proteja as chaves e os dados contábeis; endpoints públicos com chave de servidor podem gerar consumo indevido. Não publique documentos reais nem credenciais no GitHub.
- Não houve teste de integração/build neste ambiente: as dependências não estavam disponíveis no cache npm. As mudanças foram verificadas por inspeção e sintaxe TypeScript, sem chamada a provedores nem publicação em produção.
