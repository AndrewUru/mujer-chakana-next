begin;
alter table public.recursos add column if not exists reinos text[] not null default '{}';
alter table public.recursos add column if not exists caminos text[] not null default '{}';
alter table public.recursos add column if not exists temas text[] not null default '{}';
alter table public.recursos add column if not exists uso text not null default 'general' check (uso in ('general','guia_reino','audio_semanal','diario','activacion_rubi'));
alter table public.recursos add column if not exists estado_editorial text not null default 'publicado' check (estado_editorial in ('borrador','revision','publicado','archivado'));
alter table public.recursos add column if not exists fuente text not null default '';
alter table public.recursos add column if not exists preparacion text not null default '';
alter table public.recursos add column if not exists archivo_disponible boolean not null default true;
alter table public.recursos add column if not exists version integer not null default 1;

-- Restrictive: also applies when another legacy SELECT policy is permissive.
create policy recursos_editorial_visibility on public.recursos as restrictive for select to anon, authenticated
 using ((activo and estado_editorial = 'publicado') or (select public.shop_is_admin()));

create table public.recurso_versiones (
 id bigint generated always as identity primary key,
 recurso_id uuid not null references public.recursos(id) on delete restrict,
 version integer not null, contenido jsonb not null, created_at timestamptz not null default now()
);
alter table public.recurso_versiones enable row level security;
create policy versiones_admin on public.recurso_versiones for select to authenticated using ((select public.shop_is_admin()));
grant select on public.recurso_versiones to authenticated;
create or replace function public.versionar_recurso() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if to_jsonb(new) is distinct from to_jsonb(old) then
   insert into public.recurso_versiones(recurso_id,version,contenido) values(old.id,old.version,to_jsonb(old));
   new.version := old.version + 1;
 end if;
 if new.estado_editorial <> 'publicado' then new.activo := false;
 elsif new.estado_editorial is distinct from old.estado_editorial then new.activo := true; end if;
 return new;
end $$;
revoke all on function public.versionar_recurso() from public,anon,authenticated;
create trigger recurso_version before update on public.recursos for each row execute function public.versionar_recurso();

-- Published catalogue only; personal cycle data never enters this table.
create table public.catalogo_maiku (
 id uuid primary key default gen_random_uuid(),
 clase text not null check (clase in ('programa','encuentro','guia')),
 titulo text not null check (length(titulo) between 1 and 200),
 descripcion text not null default '',
 espacio text not null default 'maiku' check (espacio in ('maiku','red-rubi','belleza')),
 estado text not null default 'borrador' check (estado in ('borrador','informacion','abierto','lista_espera','en_curso','cerrado')),
 publicado boolean not null default false,
 reinos text[] not null default '{}', caminos text[] not null default '{}',
 recurso_ids uuid[] not null default '{}',
 accion_url text check (accion_url is null or accion_url ~ '^https://'),
 accion_texto text not null default 'Más información',
 fecha timestamptz, precio numeric(10,2) check(precio >= 0), moneda text not null default 'EUR',
 modalidad text not null default '', pais text not null default '', idioma text not null default '',
 certificaciones text not null default '', certificacion_hasta date,
 created_at timestamptz not null default now()
);
alter table public.catalogo_maiku enable row level security;
create policy catalogo_publicado on public.catalogo_maiku for select to anon,authenticated using (publicado and estado <> 'borrador');
create policy catalogo_admin on public.catalogo_maiku for all to authenticated using ((select public.shop_is_admin())) with check ((select public.shop_is_admin()));
grant select on public.catalogo_maiku to anon;
grant select,insert,update,delete on public.catalogo_maiku to authenticated;

create table public.recurso_favoritos (
 user_id uuid not null references auth.users(id) on delete cascade,
 recurso_id uuid not null references public.recursos(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(user_id,recurso_id)
);
alter table public.recurso_favoritos enable row level security;
create policy favoritos_propios on public.recurso_favoritos for all to authenticated using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
grant select,insert,delete on public.recurso_favoritos to authenticated;
commit;
