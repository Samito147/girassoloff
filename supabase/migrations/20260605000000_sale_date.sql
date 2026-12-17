begin;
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
commit;
