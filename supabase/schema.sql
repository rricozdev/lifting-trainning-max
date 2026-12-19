-- TrainningMax Cast · Supabase schema, RLS and Realtime
-- Ejecutar completo en Supabase > SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.participantes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) > 0),
  nivel text not null check (nivel in ('novatos', 'avanzados')),
  rama text not null check (rama in ('M', 'F')),
  peso_corporal numeric(6, 2) not null check (peso_corporal > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.intentos (
  id uuid primary key default gen_random_uuid(),
  participante_id uuid not null references public.participantes(id) on delete cascade,
  levantamiento text not null check (levantamiento in ('squat', 'deadlift', 'bench')),
  numero_intento smallint not null check (numero_intento between 1 and 3),
  peso numeric(6, 2) not null check (peso > 0),
  valido boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint intentos_unique_attempt unique (participante_id, levantamiento, numero_intento)
);

create index if not exists intentos_participante_id_idx on public.intentos (participante_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists intentos_set_updated_at on public.intentos;
create trigger intentos_set_updated_at
before update on public.intentos
for each row execute function public.set_updated_at();

-- Row Level Security
alter table public.participantes enable row level security;
alter table public.intentos enable row level security;

-- Lectura pública solo para la vista de resultados.
drop policy if exists "participantes_select_public" on public.participantes;
create policy "participantes_select_public"
  on public.participantes for select
  to anon, authenticated
  using (true);

drop policy if exists "intentos_select_public" on public.intentos;
create policy "intentos_select_public"
  on public.intentos for select
  to anon, authenticated
  using (true);

-- Escritura solo para usuarios autenticados con Supabase Auth.
-- El público anónimo no puede insertar, actualizar ni borrar.
drop policy if exists "participantes_insert_authenticated" on public.participantes;
create policy "participantes_insert_authenticated"
  on public.participantes for insert
  to authenticated
  with check (true);

drop policy if exists "participantes_update_authenticated" on public.participantes;
create policy "participantes_update_authenticated"
  on public.participantes for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "participantes_delete_authenticated" on public.participantes;
create policy "participantes_delete_authenticated"
  on public.participantes for delete
  to authenticated
  using (true);

drop policy if exists "intentos_insert_authenticated" on public.intentos;
create policy "intentos_insert_authenticated"
  on public.intentos for insert
  to authenticated
  with check (true);

drop policy if exists "intentos_update_authenticated" on public.intentos;
create policy "intentos_update_authenticated"
  on public.intentos for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "intentos_delete_authenticated" on public.intentos;
create policy "intentos_delete_authenticated"
  on public.intentos for delete
  to authenticated
  using (true);

-- Limpiar políticas anteriores de escritura con anon, si existían.
drop policy if exists "participantes_insert_admin_pin" on public.participantes;
drop policy if exists "participantes_update_admin_pin" on public.participantes;
drop policy if exists "participantes_delete_admin_pin" on public.participantes;
drop policy if exists "intentos_insert_admin_pin" on public.intentos;
drop policy if exists "intentos_update_admin_pin" on public.intentos;
drop policy if exists "intentos_delete_admin_pin" on public.intentos;

revoke insert, update, delete on public.participantes from anon;
revoke insert, update, delete on public.intentos from anon;

grant usage on schema public to anon, authenticated;
grant select on public.participantes to anon, authenticated;
grant select on public.intentos to anon, authenticated;
grant insert, update, delete on public.participantes to authenticated;
grant insert, update, delete on public.intentos to authenticated;

-- Realtime para que la vista pública se actualice sola.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'participantes'
  ) then
    alter publication supabase_realtime add table public.participantes;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'intentos'
  ) then
    alter publication supabase_realtime add table public.intentos;
  end if;
end;
$$;
