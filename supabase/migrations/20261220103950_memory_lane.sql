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

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  person_name text not null check (char_length(trim(person_name)) > 0),
  relationship text not null check (char_length(trim(relationship)) > 0),
  photo_path text not null,
  created_at timestamptz not null default now()
);

create index if not exists memories_family_created_idx
  on public.memories (family_id, created_at);

alter table public.memories enable row level security;

revoke all on public.memories from anon, authenticated;
grant select, insert, delete on public.memories to authenticated;

drop policy if exists "family reads memories" on public.memories;
create policy "family reads memories"
on public.memories for select to authenticated
using (family_id = (select public.auth_family_id()));

drop policy if exists "caregivers add memories" on public.memories;
create policy "caregivers add memories"
on public.memories for insert to authenticated
with check (
  family_id = (select public.auth_family_id())
  and (select public.auth_user_role()) = 'caregiver'
);

drop policy if exists "caregivers delete memories" on public.memories;
create policy "caregivers delete memories"
on public.memories for delete to authenticated
using (
  family_id = (select public.auth_family_id())
  and (select public.auth_user_role()) = 'caregiver'
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'memory-photos',
  'memory-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "family reads memory photos" on storage.objects;
create policy "family reads memory photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'memory-photos'
  and (storage.foldername(name))[1] = (select public.auth_family_id())::text
);

drop policy if exists "caregivers upload memory photos" on storage.objects;
create policy "caregivers upload memory photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'memory-photos'
  and (storage.foldername(name))[1] = (select public.auth_family_id())::text
  and (select public.auth_user_role()) = 'caregiver'
);

drop policy if exists "caregivers delete memory photos" on storage.objects;
create policy "caregivers delete memory photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'memory-photos'
  and (storage.foldername(name))[1] = (select public.auth_family_id())::text
  and (select public.auth_user_role()) = 'caregiver'
);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'memories'
  ) then
    alter publication supabase_realtime add table public.memories;
  end if;
end
$$;