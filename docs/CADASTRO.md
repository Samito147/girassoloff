# Cadastro e sessão Girassol
Para o servidor HTTPS da empresa, siga [o guia de rede](REDE.md).


## Atualização de um banco em uso

1. Confira o projeto ljrmaujdwgzxwmkoaeoj e o backup. Aplique somente [20260603000000_profiles.sql](../supabase/migrations/20260603000000_profiles.sql) no [SQL Editor](https://supabase.com/dashboard/project/ljrmaujdwgzxwmkoaeoj/sql/new). Execute uma vez. A migração mantém as vendas e identifica perfis que parecem usar o login. Para banco vazio use o guia de primeira instalação em supabase/README.md.
2. No Auth, mantenha o provedor de e-mail habilitado e o cadastro público desativado. O servidor cria a conta já confirmada pela API administrativa. Não é necessário desativar globalmente a confirmação de e-mail.
3. Crie uma chave secreta exclusiva do servidor no [painel de chaves](https://supabase.com/dashboard/project/ljrmaujdwgzxwmkoaeoj/settings/api-keys). Use uma chave do tipo sb_secret_. Não use a chave publicável ou um token pessoal da CLI. A chave administrativa pode ignorar RLS. Não envie por chat, não coloque em variáveis VITE_, no código, no Git ou em uma pasta sincronizada.
4. No Windows do servidor local, pesquise **Editar as variáveis de ambiente da sua conta**. Em Variáveis de usuário clique em Nova. Use o nome SUPABASE_SECRET_KEY e cole a chave no valor. Confirme, feche o Git Bash e o VS Code e abra-os novamente. Use uma conta de sistema confiável e privada. Não distribua a chave entre os vendedores. Somente a máquina que oferece o cadastro precisa dela.
5. Na pasta do projeto execute git pull --ff-only, npm ci e npm run dev. Use http://localhost:5175 sempre no mesmo perfil do navegador. Acesse Criar conta, informe nome completo, e-mail, senha e repetição. Após o sucesso, entre com a senha. Cada novo usuário vê os registros da empresa e corrige suas próprias vendas.
6. O navegador mantém a sessão do Supabase e tenta renovar os tokens. Não salva a senha pelo aplicativo. Em computador compartilhado use Sair. A limpeza do armazenamento do site, troca de porta ou navegador, sessão revogada, políticas de expiração e navegação privada podem exigir novo login.

## Segurança do servidor

O cadastro de desenvolvimento aceita apenas requisições de mesma origem no loopback. Não exponha o servidor Vite ou sua porta por túnel. O cliente envia uma senha por requisição. A repetição serve para validação local. O servidor atribui a marca de membro por app_metadata. A função SQL cria o perfil ativo sem permissão administrativa. A identidade no histórico e no PDF vem do perfil relacionado ao UUID original. A correção do nome não reescreve as fotografias históricas de auditoria.

Para Vercel, o endpoint fica fechado por padrão. Antes de habilitá-lo proteja o domínio inteiro, inclusive /api/register e URLs alternativas, com autenticação na infraestrutura e limitação de requisições. Só então configure SUPABASE_SECRET_KEY e GIRASSOL_PRIVATE_ORIGIN no servidor (origem HTTPS exata, sem barra final). A conferência de Origin não substitui a proteção do servidor. Hospedagem estática de dist sozinha não oferece cadastro. A chave secreta deve ser do mesmo projeto usado pelo cliente.
