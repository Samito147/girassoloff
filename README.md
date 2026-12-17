# Girassol Energia Solar · Controle comercial

## Rede da empresa

Siga [a instalação HTTPS na porta 5175](docs/REDE.md) e use `npm run rede` no computador servidor. O modo de desenvolvimento é reservado ao próprio PC.

Dashboard e Vendas com autenticação do Supabase. Resultado bruto comercial simplificado em reais. O aplicativo não possui dados de demonstração e grava no projeto conectado.

## Cadastro e atualização

[Configurar cadastro privado, nomes e sessão](docs/CADASTRO.md). Aplique as migrações pendentes na ordem do nome.

### Data da venda

Com a atualização de outros custos já instalada, pare o servidor e execute uma vez [20260605000000_sale_date.sql](supabase/migrations/20260605000000_sale_date.sql) no [SQL Editor](https://supabase.com/dashboard/project/ljrmaujdwgzxwmkoaeoj/sql/new). Atualize o código com `git pull --ff-only`, execute `npm run rede` e recarregue os navegadores. A migração atribui às vendas existentes o dia original do cadastro no horário da Bahia.

Escolha a data da venda antes de registrar ou corrigir. O painel abre o mês da venda após salvar. Os meses anteriores com vendas ficam disponíveis também no relatório. A consulta mantém a data e hora originais do cadastro separadas.

### Outros custos de projetos

Se ainda faltar a atualização de outros custos, interrompa o servidor e execute primeiro [20260604000000_other_costs.sql](supabase/migrations/20260604000000_other_costs.sql) uma vez no [SQL Editor](https://supabase.com/dashboard/project/ljrmaujdwgzxwmkoaeoj/sql/new). Atualize o código, reinicie com `npm run rede` e recarregue os navegadores. O instalador completo é exclusivo para bancos novos.

Em Projeto, use **Adicionar custo** para cada despesa. Os valores entram nos custos diretos junto com materiais e mão de obra, sem alterar a receita. Vendas anteriores mantêm seus totais e podem ser corrigidas. Novas vendas aceitam Projeto ou Produto.

## Primeiro acesso

1. O proprietário deve preparar o banco uma vez conforme [instalação do Supabase](supabase/README.md). Se a instalação já foi concluída, pule esta etapa.
2. Na raiz do projeto, com Node 24 e npm 11, execute `npm ci` e depois `npm run dev`. Abra o endereço indicado pelo Vite e use o e-mail e a senha cadastrados. O comando antigo `npm run demo` também abre o login real.
3. Confira o nome do usuário e os totais do painel. Uma venda enviada com sucesso fica registrada no Supabase. Evite dados fictícios. Não há exclusão pela interface.

## Testes isolados

- `npm test` testa o motor financeiro, as regras de acesso e o SQL em memória.
- `npm run e2e` usa Chromium, porta 5188 e Poppler (pdftotext, pdftoppm). Configure CHROMIUM_PATH se necessário. Usa transporte de teste do SDK e PostgreSQL em memória. Atualiza docs/evidencias com dados fictícios.
- `npm run check` verifica formatação. `npm run build` gera dist.
- [Implantação e segurança](docs/DEPLOYMENT.md) · [Testes](docs/TEST_REPORT.md) · [Progresso](docs/ROADMAP.md)
