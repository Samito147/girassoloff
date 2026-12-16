# Comercial · COM-00.01 REV02

Controle de resultado bruto simplificado de uma empresa. Há duas abas, Dashboard e Vendas. Os valores não representam caixa, lucro líquido ou DRE. Nome provisório centralizado em src/finance.js.

## Abrir

No computador da nuvem, use http://localhost:5173/ e **Abrir demonstração** quando o servidor de demonstração estiver ativo. O endereço é interno. A demonstração tem 32 vendas fictícias, usa PostgreSQL em memória, perde alterações ao reiniciar e nunca deve receber dados reais.

Para reproduzir, use Node 24 e npm 11 na raiz. Execute `npm ci`, depois `npm run demo` para demonstração ou `npm run dev` para Supabase. Confira a porta indicada pelo Vite. O modo normal bloqueia o login sem configuração. A página única trata a sessão sem rotas extras.

## Verificar

- `npm run check` verifica formatação. `npm test` executa testes financeiros e PostgreSQL em memória.
- `npm run e2e` requer porta 5188 livre, Chromium em /usr/bin/chromium ou CHROMIUM_PATH e Poppler (pdftotext, pdftoppm). Recria docs/evidencias com dados fictícios.
- `npm run build` gera dist. O build exclui o servidor de demonstração.
- [Implantação, segurança e recuperação](docs/DEPLOYMENT.md)
- [Relatório técnico e evidências](docs/TEST_REPORT.md)
- [Cronograma e retomada](docs/ROADMAP.md)
