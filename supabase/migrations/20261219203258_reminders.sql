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

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  notes text,
  event_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists reminders_family_event_idx
  on public.reminders (family_id, event_at);

alter table public.reminders enable row level security;

revoke all on public.reminders from anon, authenticated;
grant select, insert, delete on public.reminders to authenticated;

drop policy if exists "family reads reminders" on public.reminders;
create policy "family reads reminders"
on public.reminders for select to authenticated
using (family_id = (select public.auth_family_id()));

drop policy if exists "caregivers add reminders" on public.reminders;
create policy "caregivers add reminders"
on public.reminders for insert to authenticated
with check (
  family_id = (select public.auth_family_id())
  and (select public.auth_user_role()) = 'caregiver'
);

drop policy if exists "caregivers delete reminders" on public.reminders;
create policy "caregivers delete reminders"
on public.reminders for delete to authenticated
using (
  family_id = (select public.auth_family_id())
  and (select public.auth_user_role()) = 'caregiver'
);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'reminders'
  ) then
    alter publication supabase_realtime add table public.reminders;
  end if;
end
$$;