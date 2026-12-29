create or replace function public.auth_family_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select family_id from public.profiles where id = (select auth.uid());
$$;

create or replace function public.auth_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

revoke all on function public.auth_family_id() from public, anon;
revoke all on function public.auth_user_role() from public, anon;
grant execute on function public.auth_family_id() to authenticated;
grant execute on function public.auth_user_role() to authenticated;

alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists phone text;

alter table public.profiles drop constraint if exists profiles_display_name_check;
alter table public.profiles add constraint profiles_display_name_check
  check (display_name is null or char_length(display_name) between 1 and 60);

alter table public.profiles drop constraint if exists profiles_phone_check;
alter table public.profiles add constraint profiles_phone_check
  check (phone is null or phone ~ '^[-0-9+() ]{6,20}$');

grant update (display_name, phone) on public.profiles to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := new.raw_user_meta_data ->> 'role';
  v_code text := new.raw_user_meta_data ->> 'family_code';
  v_name text := nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 60), '');
  v_phone text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'phone', '')), '');
  v_family_id uuid;
begin
  if v_phone is not null and v_phone !~ '^[-0-9+() ]{6,20}$' then
    v_phone := null;
  end if;

  if v_role = 'caregiver' then
    insert into public.families (name)
    values (coalesce(new.email, 'New') || '''s Family')
    returning id into v_family_id;

  elsif v_role = 'elderly' then
    begin
      select id into v_family_id from public.families where id = v_code::uuid;
    exception when invalid_text_representation then
      v_family_id := null;
    end;

    if v_family_id is null then
      raise exception 'Invalid family code';
    end if;

  else
    raise exception 'Invalid role';
  end if;

  insert into public.profiles (id, role, family_id, is_emergency, display_name, phone)
  values (new.id, v_role, v_family_id, false, v_name, v_phone);

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table if not exists public.check_ins (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  checked_in_at timestamptz not null default now()
);

create index if not exists check_ins_family_time_idx
  on public.check_ins (family_id, checked_in_at desc);

alter table public.check_ins enable row level security;

revoke all on public.check_ins from anon, authenticated;
grant select on public.check_ins to authenticated;
grant insert (family_id, profile_id) on public.check_ins to authenticated;

drop policy if exists "family reads check-ins" on public.check_ins;
create policy "family reads check-ins"
on public.check_ins for select to authenticated
using (family_id = (select public.auth_family_id()));

drop policy if exists "elderly add own check-ins" on public.check_ins;
create policy "elderly add own check-ins"
on public.check_ins for insert to authenticated
with check (
  profile_id = (select auth.uid())
  and family_id = (select public.auth_family_id())
  and (select public.auth_user_role()) = 'elderly'
);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'check_ins'
  ) then
    alter publication supabase_realtime add table public.check_ins;
  end if;
end
$$;