-- Executar somente no primeiro provisionamento, com a conta já criada pelo proprietário.
do $$
begin
 if (select count(*) from auth.users) <> 1 or exists(select from public.profiles)
    or exists(select from public.sales) then
   raise exception 'Esperava uma conta Auth e nenhum perfil ou venda. Verifique o projeto.';
 end if;
 insert into public.profiles(id,name,active,admin)
 select id, left(coalesce(nullif(trim(raw_user_meta_data->>'full_name'),''),
 nullif(trim(raw_user_meta_data->>'name'),''),
 initcap(translate(split_part(email,'@',1),'._-', '   '))),80), true,false
 from auth.users;
end $$;
select (select count(*) from public.profiles where active) as perfis_ativos,
       (select count(*) from public.sales) as vendas;
