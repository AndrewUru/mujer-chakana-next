-- Canales del equipo (/admin/canales): cada equipo (copy y contenido, diseño,
-- redes sociales…) tiene una conversación en vivo y su tablero de tareas.
-- Todas las administradoras ven todos los canales.
--
-- Aditiva: tres tablas nuevas. Para deshacerla:
--   drop table public.admin_channel_tasks, public.admin_channel_messages, public.admin_channels;
begin;

create table if not exists public.admin_channels (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 60),
  descripcion text not null default '' check (char_length(descripcion) <= 280),
  orden integer not null default 0,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_channel_messages (
  id uuid primary key default gen_random_uuid(),
  canal_id uuid not null references public.admin_channels (id) on delete cascade,
  autor uuid not null default auth.uid() references auth.users (id) on delete cascade,
  contenido text not null check (char_length(btrim(contenido)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists admin_channel_messages_canal_idx on public.admin_channel_messages (canal_id, created_at desc);

create table if not exists public.admin_channel_tasks (
  id uuid primary key default gen_random_uuid(),
  canal_id uuid not null references public.admin_channels (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 160),
  descripcion text not null default '' check (char_length(descripcion) <= 4000),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'revision', 'hecho')),
  prioridad text not null default 'media' check (prioridad in ('baja', 'media', 'alta', 'critica')),
  responsable uuid references auth.users (id) on delete set null,
  fecha_entrega date,
  enlace text not null default '' check (enlace = '' or (enlace ~* '^https?://' and char_length(enlace) <= 500)),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists admin_channel_tasks_canal_idx on public.admin_channel_tasks (canal_id, estado);

-- Misma lógica que el roadmap: updated_at y completed_at los mantiene la base de datos.
drop trigger if exists admin_channel_tasks_touch on public.admin_channel_tasks;
create trigger admin_channel_tasks_touch before insert or update on public.admin_channel_tasks
for each row execute function public.admin_roadmap_touch();

-- Solo administradoras. Los mensajes se firman siempre con la autora real.
alter table public.admin_channels enable row level security;
alter table public.admin_channel_messages enable row level security;
alter table public.admin_channel_tasks enable row level security;
revoke all on public.admin_channels, public.admin_channel_messages, public.admin_channel_tasks from anon, authenticated;
grant select, insert, update, delete on public.admin_channels, public.admin_channel_tasks to authenticated;
grant select, insert, delete on public.admin_channel_messages to authenticated;

drop policy if exists admin_channels_admin on public.admin_channels;
create policy admin_channels_admin on public.admin_channels for all to authenticated
  using ((select public.shop_is_admin())) with check ((select public.shop_is_admin()));

drop policy if exists admin_channel_tasks_admin on public.admin_channel_tasks;
create policy admin_channel_tasks_admin on public.admin_channel_tasks for all to authenticated
  using ((select public.shop_is_admin())) with check ((select public.shop_is_admin()));

drop policy if exists admin_channel_messages_read on public.admin_channel_messages;
create policy admin_channel_messages_read on public.admin_channel_messages for select to authenticated
  using ((select public.shop_is_admin()));
drop policy if exists admin_channel_messages_write on public.admin_channel_messages;
create policy admin_channel_messages_write on public.admin_channel_messages for insert to authenticated
  with check ((select public.shop_is_admin()) and autor = (select auth.uid()));
drop policy if exists admin_channel_messages_delete on public.admin_channel_messages;
create policy admin_channel_messages_delete on public.admin_channel_messages for delete to authenticated
  using ((select public.shop_is_admin()) and autor = (select auth.uid()));

-- Mensajes y tareas en vivo (Realtime respeta las políticas anteriores).
do $$
declare t text;
begin
  foreach t in array array['admin_channels', 'admin_channel_messages', 'admin_channel_tasks'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

insert into public.admin_channels (slug, nombre, descripcion, orden) values
  ('copy-contenido', 'Copy y contenido', 'Textos de la web, newsletters, rituales y revisión editorial.', 1),
  ('diseno', 'Diseño', 'Piezas gráficas, ilustraciones, maquetas y recursos visuales.', 2),
  ('redes-sociales', 'Redes sociales', 'Calendario de publicaciones, campañas y comunidad.', 3)
on conflict (slug) do nothing;

commit;
