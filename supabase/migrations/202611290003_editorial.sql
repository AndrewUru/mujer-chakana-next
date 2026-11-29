-- Apply final Direction copy only to exact legacy matches. IDs/files/access survive.
-- Unresolved archetype corrections and empty final-copy cells are not promoted.
begin;
update public.recursos set titulo = 'Diario Lunar Menstrual'
 where btrim(titulo) = 'DIARIO LUNAR MENUSUAL';
update public.recursos set descripcion = 'Lleva tu propio registro: descarga e imprime el diario o dibújalo en tu cuaderno.'
 where btrim(descripcion) = 'Lleva tu propio registro 🌸 Imprime o dibuja en tu cuaderno';
update public.recursos set descripcion = 'Descubre una ceremonia voluntaria de conexión y hermanamiento con Red Rubí, accesible también desde Maikú.'
 where btrim(descripcion) = '.Si deseas profundizar en la conexión energética entra aquí.';
update public.recursos set descripcion = 'Conecta con la Tierra sagrada en tu ser y en la naturaleza. Puedes realizar este ritual durante el recorrido asociado al Reino de la Tierra o cuando lo desees.'
 where btrim(descripcion) = 'Entre los días 9 y 13 puedes hacer este Ritual para conectar con la tierra sagrada en tu ser y en toda la naturaleza.';
-- IDs verified against the read-only catalogue snapshot. Guard current titles
-- so an independently repurposed resource is never silently reclassified.
update public.recursos set titulo='Diario Lunar Menstrual', uso='diario',
 descripcion='Lleva tu propio registro: descarga e imprime el diario o dibújalo en tu cuaderno.'
 where id='486cb2e6-fa03-4db2-babe-4df9e9f389a9' and lower(btrim(titulo))='diario lunar mensual';
update public.recursos set reinos=array['Agua'],uso='guia_reino'
 where id='6dc686cc-da9e-401e-ad45-6c6c02ebc0de' and lower(btrim(titulo))='reino agua';
update public.recursos set reinos=array['Tierra'],uso='guia_reino'
 where id='cda7363a-4ab6-45de-8a21-c4f734bc2969' and lower(btrim(titulo))='reino tierra';
update public.recursos set reinos=array['Agua'],uso='audio_semanal'
 where id='570d9164-4fea-48e0-acde-cc51e311118d' and lower(btrim(titulo))='ritual de agua ancestral';
update public.recursos set reinos=array['Tierra']
 where id='73fcf37e-a29d-4947-9197-c403164807a6' and lower(btrim(titulo))='ritual de tierra';
update public.recursos set reinos=array['Fuego']
 where id='b0521974-0d61-44d7-bc16-b41d2b76a8bc' and lower(btrim(titulo))='ritual de fuego';
update public.recursos set uso='activacion_rubi'
 where id='a88a899c-e03e-428d-8e58-c7a7ebc4d0f5' and btrim(titulo)='Guía de Activación Rubí';
-- Both legacy files returned HTTP 404 on 2026-11-29. Keep their catalogue records
-- and access rights while avoiding a broken viewer. A corrected URL is untouched.
update public.recursos set archivo_disponible=false
 where (id='486cb2e6-fa03-4db2-babe-4df9e9f389a9' and url like '%/pdfs/manual-moonboard.pdf')
    or (id='a88a899c-e03e-428d-8e58-c7a7ebc4d0f5' and url like '%/pdfs/guia-chakana.pdf');
commit;
