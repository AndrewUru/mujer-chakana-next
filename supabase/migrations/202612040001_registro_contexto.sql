-- Additive migration: stores the cycle context a diary entry was written in.
--
-- Effect:
--  * Adds one nullable jsonb column to public.registros. Existing rows keep NULL:
--    nothing is backfilled, because the context they were written in was never
--    stored and recalculating it would invent history.
--  * New entries written by the app include {version, modalidad, dia_recorrido,
--    vuelta, dia_corporal, dia_presencia, arquetipo, zona_horaria}, so changing
--    the profile later no longer reinterprets them.
--  * Existing RLS policies on registros apply unchanged to the new column.
--  * The app keeps working before this runs: inserts retry without the column.
begin;
alter table public.registros add column if not exists contexto_ciclo jsonb;
alter table public.registros drop constraint if exists registros_contexto_ciclo_objeto;
alter table public.registros add constraint registros_contexto_ciclo_objeto
  check (contexto_ciclo is null or (jsonb_typeof(contexto_ciclo) = 'object' and pg_column_size(contexto_ciclo) <= 2048))
  not valid;
comment on column public.registros.contexto_ciclo is
  'Contexto del ciclo al guardar el registro (día, vuelta, arquetipo). NULL en registros anteriores: no se reconstruye.';
commit;
