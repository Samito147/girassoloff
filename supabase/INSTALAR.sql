-- Gerado por npm run sql para um banco novo. Executar uma vez no SQL Editor.
begin;
create table public.profiles(
 id uuid primary key references auth.users, name text not null check(length(trim(name)) between 1 and 80),
 admin boolean not null default false, active boolean not null default false,
 created_at timestamptz default now() not null, updated_at timestamptz default now() not null
);
create function public.touch_profile() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
create trigger profile_update before update on public.profiles for each row execute function public.touch_profile();
create table public.sales(
 id uuid primary key default gen_random_uuid(), code bigint generated always as identity unique,
 category text not null check(category in ('Projeto','Produto','Mão de obra')),
 client text not null check(length(trim(client)) between 1 and 120),
 project text, check(case when category='Projeto' then coalesce(length(trim(project)),0) between 1 and 120 else project is null end),
 author uuid not null references public.profiles, request_id uuid not null,
 unique(author,request_id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 version int not null default 1,
 products bigint not null default 0, services bigint not null default 0,
 materials bigint not null default 0, labor bigint not null default 0,
 revenue bigint generated always as (products+services) stored,
 cost bigint generated always as (materials+labor) stored,
 profit bigint generated always as (products+services-materials-labor) stored,
 margin numeric generated always as ((products+services-materials-labor)*100::numeric/nullif(products+services,0)) stored
);
create index sales_time on public.sales(created_at desc);
create table public.sale_items(
 id uuid primary key default gen_random_uuid(), sale uuid not null references public.sales,
 pos int not null, unique(sale,pos), kind text not null check(kind in ('P','S')),
 name text not null check(length(trim(name)) between 1 and 120),
 qty numeric(9,3) not null check(qty>0 and (kind='P' or qty=1)),
 cost numeric(9,2) not null check(cost>=0), price numeric(9,2) not null check(price>=0),
 total_cost bigint generated always as (round(qty*cost*100)) stored,
 total_price bigint generated always as (round(qty*price*100)) stored
);
create table public.sale_history(
 id uuid primary key default gen_random_uuid(),sale uuid not null references public.sales,
 actor uuid not null references public.profiles, operation text not null check(operation in ('create','edit')),
 token uuid not null, payload jsonb not null, prior jsonb, result jsonb not null,
 created_at timestamptz not null default now(), unique(actor,token)
);
create index history_sale on public.sale_history(sale);
alter table public.profiles enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.sale_history enable row level security;
revoke all on public.profiles,public.sales,public.sale_items,public.sale_history from public,anon,authenticated;
grant select on public.profiles,public.sales,public.sale_items,public.sale_history to authenticated;
create function public.enabled() returns boolean stable language sql security definer set search_path='' as $$
 select exists(select from public.profiles where id=auth.uid() and active)
$$;
create policy company on public.profiles for select to authenticated using(public.enabled());
create policy company on public.sales for select to authenticated using(public.enabled());
create policy company on public.sale_items for select to authenticated using(public.enabled());
create policy company on public.sale_history for select to authenticated using(public.enabled());
-- Uma linha por venda. Decimais de entrada permanecem strings no JSON.
create view public.com_rows with (security_invoker=true) as
 select s.*,p.name as responsible,
 (select jsonb_agg(jsonb_build_object('kind',kind,'name',name,'qty',qty::text,'cost',cost::text,'price',price::text) order by pos)
 from public.sale_items where sale=s.id) items
 from public.sales s join public.profiles p on s.author=p.id;

create function public.save_sale(token_id uuid, data jsonb, lookup_only boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); privileged boolean; old_record jsonb; saved jsonb;
 h public.sale_history; sid uuid:=(data->>'id')::uuid; item jsonb;
 idx int:=0; services_count int:=0; cat text:=data->>'category';
begin
 select admin into privileged from public.profiles where id=u and active for share;
 if not found or token_id is null then raise exception 'Denied'; end if;
 -- Serializa reenvios antes de consultar o recibo da operação.
 perform pg_advisory_xact_lock(hashtextextended(u::text||token_id::text,0));
 select * into h from public.sale_history where actor=u and token=token_id;
 if found then
   if h.payload is distinct from data then raise exception 'Conflict'; end if;
   return h.result;
 end if;
 if lookup_only then return null; end if;
 if data - array['id','version','category','client','project','items'] <> '{}'::jsonb
 or jsonb_typeof(data->'items') is distinct from 'array' or jsonb_array_length(data->'items') not between 1 and 100
 or jsonb_typeof(data->'client') is distinct from 'string'
 or (cat='Projeto' and jsonb_typeof(data->'project') is distinct from 'string')
 then raise exception 'Invalid'; end if;
 if sid is null then
  insert into public.sales(author,request_id,category,client,project)
  values(u,token_id,cat,trim(data->>'client'),trim(data->>'project')) returning id into sid;
 else
  perform from public.sales where id=sid and (author=u or privileged) and version=(data->>'version')::int for update;
  if not found then raise exception 'Conflict'; end if;
  select to_jsonb(r) into old_record from public.com_rows r where r.id=sid;
  update public.sales set category=cat,client=trim(data->>'client'),project=trim(data->>'project'),
   version=version+1,updated_at=clock_timestamp() where id=sid;
  delete from public.sale_items where sale=sid;
 end if;
 for item in select value from jsonb_array_elements(data->'items') loop
  idx:=idx+1;
  if item - array['kind','name','qty','cost','price'] <> '{}'::jsonb
  or jsonb_typeof(item->'name') is distinct from 'string'
  or (item->>'qty') !~ '^[0-9]{1,6}([.][0-9]{1,3})?$'
  or (item->>'cost') !~ '^[0-9]{1,7}([.][0-9]{1,2})?$'
  or (item->>'price') !~ '^[0-9]{1,7}([.][0-9]{1,2})?$'
  then raise exception 'Invalid item'; end if;
  if item->>'kind'='S' then services_count:=services_count+1; end if;
  insert into public.sale_items(sale,pos,kind,name,qty,cost,price)
  values(sid,idx,item->>'kind',trim(item->>'name'),(item->>'qty')::numeric,(item->>'cost')::numeric,(item->>'price')::numeric);
 end loop;
 if (cat='Produto' and services_count<>0) or (cat='Mão de obra' and (idx<>1 or services_count<>1))
 or (cat='Projeto' and (idx<2 or services_count<>1)) then raise exception 'Category'; end if;
 update public.sales set (products,services,materials,labor)=(
 select coalesce(sum(total_price) filter(where kind='P'),0),coalesce(sum(total_price) filter(where kind='S'),0),
 coalesce(sum(total_cost) filter(where kind='P'),0),coalesce(sum(total_cost) filter(where kind='S'),0)
 from public.sale_items where sale=sid) where id=sid;
 select to_jsonb(r) into saved from public.com_rows r where r.id=sid;
 insert into public.sale_history(sale,actor,operation,token,payload,prior,result)
 values(sid,u,case when old_record is null then 'create' else 'edit' end,token_id,data,old_record,saved);
 return saved;
end $$;
-- Um snapshot consistente, sem paginação do PostgREST.
create function public.snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('today',(now() at time zone 'America/Bahia')::date,
 'rows',coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('day',(created_at at time zone 'America/Bahia')::date)
 order by created_at desc,code desc),'[]'::jsonb)) from public.com_rows r
 where created_at >= (date_trunc('month',now() at time zone 'America/Bahia')-interval '1 month') at time zone 'America/Bahia'
$$;
revoke all on public.com_rows from public,anon,authenticated;
grant select on public.com_rows to authenticated;
revoke execute on function public.touch_profile(),public.enabled(),public.save_sale(uuid,jsonb,boolean),public.snapshot() from public,anon,authenticated;
grant execute on function public.enabled(),public.save_sale(uuid,jsonb,boolean),public.snapshot() to authenticated;

-- Aceita clientes sem título de projeto e preserva títulos de registros anteriores.
alter table public.sales drop constraint sales_check;
alter table public.sales add constraint valid_project check (
 project is null or (category='Projeto' and length(trim(project)) between 1 and 120)
);
create or replace function public.save_sale(token_id uuid, data jsonb, lookup_only boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); privileged boolean; old_record jsonb; saved jsonb;
 h public.sale_history; sid uuid:=(data->>'id')::uuid; item jsonb;
 idx int:=0; services_count int:=0; cat text:=data->>'category';
begin
 select admin into privileged from public.profiles where id=u and active for share;
 if not found or token_id is null then raise exception 'Denied'; end if;
 -- Serializa reenvios antes de consultar o recibo da operação.
 perform pg_advisory_xact_lock(hashtextextended(u::text||token_id::text,0));
 select * into h from public.sale_history where actor=u and token=token_id;
 if found then
   if h.payload is distinct from data then raise exception 'Conflict'; end if;
   return h.result;
 end if;
 if lookup_only then return null; end if;
 if data - array['id','version','category','client','project','items'] <> '{}'::jsonb
 or jsonb_typeof(data->'items') is distinct from 'array' or jsonb_array_length(data->'items') not between 1 and 100
 or jsonb_typeof(data->'client') is distinct from 'string'
 or (data ? 'project' and jsonb_typeof(data->'project') is distinct from 'string')
 then raise exception 'Invalid'; end if;
 if sid is null then
  insert into public.sales(author,request_id,category,client,project)
  values(u,token_id,cat,trim(data->>'client'),trim(data->>'project')) returning id into sid;
 else
  perform from public.sales where id=sid and (author=u or privileged) and version=(data->>'version')::int for update;
  if not found then raise exception 'Conflict'; end if;
  select to_jsonb(r) into old_record from public.com_rows r where r.id=sid;
  update public.sales set category=cat,client=trim(data->>'client'),project=trim(data->>'project'),
   version=version+1,updated_at=clock_timestamp() where id=sid;
  delete from public.sale_items where sale=sid;
 end if;
 for item in select value from jsonb_array_elements(data->'items') loop
  idx:=idx+1;
  if item - array['kind','name','qty','cost','price'] <> '{}'::jsonb
  or jsonb_typeof(item->'name') is distinct from 'string'
  or (item->>'qty') !~ '^[0-9]{1,6}([.][0-9]{1,3})?$'
  or (item->>'cost') !~ '^[0-9]{1,7}([.][0-9]{1,2})?$'
  or (item->>'price') !~ '^[0-9]{1,7}([.][0-9]{1,2})?$'
  then raise exception 'Invalid item'; end if;
  if item->>'kind'='S' then services_count:=services_count+1; end if;
  insert into public.sale_items(sale,pos,kind,name,qty,cost,price)
  values(sid,idx,item->>'kind',trim(item->>'name'),(item->>'qty')::numeric,(item->>'cost')::numeric,(item->>'price')::numeric);
 end loop;
 if (cat='Produto' and services_count<>0) or (cat='Mão de obra' and (idx<>1 or services_count<>1))
 or (cat='Projeto' and (idx<2 or services_count<>1)) then raise exception 'Category'; end if;
 update public.sales set (products,services,materials,labor)=(
 select coalesce(sum(total_price) filter(where kind='P'),0),coalesce(sum(total_price) filter(where kind='S'),0),
 coalesce(sum(total_cost) filter(where kind='P'),0),coalesce(sum(total_cost) filter(where kind='S'),0)
 from public.sale_items where sale=sid) where id=sid;
 select to_jsonb(r) into saved from public.com_rows r where r.id=sid;
 insert into public.sale_history(sale,actor,operation,token,payload,prior,result)
 values(sid,u,case when old_record is null then 'create' else 'edit' end,token_id,data,old_record,saved);
 return saved;
end $$;

-- O nome antigo podia ser o login formatado. Peça a correção na próxima sessão.
alter table public.profiles add column if not exists needs_name boolean not null default false;
update public.profiles p set needs_name=true from auth.users u
where u.id=p.id and (p.name like '%@%' or position(' ' in trim(p.name))=0
 or lower(p.name)=lower(initcap(translate(split_part(u.email,'@',1),'._-', '   '))))
 and coalesce(u.raw_app_meta_data->>'girassol_member','') <> 'true';

-- A marca de admissão vem de app_metadata, que o usuário comum não controla.
create or replace function public.girassol_new_profile() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 full_name text:=trim(regexp_replace(new.raw_user_meta_data->>'full_name','[[:space:]]+',' ','g'));
begin
 if new.raw_app_meta_data->>'girassol_member'='true'
    and not exists(select 1 from public.profiles where id=new.id) then
   -- O Auth pode preencher os metadados em passos separados.
   if full_name is null then return new; end if;
   if length(full_name)>80 or full_name like '%@%' or position(' ' in full_name)=0
   then raise exception 'Invalid full name'; end if;
   insert into public.profiles(id,name,active,admin) values(new.id,full_name,true,false);
 end if;
 return new;
end $$;
drop trigger if exists girassol_profile_after_signup on auth.users;
create trigger girassol_profile_after_signup after insert or update of raw_app_meta_data,raw_user_meta_data on auth.users
for each row execute function public.girassol_new_profile();

create or replace function public.complete_name(full_name text) returns void
language plpgsql security definer set search_path='' as $$
declare
 cleaned text:=trim(regexp_replace(full_name,'[[:space:]]+',' ','g'));
begin
 if cleaned is null or length(cleaned)>80 or cleaned like '%@%' or position(' ' in cleaned)=0
 then raise exception 'Invalid full name'; end if;
 update public.profiles set name=cleaned,needs_name=false where id=auth.uid() and active and needs_name;
 if not found then raise exception 'Not allowed'; end if;
end $$;
revoke execute on function public.girassol_new_profile(),public.complete_name(text) from public,anon,authenticated;
grant execute on function public.complete_name(text) to authenticated;

-- Recria apenas os totais calculados. Vendas anteriores começam sem despesas extras.
drop view public.com_rows;
alter table public.sales drop column cost, drop column profit, drop column margin;
alter table public.sales add column other_costs bigint not null default 0 check(other_costs>=0);
alter table public.sales
 add column cost bigint generated always as (materials+labor+other_costs) stored,
 add column profit bigint generated always as (products+services-materials-labor-other_costs) stored,
 add column margin numeric generated always as ((products+services-materials-labor-other_costs)*100::numeric/nullif(products+services,0)) stored;

alter table public.sale_items drop constraint sale_items_kind_check;
alter table public.sale_items add constraint sale_items_kind_check check(
 kind in ('P','S','E') and (kind<>'E' or (price=0 and qty=1 and name ~ '[^[:space:]]'))
);

create view public.com_rows with (security_invoker=true) as
 select s.*,p.name as responsible,
 (select jsonb_agg(jsonb_build_object('kind',kind,'name',name,'qty',qty::text,'cost',cost::text,'price',price::text) order by pos)
 from public.sale_items where sale=s.id) items
 from public.sales s join public.profiles p on s.author=p.id;

revoke all on public.com_rows from public,anon,authenticated;
grant select on public.com_rows to authenticated;

create or replace function public.save_sale(token_id uuid, data jsonb, lookup_only boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); privileged boolean; old_record jsonb; saved jsonb;
 h public.sale_history; sid uuid:=(data->>'id')::uuid; item jsonb;
 idx int:=0; extras int:=0; services_count int:=0; cat text:=data->>'category';
begin
 select admin into privileged from public.profiles where id=u and active for share;
 if not found or token_id is null then raise exception 'Denied'; end if;
 -- Serializa reenvios antes de consultar o recibo da operação.
 perform pg_advisory_xact_lock(hashtextextended(u::text||token_id::text,0));
 select * into h from public.sale_history where actor=u and token=token_id;
 if found then
   if h.payload is distinct from data then raise exception 'Conflict'; end if;
   return h.result;
 end if;
 if lookup_only then return null; end if;
 if data - array['id','version','category','client','project','items'] <> '{}'::jsonb
 or jsonb_typeof(data->'items') is distinct from 'array' or jsonb_array_length(data->'items') not between 1 and 100
 or jsonb_typeof(data->'client') is distinct from 'string'
 or (data ? 'project' and jsonb_typeof(data->'project') is distinct from 'string')
 then raise exception 'Invalid'; end if;
 if sid is null then
  if cat='Mão de obra' then raise exception 'Category'; end if;
  insert into public.sales(author,request_id,category,client,project)
  values(u,token_id,cat,trim(data->>'client'),trim(data->>'project')) returning id into sid;
 else
  perform from public.sales where id=sid and (author=u or privileged) and version=(data->>'version')::int for update;
  if not found then raise exception 'Conflict'; end if;
  select to_jsonb(r) into old_record from public.com_rows r where r.id=sid;
  if cat='Mão de obra' and old_record->>'category'<>'Mão de obra' then raise exception 'Category'; end if;
  update public.sales set category=cat,client=trim(data->>'client'),project=trim(data->>'project'),
   version=version+1,updated_at=clock_timestamp() where id=sid;
  delete from public.sale_items where sale=sid;
 end if;
 for item in select value from jsonb_array_elements(data->'items') loop
  idx:=idx+1;
  if item - array['kind','name','qty','cost','price'] <> '{}'::jsonb
  or jsonb_typeof(item->'name') is distinct from 'string'
  or (item->>'qty') !~ '^[0-9]{1,6}([.][0-9]{1,3})?$'
  or (item->>'cost') !~ '^[0-9]{1,7}([.][0-9]{1,2})?$'
  or (item->>'price') !~ '^[0-9]{1,7}([.][0-9]{1,2})?$'
  then raise exception 'Invalid item'; end if;
  if item->>'kind'='E' then extras:=extras+1; end if;
  if item->>'kind'='S' then services_count:=services_count+1; end if;
  insert into public.sale_items(sale,pos,kind,name,qty,cost,price)
  values(sid,idx,item->>'kind',trim(item->>'name'),(item->>'qty')::numeric,(item->>'cost')::numeric,(item->>'price')::numeric);
 end loop;
 if (extras>0 and cat<>'Projeto') or (cat='Produto' and services_count<>0) or (cat='Mão de obra' and (idx<>1 or services_count<>1))
 or (cat='Projeto' and (idx-extras<2 or services_count<>1)) then raise exception 'Category'; end if;
 update public.sales set (products,services,materials,labor,other_costs)=(
 select coalesce(sum(total_price) filter(where kind='P'),0),coalesce(sum(total_price) filter(where kind='S'),0),
 coalesce(sum(total_cost) filter(where kind='P'),0),coalesce(sum(total_cost) filter(where kind='S'),0),
 coalesce(sum(total_cost) filter(where kind='E'),0)
 from public.sale_items where sale=sid) where id=sid;
 select to_jsonb(r) into saved from public.com_rows r where r.id=sid;
 insert into public.sale_history(sale,actor,operation,token,payload,prior,result)
 values(sid,u,case when old_record is null then 'create' else 'edit' end,token_id,data,old_record,saved);
 return saved;
end $$;

-- A data comercial é independente do instante de criação e da última correção.
alter table public.sales add column day date;
update public.sales set day=(created_at at time zone 'America/Bahia')::date;
alter table public.sales alter column day set not null,
 alter column day set default (now() at time zone 'America/Bahia')::date;
create index sales_day on public.sales(day desc,code desc);

-- Inclui a data na consulta e mantém acesso restrito.
drop view public.com_rows;
create view public.com_rows with (security_invoker=true) as
 select s.*,p.name as responsible,
 (select jsonb_agg(jsonb_build_object('kind',kind,'name',name,'qty',qty::text,'cost',cost::text,'price',price::text) order by pos)
 from public.sale_items where sale=s.id) items
 from public.sales s join public.profiles p on s.author=p.id;
revoke all on public.com_rows from public,anon,authenticated;
grant select on public.com_rows to authenticated;

create or replace function public.save_sale(token_id uuid, data jsonb, lookup_only boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); privileged boolean; old_record jsonb; saved jsonb;
 h public.sale_history; sid uuid:=(data->>'id')::uuid; item jsonb;
 sale_day date; today date:=(now() at time zone 'America/Bahia')::date;
 idx int:=0; extras int:=0; services_count int:=0; cat text:=data->>'category';
begin
 select admin into privileged from public.profiles where id=u and active for share;
 if not found or token_id is null then raise exception 'Denied'; end if;
 -- Serializa reenvios antes de consultar o recibo da operação.
 perform pg_advisory_xact_lock(hashtextextended(u::text||token_id::text,0));
 select * into h from public.sale_history where actor=u and token=token_id;
 if found then
   if h.payload is distinct from data then raise exception 'Conflict'; end if;
   return h.result;
 end if;
 if lookup_only then return null; end if;
 if data - array['id','version','category','client','project','items','day'] <> '{}'::jsonb
 or jsonb_typeof(data->'items') is distinct from 'array' or jsonb_array_length(data->'items') not between 1 and 100
 or jsonb_typeof(data->'client') is distinct from 'string'
 or (data ? 'project' and jsonb_typeof(data->'project') is distinct from 'string')
 then raise exception 'Invalid'; end if;
 if data ? 'day' then
  if jsonb_typeof(data->'day') <> 'string' or (data->>'day') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   then raise exception 'Invalid sale date'; end if;
  sale_day:=(data->>'day')::date;
  if sale_day>today then raise exception 'Future sale date'; end if;
 end if;
 if sid is null then
  if cat='Mão de obra' then raise exception 'Category'; end if;
  insert into public.sales(author,request_id,category,client,project,day)
  values(u,token_id,cat,trim(data->>'client'),trim(data->>'project'),coalesce(sale_day,today)) returning id into sid;
 else
  perform from public.sales where id=sid and (author=u or privileged) and version=(data->>'version')::int for update;
  if not found then raise exception 'Conflict'; end if;
  select to_jsonb(r) into old_record from public.com_rows r where r.id=sid;
  if cat='Mão de obra' and old_record->>'category'<>'Mão de obra' then raise exception 'Category'; end if;
  update public.sales set day=coalesce(sale_day,day),category=cat,client=trim(data->>'client'),project=trim(data->>'project'),
   version=version+1,updated_at=clock_timestamp() where id=sid;
  delete from public.sale_items where sale=sid;
 end if;
 for item in select value from jsonb_array_elements(data->'items') loop
  idx:=idx+1;
  if item - array['kind','name','qty','cost','price'] <> '{}'::jsonb
  or jsonb_typeof(item->'name') is distinct from 'string'
  or (item->>'qty') !~ '^[0-9]{1,6}([.][0-9]{1,3})?$'
  or (item->>'cost') !~ '^[0-9]{1,7}([.][0-9]{1,2})?$'
  or (item->>'price') !~ '^[0-9]{1,7}([.][0-9]{1,2})?$'
  then raise exception 'Invalid item'; end if;
  if item->>'kind'='E' then extras:=extras+1; end if;
  if item->>'kind'='S' then services_count:=services_count+1; end if;
  insert into public.sale_items(sale,pos,kind,name,qty,cost,price)
  values(sid,idx,item->>'kind',trim(item->>'name'),(item->>'qty')::numeric,(item->>'cost')::numeric,(item->>'price')::numeric);
 end loop;
 if (extras>0 and cat<>'Projeto') or (cat='Produto' and services_count<>0) or (cat='Mão de obra' and (idx<>1 or services_count<>1))
 or (cat='Projeto' and (idx-extras<2 or services_count<>1)) then raise exception 'Category'; end if;
 update public.sales set (products,services,materials,labor,other_costs)=(
 select coalesce(sum(total_price) filter(where kind='P'),0),coalesce(sum(total_price) filter(where kind='S'),0),
 coalesce(sum(total_cost) filter(where kind='P'),0),coalesce(sum(total_cost) filter(where kind='S'),0),
 coalesce(sum(total_cost) filter(where kind='E'),0)
 from public.sale_items where sale=sid) where id=sid;
 select to_jsonb(r) into saved from public.com_rows r where r.id=sid;
 insert into public.sale_history(sale,actor,operation,token,payload,prior,result)
 values(sid,u,case when old_record is null then 'create' else 'edit' end,token_id,data,old_record,saved);
 return saved;
end $$;

create or replace function public.snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('today',(now() at time zone 'America/Bahia')::date,
 'rows',coalesce(jsonb_agg(to_jsonb(r) order by day desc,code desc),'[]'::jsonb))
 from public.com_rows r
$$;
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

commit;
