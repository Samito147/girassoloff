begin;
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
commit;
