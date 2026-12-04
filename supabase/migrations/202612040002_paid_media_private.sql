-- Audios y PDF de pago: los buckets dejan de ser públicos. Desde ahora solo se
-- abren con un enlace firmado y temporal, y Storage solo firma si quien lo pide
-- puede verlo: administradoras, suscriptoras activas o, para los PDF de la
-- biblioteca, cualquier usuaria con sesión cuando el recurso es gratuito.
--
-- Las URL públicas guardadas en mujer_chakana.audio_url/ritual_pdf y en
-- recursos.url siguen sirviendo como referencia: el cliente las traduce a un
-- enlace firmado (src/lib/protectedMedia.ts). Quien copie la URL pública ya no
-- puede abrir el archivo.
--
-- APLICAR DESPUÉS DE DESPLEGAR el código que firma los enlaces. Si se aplica
-- antes, la versión antigua de la web deja de reproducir audios y PDF. El código
-- nuevo funciona con y sin esta migración.
--
-- Solo protege archivos alojados en estos buckets. Los que apuntan a webs
-- externas (samariluz.com, elsaltoweb.es…) hay que volver a subirlos desde el
-- panel para que queden protegidos.
begin;

create or replace function public.paid_media_can_read(p_bucket text, p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select
    exists(
      select 1 from public.perfiles p
      where p.user_id = (select auth.uid()) and (p.rol = 'admin' or p.suscripcion_activa)
    )
    or (
      p_bucket = 'recursos-archivos'
      and exists(
        select 1 from public.recursos r
        where r.activo
          and r.estado_editorial = 'publicado'
          and r.tipo_suscripcion = 'gratuito'
          and r.url like '%/recursos-archivos/' || p_name
      )
    );
$$;
revoke all on function public.paid_media_can_read(text, text) from public, anon;
grant execute on function public.paid_media_can_read(text, text) to authenticated;

update storage.buckets set public = false where id in ('arquetipo-recursos', 'recursos-archivos');

drop policy if exists paid_media_select on storage.objects;
create policy paid_media_select on storage.objects for select to authenticated
using (
  bucket_id in ('arquetipo-recursos', 'recursos-archivos')
  and public.paid_media_can_read(bucket_id, name)
);

commit;
