# Data da venda

20 testes Node aprovados. O Chromium confirmou que a correção para 29/02/2020 transfere a venda para fevereiro de 2020 no painel e no PDF analítico. O PostgreSQL em memória preservou o instante de cadastro e rejeitou datas futuras e inválidas. Testes de sessão, HTTPS, formatação e compilação aprovados.

# Outros custos

19 testes Node aprovados. O Chromium validou o cadastro e a correção de duas despesas no mesmo projeto, a troca de categoria e a leitura dos valores no painel e no PDF analítico. O teste HTTPS, a formatação e a compilação passaram. A migração foi testada em ambiente isolado.

O teste da migração usa 32 vendas anteriores, incluindo uma de serviço avulso. O total vendido permanece em R$ 86.500 e o lucro em R$ 31.500. No novo projeto de teste, gasolina e hospedagem somam R$ 200. O JavaScript e o PostgreSQL em memória calculam R$ 3.100 em custos, R$ 1.300 de lucro e 29,55% de margem sobre R$ 4.400. O banco recusa novos serviços avulsos e despesas em vendas de produtos.

# Cadastro e sessão

16 testes Node passaram. A suíte Chromium verificou cadastro com senhas divergentes, sucesso, mensagens de login e geração de PDF, vendas e correções. Em perfil persistente, três execuções do Chromium comprovaram a restauração da sessão e a necessidade de login após sair. O transporte do Auth foi simulado. Os testes de banco verificaram a função de perfil com e sem marca administrativa de admissão e a conclusão do nome uma única vez. O endpoint sem chave retornou 503 como previsto. Formatação e build passaram. Nenhuma conta foi criada no Supabase remoto. [Cadastro no celular](evidencias/cadastro-mobile.png) e [no desktop](evidencias/cadastro-desktop.png).

# Revisão Girassol

15 testes Node aprovados, incluindo provisionamento local de um único perfil a partir da conta Auth, zero vendas iniciais, código 1 na primeira venda e projeto sem título. Banco de teste descartável. A autenticação real e o conteúdo do projeto remoto ainda não foram verificados. A CLI foi inicializada e o vínculo exige token de acesso.
Playwright passou em 360, 390, 768, 1024, 1440 e 1920 px, incluindo as animações, o autor, o envio sem título, os toasts e os PDFs. Build e formatação aprovados. Os erros 400 do teste de navegador foram simulados.

[Login](evidencias/login-desktop.png) · [Painel vazio](evidencias/painel-zerado.png) · [Dashboard desktop](evidencias/dashboard-1920.png) · [Vendas](evidencias/projeto-1440.png) · [Mobile](evidencias/dashboard-390.png) · [Carregamento](evidencias/loading.png)

As capturas são de testes isolados. O modo de demonstração foi removido. Os gráficos e os PDFs de exemplo usam apenas as fixtures dos testes. A marca é uma adaptação vetorial da referência enviada. A composição horizontal é ativada a partir de 900 px e o conteúdo chega a 1480 px. As capturas abaixo foram atualizadas e o histórico técnico da primeira versão permanece para referência.

# Relatório técnico · COM-00.01

Ambiente Debian 13, Node 24.22.3, npm 11.19.1, Chromium e Poppler. Raiz /workspace/girassoloff, origin Samito147/girassoloff, branch work inicialmente sem commits nem arquivos. Girassol Dev Center e vínculos Supabase ausentes. Desenvolvimento local com ferramentas nativas. Nenhum arquivo preexistente modificado.

## Implementação

- index.html, src/app.js, src/ui.js e src/style.css fornecem sessão, navegação, componentes e Titanium. Vite, HTML, CSS, módulos ES, Inter local e Lucide.
- src/api.js integra Supabase JS e reconcilia tentativas. src/sales.js implementa formulário e correções. src/dashboard.js agrupa dados e gera SVG. src/report.js produz A4 com jsPDF e AutoTable.
- src/finance.js usa quantidade até 999999,999 e valores unitários até 9999999,99. Multiplicação inteira com BigInt, arredondamento de cada subtotal ao centavo, meio para cima. Banco com numeric e round, totais em centavos. Soma fora do intervalo inteiro seguro é rejeitada. Limite da interface de 99 produtos e um serviço. Margem usa lucro dividido pela receita consolidada, indisponível com receita zero. Ticket médio arredondado ao centavo.
- Migração em supabase/migrations, configuração em vite.config.js, vercel.json, package.json e lockfile. Testes em tests, documentação e capturas em docs. As dependências de teste PGlite, Playwright e Prettier não são dependências da aplicação publicada.

## Verificações realizadas

- npm ci, npm run check, npm run build e npm audit passaram. Auditoria npm sem vulnerabilidades reportadas. Inspeção do bundle sem dados das fixtures, endpoint de demonstração ou padrões de credencial privada pesquisados. O SDK contém o prefixo literal de tipo de chave secreta para validação.
- 14 testes Node aprovados. Incluem quantidades, arredondamento, zero, perda, entradas inválidas, ticket, datas e consolidação de 23%. Projeto de referência com receita de R$ 4.400,00, custos de R$ 2.900,00, lucro de R$ 1.500,00 e margem de 34,09%.
- Migração executada com PGlite e papéis anon e authenticated. Identidade auth.uid simulada. Conferidos bloqueio anônimo e inativo, leitura compartilhada, autoria, tentativas de manipular totais e categoria, falha do segundo item sem órfãos, auditoria, edição administrativa e bloqueio de terceiros.
- PostgreSQL 17.12 isolado, dez conexões reais. Dez envios da mesma chave geraram uma venda, dez chaves independentes geraram códigos distintos e uma única edição concorrente venceu. Para reproduzir tests/concurrency.js use exclusivamente um cluster descartável novo. No Linux x64 instale pg e @embedded-postgres/linux-x64@17.12.0-beta.19 com npm --prefix /tmp/com-pg em diretório privado vazio. Use os binários native/bin desse pacote para initdb com autenticação local trust, host reject e UTF8. Inicie postgres sem TCP com -h '' e -k /tmp/com-pg. Execute node tests/concurrency.js na raiz e encerre o cluster. O teste cria papéis e esquema auth locais.
- Playwright testou o SDK com respostas HTTP fictícias para credenciais aceitas, recusadas, expiração e logout. No modo demonstração testou navegação, categorias, inclusão e remoção, resumo, validação, falha de rede, reenvio, clique duplicado, atualização, consulta, texto HTML inerte e correção. As respostas 400 e interrupções de rede foram provocadas nos testes negativos. O Poppler avisou sobre cache de fontes sem escrita e gerou as imagens.
- PDFs executivo, analítico com 32 registros em seis páginas, filtrado e vazio gerados e lidos. Conferidos valores, acentos, emissor e paginação por extração, com inspeção visual amostral. Não houve inspeção individual de cada página nem teste de carga em escala de produção.
- Demonstração verificada no servidor da porta 5173 com 32 registros, R$ 86.500,00 em vendas, R$ 42.300,00 em materiais, R$ 12.700,00 em serviços e 36,42% de margem.

## Homologação visual

Abra [Dashboard](evidencias/dashboard-768.png), [celular](evidencias/dashboard-390.png), [login](evidencias/login-desktop.png), [projeto](evidencias/projeto.png), [produto](evidencias/produto.png), [serviço avulso da versão anterior](evidencias/servico.png), [consulta](evidencias/consulta.png), [Executivo](evidencias/Executivo.pdf) e [Analítico](evidencias/Analítico.pdf). As demais larguras e telas estão em evidencias.

Confira cabeçalho, abas, ordem 2 × 2, anel, barras, registros, campos por categoria e totais nos PDFs. Comparação visual com a imagem enviada do Dashboard, sem comparação pixel a pixel. O gráfico usa seis faixas de dias do mês ou sete dias individuais conforme o filtro. A distribuição difere dos meses da imagem ilustrativa. A faixa de demonstração sinaliza dados temporários. O container tem máximo de 768 px. As capturas em 360, 390, 768, 1024 e 1440 px verificaram ausência de rolagem horizontal no Dashboard e no formulário de projeto. As outras telas seguiram o contrato escrito. Faltam aceite humano, auditoria completa de acessibilidade e validação em aparelhos físicos.

## Rede interna e autenticação

18 testes Node passaram, além de build, Playwright e persistência da sessão. O erro simulado invalid_credentials produziu a mensagem específica de senha ou e-mail incorretos. Em Linux, npm run test:rede gera certificados temporários e usa um IP privado local disponível. O proxy do Chromium da nuvem não alcança o próprio IP. Nesse teste, as requisições do navegador para a origem local são transportadas pelo cliente HTTPS do Node com verificação obrigatória do certificado e do IP contra a autoridade temporária. Verificados cadastro, login, venda, sessão, arquivos privados inacessíveis e reutilização de certificados. As chamadas ao Supabase foram simuladas com banco de teste em memória. Sem teste na rede física da empresa, no Windows ou no Supabase real.
