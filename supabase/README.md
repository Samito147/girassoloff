# Primeiro acesso ao banco Girassol

Use o projeto ljrmaujdwgzxwmkoaeoj. A chave pública do cliente não pode criar tabelas.

1. Confirme que em Authentication → Users existe somente a conta do proprietário. Desative novos cadastros públicos nas configurações de autenticação. Para exibir o nome no histórico, o perfil usa full_name, depois name dos metadados e por último o trecho do e-mail antes do @. É possível corrigir o nome na coluna name de public.profiles pelo painel administrativo.
2. Em um banco novo, abra [INSTALAR.sql](INSTALAR.sql), copie o conteúdo completo e execute uma única vez no [SQL Editor](https://supabase.com/dashboard/project/ljrmaujdwgzxwmkoaeoj/sql/new). O script cria tabelas, políticas e funções e habilita o perfil da única conta como usuário comum. Não altera senhas. A instalação é transacional. Ela para se já houver as tabelas ou se o número de contas for diferente de um.
3. Confira o resultado no editor com a consulta abaixo. Espere um perfil ativo e zero vendas.

```sql
select (select count(*) from public.profiles where active) as perfis_ativos,
       (select count(*) from public.sales) as vendas;
```

Se houver dados anteriores, investigue antes de qualquer limpeza. Este script não apaga vendas nem usuários. Se a migração inicial já foi instalada, aplique somente a migração pendente em migrations e, apenas se ainda faltar o perfil único em banco vazio, initial-profile.sql. Não execute o instalador completo e as migrações separadas no mesmo banco. O SQL Editor não preenche o histórico da CLI. Concilie esse histórico antes de usar db push.

Para regenerar INSTALAR.sql, use npm run sql. A pasta migrations contém a estrutura de banco. initial-profile.sql só deve ser usado na primeira ativação, depois de confirmar a identidade do proprietário. Usuários adicionais precisam de aprovação individual em profiles. Nunca use chaves administrativas no frontend.
