# Implantação, banco e recuperação

1. Siga [o guia de instalação](../supabase/README.md) no projeto dedicado à empresa. Confirme backup, política de administradores e desativação de cadastro público.
2. O cliente em src/api.js usa a URL e a chave publicável da Girassol. Para outro ambiente, forneça em conjunto VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY em .env.local ou nas variáveis de build. Nunca preencha VITE_ com senha, service role ou token de administração. A CSP permite Supabase em HTTPS.
3. Teste com duas contas comuns e uma administrativa no projeto autorizado. Confira login, expiração, acesso negado para inativo, leitura compartilhada, escrita somente por RPC, correções, autoria original, histórico e PDFs. Revalide limites do PostgREST e carga com volumes representativos.
4. Com autorização de publicação, envie o commit revisado ao repositório confirmado e configure a raiz na Vercel, Node 24, npm ci, npm run build e saída dist. Configure variáveis por ambiente antes de reconstruir. Confira a página raiz, sessão, cabeçalhos e relatórios no destino. Não exponha o servidor Vite nem os testes.

## Segurança e transações

profiles controla acesso, sales usa UUID e código identity, sale_items guarda produtos e serviço (name é o técnico em S), sale_history conserva ator, chave, payload e estados completos. RLS exige perfil ativo para leitura compartilhada da empresa, inclusive histórico. Não há isolamento entre empresas no mesmo banco. Não há escrita direta de usuários. A função save_sale usa auth.uid(), search_path vazio, privilégios restritos e valida categoria, itens e versão. Admin pode corrigir vendas de terceiros. Erros revertem a operação. Uma chave por ator é serializada com trava transacional e retorna o recibo original se o conteúdo coincidir. A correção bloqueia a venda e exige a versão corrente. A sequência pode ter lacunas.

O navegador guarda um hash e a chave da tentativa pendente no armazenamento local. Se houver dúvida após envio, mantenha o conteúdo original e tente novamente no mesmo navegador para consultar o recibo antes da escrita. Antes de mudar conteúdo, limpar dados ou trocar de dispositivo, confira a venda no Dashboard e o histórico por canal autorizado. Uma edição concorrente exige reabrir a versão atual. Não existe exclusão na interface.

snapshot retorna um JSON com os registros desde o mês anterior em uma única consulta. O Dashboard e os PDFs usam a mesma fotografia. Atualize o Dashboard para capturar alterações feitas por terceiros. Os períodos são civis em America/Bahia, início inclusivo e fim exclusivo. O PDF indica o limite exclusivo. O volume da resposta e o consumo de memória crescem com os itens. Antes de ampliar o uso, meça latência e tamanho e considere agregação no servidor.

## Recuperação

Recupere o código do commit local ou do pacote de entrega, preserve alterações locais, reinstale com o lockfile e repita as verificações do README. Os dados da aplicação são persistentes e independem do processo Vite. Em produção suspenda novas gravações durante incidentes, preserve recibos, volte à versão compatível da aplicação e restaure o backup em ambiente separado para conferência. Reconcilie vendas, itens e histórico antes de redirecionar o tráfego. Não remova tabelas para tentar reaplicar a migração.
