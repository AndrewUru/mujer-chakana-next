-- Artículos públicos de /aprende, editados desde /admin/aprende.
-- Flujo: borrador → revision → publicado. Solo lo publicado es visible sin sesión;
-- al publicar, la base de datos registra quién lo aprobó y cuándo.
--
-- Aditiva: crea una tabla nueva. No toca ninguna existente.
begin;

create table if not exists public.articulos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 90),
  titulo text not null check (char_length(btrim(titulo)) between 1 and 120),
  descripcion text not null default '' check (char_length(descripcion) <= 220),
  categoria text not null default '' check (char_length(categoria) <= 60),
  -- Búsqueda de Google a la que responde el artículo. Orientativo para el equipo.
  busqueda text not null default '' check (char_length(busqueda) <= 120),
  cuerpo text not null default '' check (char_length(cuerpo) <= 60000),
  portada_url text check (portada_url is null or portada_url ~ '^https://'),
  portada_alt text not null default '' check (char_length(portada_alt) <= 200),
  autora text not null default 'Samarí Luz' check (char_length(btrim(autora)) between 1 and 80),
  autora_url text check (autora_url is null or autora_url ~ '^https://'),
  estado text not null default 'borrador' check (estado in ('borrador', 'revision', 'publicado')),
  -- Notas internas de revisión: nunca se exponen sin sesión (ver permisos de columna).
  notas text not null default '' check (char_length(notas) <= 4000),
  revisado_por uuid references auth.users (id) on delete set null,
  revisado_at timestamptz,
  publicado_at timestamptz,
  -- Última modificación del contenido visible (dateModified para Google).
  actualizado_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint articulos_publicado_fechado check (estado <> 'publicado' or (publicado_at is not null and revisado_at is not null))
);

create index if not exists articulos_publicados_idx on public.articulos (publicado_at desc) where estado = 'publicado';

create or replace function public.articulos_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and (new.titulo, new.descripcion, new.cuerpo, new.categoria, new.portada_url, new.autora)
     is distinct from (old.titulo, old.descripcion, old.cuerpo, old.categoria, old.portada_url, old.autora) then
    new.actualizado_at := now();
  end if;
  if new.estado = 'publicado' and (tg_op = 'INSERT' or old.estado is distinct from 'publicado') then
    new.revisado_por := auth.uid();
    new.revisado_at := now();
    new.publicado_at := coalesce(new.publicado_at, now());
  end if;
  -- La URL publicada no cambia: rompería enlaces y la posición ganada en Google.
  if tg_op = 'UPDATE' and old.publicado_at is not null and new.slug is distinct from old.slug then
    raise exception 'La dirección de un artículo ya publicado no se puede cambiar.';
  end if;
  return new;
end $$;

drop trigger if exists articulos_touch on public.articulos;
create trigger articulos_touch before insert or update on public.articulos
for each row execute function public.articulos_touch();

alter table public.articulos enable row level security;
revoke all on public.articulos from anon, authenticated;
-- Sin sesión solo se leen las columnas públicas (nunca notas ni quién revisó).
grant select (slug, titulo, descripcion, categoria, cuerpo, portada_url, portada_alt, autora, autora_url, estado, publicado_at, actualizado_at)
  on public.articulos to anon;
grant select, insert, update, delete on public.articulos to authenticated;

drop policy if exists articulos_publicados on public.articulos;
create policy articulos_publicados on public.articulos
  for select to anon
  using (estado = 'publicado');

drop policy if exists articulos_admin on public.articulos;
create policy articulos_admin on public.articulos
  for all to authenticated
  using ((select public.shop_is_admin()))
  with check ((select public.shop_is_admin()));

commit;
