-- Roadmap del equipo (/admin/roadmap): sustituye a la pizarra libre.
-- Mejoras, bugs e incidencias se mueven por estados (pendiente → en curso → hecho);
-- las notas no tienen estado. Todo es exclusivo de las administradoras.
--
-- Aditiva: crea una tabla nueva y copia las notas de la pizarra. No borra
-- admin_board_items; cuando el roadmap esté asentado se puede eliminar con:
--   drop table public.admin_board_items;
begin;

create table if not exists public.admin_roadmap_items (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'mejora' check (tipo in ('mejora', 'bug', 'incidencia', 'nota')),
  titulo text not null check (char_length(btrim(titulo)) between 1 and 160),
  descripcion text not null default '' check (char_length(descripcion) <= 4000),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'hecho')),
  prioridad text not null default 'media' check (prioridad in ('baja', 'media', 'alta', 'critica')),
  area text not null default '' check (char_length(area) <= 60),
  responsable uuid references auth.users (id) on delete set null,
  fecha_objetivo date,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists admin_roadmap_items_estado_idx on public.admin_roadmap_items (estado, updated_at desc);

-- updated_at y completed_at los mantiene la base de datos.
create or replace function public.admin_roadmap_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.estado = 'hecho' and (tg_op = 'INSERT' or old.estado is distinct from 'hecho') then
    new.completed_at := now();
  elsif new.estado <> 'hecho' then
    new.completed_at := null;
  end if;
  return new;
end $$;

drop trigger if exists admin_roadmap_touch on public.admin_roadmap_items;
create trigger admin_roadmap_touch before insert or update on public.admin_roadmap_items
for each row execute function public.admin_roadmap_touch();

alter table public.admin_roadmap_items enable row level security;
revoke all on public.admin_roadmap_items from anon, authenticated;
grant select, insert, update, delete on public.admin_roadmap_items to authenticated;

drop policy if exists admin_roadmap_items_admin on public.admin_roadmap_items;
create policy admin_roadmap_items_admin on public.admin_roadmap_items
  for all to authenticated
  using ((select public.shop_is_admin()))
  with check ((select public.shop_is_admin()));

-- Cambios en vivo entre administradoras (Realtime respeta la política anterior).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'admin_roadmap_items'
  ) then
    alter publication supabase_realtime add table public.admin_roadmap_items;
  end if;
end $$;

-- Las notas de la pizarra pasan al roadmap como notas (título = primera línea).
insert into public.admin_roadmap_items (tipo, titulo, descripcion, created_by, created_at)
select 'nota',
       coalesce(nullif(left(btrim(split_part(btrim(content), E'\n', 1)), 160), ''), 'Nota'),
       left(btrim(content), 4000),
       created_by,
       updated_at
from public.admin_board_items
where kind = 'note' and btrim(content) <> ''
  and not exists (select 1 from public.admin_roadmap_items where tipo = 'nota');

commit;
