-- Additive migration. No catalogue, billing rights or historical records are deleted.
begin;
create table if not exists public.preferencias_ciclicas (
 user_id uuid primary key references auth.users(id) on delete cascade,
 modalidad text not null default 'lunar' check (modalidad in ('lunar','menstrual','ambos')),
 inicio_menstrual date,
 duracion_ciclo integer check (duracion_ciclo between 15 and 120),
 ciclo_irregular boolean not null default false,
 fase_declarada text check (fase_declarada in ('Agua','Tierra','Fuego','Aire')),
 fase_declarada_fecha date,
 recorrido_inicio date,
 camino text check (camino in ('nina','eleccion','joven','madre','recolectora','abuela','sabia')),
 intencion text not null default '' check (length(intencion) <= 500),
 zona_horaria text not null default 'Europe/Madrid',
 consentimiento_corporal boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.preferencias_ciclicas enable row level security;
create policy preferencias_propias on public.preferencias_ciclicas for all to authenticated
 using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.preferencias_ciclicas from anon,authenticated;
grant select on public.preferencias_ciclicas to authenticated;

-- Freeze the historical journey date before any subsequent period edits.
insert into public.preferencias_ciclicas (user_id, modalidad, inicio_menstrual, recorrido_inicio)
 select user_id, case when fecha_inicio is null then 'lunar' else 'ambos' end, fecha_inicio::date, fecha_inicio::date
 from public.perfiles where user_id is not null on conflict (user_id) do nothing;

create or replace function public.guardar_experiencia(p_nombre text, p_avatar text, p_preferencias jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); prefs public.preferencias_ciclicas; today date;
begin
 if uid is null then raise exception 'Sesión requerida'; end if;
 select * into prefs from jsonb_populate_record(null::public.preferencias_ciclicas, p_preferencias);
 if not exists (select 1 from pg_timezone_names where name = prefs.zona_horaria) then raise exception 'Zona horaria no válida'; end if;
 today := (now() at time zone prefs.zona_horaria)::date;
 if prefs.inicio_menstrual > today or prefs.recorrido_inicio > today then raise exception 'La fecha no puede ser futura'; end if;
 if prefs.modalidad <> 'lunar' and not coalesce(prefs.consentimiento_corporal, false) then raise exception 'Confirma el seguimiento corporal voluntario'; end if;
 if prefs.modalidad = 'lunar' then
   prefs.inicio_menstrual := null; prefs.duracion_ciclo := null; prefs.fase_declarada := null;
   prefs.fase_declarada_fecha := null; prefs.consentimiento_corporal := false; prefs.ciclo_irregular := false;
 end if;
 insert into public.preferencias_ciclicas (user_id,modalidad,inicio_menstrual,duracion_ciclo,ciclo_irregular,fase_declarada,fase_declarada_fecha,recorrido_inicio,camino,intencion,zona_horaria,consentimiento_corporal)
 values (uid,prefs.modalidad,prefs.inicio_menstrual,prefs.duracion_ciclo,prefs.ciclo_irregular,prefs.fase_declarada,prefs.fase_declarada_fecha,prefs.recorrido_inicio,prefs.camino,prefs.intencion,prefs.zona_horaria,prefs.consentimiento_corporal)
 on conflict (user_id) do update set modalidad=excluded.modalidad,inicio_menstrual=excluded.inicio_menstrual,duracion_ciclo=excluded.duracion_ciclo,ciclo_irregular=excluded.ciclo_irregular,fase_declarada=excluded.fase_declarada,fase_declarada_fecha=excluded.fase_declarada_fecha,recorrido_inicio=excluded.recorrido_inicio,camino=excluded.camino,intencion=excluded.intencion,zona_horaria=excluded.zona_horaria,consentimiento_corporal=excluded.consentimiento_corporal,updated_at=now();
 update public.perfiles set display_name=left(p_nombre,100),avatar_url=nullif(p_avatar,''),fecha_inicio=prefs.inicio_menstrual,perfil_completo=true where user_id=uid;
 if not found then raise exception 'Perfil no encontrado'; end if;
end $$;
revoke all on function public.guardar_experiencia(text,text,jsonb) from public,anon;
grant execute on function public.guardar_experiencia(text,text,jsonb) to authenticated;
commit;
