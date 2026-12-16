-- Executar somente no primeiro provisionamento, com a conta já criada pelo proprietário.
do $$
begin
 if (select count(*) from auth.users) <> 1 or exists(select from public.profiles)
    or exists(select from public.sales) then
   raise exception 'Esperava uma conta Auth e nenhum perfil ou venda. Verifique o projeto.';
 end if;
 insert into public.profiles(id,name,active,admin,needs_name)
 select id,coalesce(full_name,'Nome pendente'),true,false,full_name is null
 from (select id,case when length(n)<=80 and n not like '%@%' and position(' ' in n)>0 then n end as full_name
 from (select id,trim(coalesce(raw_user_meta_data->>'full_name',raw_user_meta_data->>'name')) n from auth.users) names) valid;
end $$;
select (select count(*) from public.profiles where active) as perfis_ativos,
       (select count(*) from public.sales) as vendas;
