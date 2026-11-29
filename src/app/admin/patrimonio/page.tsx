"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { REALMS, LIFE_PATHS } from "@/lib/experience";
import { CATALOGUE_STATES, safeExternalUrl, type CatalogueEntry } from "@/lib/maiku-catalogue";

type Resource = { id: string; titulo: string; reinos: string[]; caminos: string[]; temas: string[]; uso: string; estado_editorial: string; fuente: string; preparacion: string; version: number; archivo_disponible: boolean };
type Revision = { id: number; version: number; contenido: Resource };
const blank: Omit<CatalogueEntry, "id"> = { clase: "programa", titulo: "", descripcion: "", espacio: "maiku", estado: "borrador", publicado: false, reinos: [], caminos: [], recurso_ids: [], accion_url: null, accion_texto: "Más información", fecha: null, precio: null, moneda: "EUR", modalidad: "", pais: "", idioma: "", certificaciones: "", certificacion_hasta: null };
const split = (value: string) => [...new Set(value.split(",").map(item => item.trim()).filter(Boolean))];

export default function HeritageAdmin() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [entries, setEntries] = useState<CatalogueEntry[]>([]);
  const [resource, setResource] = useState<Resource | null>(null);
  const [entry, setEntry] = useState<Omit<CatalogueEntry, "id"> & { id?: string }>(blank);
  const [versions, setVersions] = useState<Revision[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  async function load() {
    const [a, b] = await Promise.all([supabase.from("recursos").select("*").order("titulo"), supabase.from("catalogo_maiku").select("*").order("created_at", { ascending: false })]);
    if (a.error || b.error) { setNotice("No se pudo cargar el patrimonio. Comprueba que las migraciones del catálogo estén aplicadas."); setReady(false); return; }
    setResources(a.data); setEntries(b.data); setReady(true);
  }
  useEffect(() => { void load().catch(() => setNotice("No se pudo conectar con el catálogo.")); }, []);
  async function chooseResource(id: string) {
    setResource(resources.find(item => item.id === id) ?? null); setVersions([]);
    if (!id) return;
    const { data, error } = await supabase.from("recurso_versiones").select("id,version,contenido").eq("recurso_id", id).order("version", { ascending: false });
    if (error) setNotice("No se pudo cargar el historial de versiones."); else setVersions(data ?? []);
  }
  async function saveResource(event: FormEvent) {
    event.preventDefault(); if (!resource || busy) return; setBusy(true); setNotice("");
    try {
      const { reinos, caminos, temas, uso, estado_editorial, fuente, preparacion, archivo_disponible } = resource;
      const { data, error } = await supabase.from("recursos").update({ reinos, caminos, temas, uso, estado_editorial, fuente, preparacion, archivo_disponible, activo: estado_editorial === "publicado" }).eq("id", resource.id).eq("version", resource.version).select("*").maybeSingle();
      if (error || !data) throw new Error("No se pudo guardar. Puede haber una edición más reciente: vuelve a cargar la ficha.");
      setResource(data); setNotice("Ficha guardada. El archivo y sus permisos se conservan; la versión anterior queda en el historial."); await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "No se pudo guardar la ficha."); } finally { setBusy(false); }
  }
  async function saveEntry(event: FormEvent) {
    event.preventDefault(); if (busy) return;
    if (entry.accion_url && !safeExternalUrl(entry.accion_url)) { setNotice("La acción debe tener una URL HTTPS válida, sin credenciales."); return; }
    if (entry.publicado && entry.estado === "borrador") { setNotice("Elige un estado distinto de borrador antes de publicar."); return; }
    setBusy(true); setNotice("");
    try {
      const { id, ...values } = entry;
      const result = id ? await supabase.from("catalogo_maiku").update(values).eq("id", id).select().single() : await supabase.from("catalogo_maiku").insert(values).select().single();
      if (result.error) throw result.error;
      setEntry(result.data); setNotice("Ficha del catálogo guardada y verificada."); await load();
    } catch { setNotice("No se pudo guardar el catálogo. Revisa los campos y la conexión."); } finally { setBusy(false); }
  }
  function exportMetadata() {
    const data = { exported_at: new Date().toISOString(), recursos: resources, catalogo: entries };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "patrimonio-maiku.json"; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <main className="admin-page"><p className="admin-eyebrow">Patrimonio Maikú</p><h1>Clasificación, publicación y convocatorias</h1><p>Una ficha por recurso. Las asociaciones reutilizan sus identificadores y mantienen sus permisos.</p>{notice && <p className="admin-notice" role="status">{notice}</p>}<button className="admin-button" onClick={() => void load()} disabled={busy}>Recargar</button>{" "}<button className="admin-button" onClick={exportMetadata} disabled={!ready}>Exportar catálogo JSON</button>
    <section className="admin-legacy-form"><h2>Recursos y versiones</h2><label htmlFor="resource-choice">Recurso existente</label><select id="resource-choice" value={resource?.id ?? ""} onChange={event => void chooseResource(event.target.value)}><option value="">Selecciona un recurso</option>{resources.map(item => <option key={item.id} value={item.id}>{item.titulo}</option>)}</select>
      {resource && <form onSubmit={saveResource}><p><Link href={`/admin/recursos/editar/${resource.id}`}>Editar contenido y archivos</Link>{" · "}<Link href={`/recursos/${resource.id}?preview=si`} target="_blank">Previsualizar ficha</Link></p><p>Versión {resource.version}</p>
        <fieldset><legend>Reinos</legend>{REALMS.map(realm => <label key={realm}><input type="checkbox" checked={resource.reinos?.includes(realm) ?? false} onChange={event => setResource({ ...resource, reinos: event.target.checked ? [...(resource.reinos ?? []), realm] : resource.reinos.filter(item => item !== realm) })}/>{realm}</label>)}</fieldset>
        <fieldset><legend>Caminos vitales</legend>{LIFE_PATHS.map(path => <label key={path.id}><input type="checkbox" checked={resource.caminos?.includes(path.id) ?? false} onChange={event => setResource({ ...resource, caminos: event.target.checked ? [...(resource.caminos ?? []), path.id] : resource.caminos.filter(item => item !== path.id) })}/>{path.name}</label>)}</fieldset>
        <label>Temas separados por coma<input value={resource.temas?.join(", ") ?? ""} onChange={event => setResource({ ...resource, temas: split(event.target.value) })}/></label>
        <label>Función del recurso<select value={resource.uso ?? "general"} onChange={event => setResource({ ...resource, uso: event.target.value })}>{[["general","General"],["guia_reino","PDF del reino"],["audio_semanal","Audio de la semana"],["diario","Diario imprimible"],["activacion_rubi","Activación Rubí"]].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Fuente<input value={resource.fuente ?? ""} onChange={event => setResource({ ...resource, fuente: event.target.value })}/></label><label>Preparación<textarea value={resource.preparacion ?? ""} onChange={event => setResource({ ...resource, preparacion: event.target.value })}/></label>
        <label>Estado editorial<select value={resource.estado_editorial ?? "publicado"} onChange={event => setResource({ ...resource, estado_editorial: event.target.value })}>{["borrador","revision","publicado","archivado"].map(state => <option key={state}>{state}</option>)}</select></label>
        <label><input type="checkbox" checked={resource.archivo_disponible ?? true} onChange={event => setResource({ ...resource, archivo_disponible: event.target.checked })}/>Archivo disponible y comprobado</label>
        <button className="admin-button" disabled={busy || !ready}>Guardar clasificación</button>
        {versions.length > 0 && <label>Recuperar clasificación de una versión (guardar para aplicar)<select value="" onChange={event => { const old = versions.find(item => item.id === Number(event.target.value))?.contenido; if (old) setResource({ ...resource, reinos: old.reinos, caminos: old.caminos, temas: old.temas, uso: old.uso, fuente: old.fuente, preparacion: old.preparacion, estado_editorial: "borrador" }); }}><option value="">Historial</option>{versions.map(item => <option key={item.id} value={item.id}>Versión {item.version}</option>)}</select></label>}
      </form>}
    </section>
    <section className="admin-legacy-form"><h2>Programas, encuentros y Guías</h2><label>Ficha<select value={entry.id ?? ""} onChange={event => setEntry(entries.find(item => item.id === event.target.value) ?? blank)}><option value="">Crear nueva ficha</option>{entries.map(item => <option key={item.id} value={item.id}>{item.titulo}</option>)}</select></label>
      <form onSubmit={saveEntry}>
        <label>Tipo<select value={entry.clase} onChange={event => setEntry({ ...entry, clase: event.target.value as CatalogueEntry["clase"] })}>{["programa","encuentro","guia"].map(type => <option key={type}>{type}</option>)}</select></label>
        <label>Título<input required maxLength={200} value={entry.titulo} onChange={event => setEntry({ ...entry, titulo: event.target.value })}/></label><label>Descripción, destinatarias y requisitos<textarea value={entry.descripcion} onChange={event => setEntry({ ...entry, descripcion: event.target.value })}/></label>
        <label>Espacio<select value={entry.espacio} onChange={event => setEntry({ ...entry, espacio: event.target.value as CatalogueEntry["espacio"] })}>{["maiku","red-rubi","belleza"].map(space => <option key={space}>{space}</option>)}</select></label>
        <label>Estado<select value={entry.estado} onChange={event => setEntry({ ...entry, estado: event.target.value })}>{Object.entries(CATALOGUE_STATES).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>URL de reserva o inscripción existente<input type="url" placeholder="https://" value={entry.accion_url ?? ""} onChange={event => setEntry({ ...entry, accion_url: event.target.value || null })}/></label><label>Texto del enlace<input value={entry.accion_texto} onChange={event => setEntry({ ...entry, accion_texto: event.target.value })}/></label>
        <label>Fecha y hora<input type="datetime-local" value={entry.fecha ? new Date(new Date(entry.fecha).getTime() - new Date(entry.fecha).getTimezoneOffset() * 60000).toISOString().slice(0,16) : ""} onChange={event => setEntry({ ...entry, fecha: event.target.value ? new Date(event.target.value).toISOString() : null })}/></label>
        <label>Precio aprobado (opcional)<input type="number" min="0" step="0.01" value={entry.precio ?? ""} onChange={event => setEntry({ ...entry, precio: event.target.value ? Number(event.target.value) : null })}/></label>
        <label>Modalidad<input value={entry.modalidad} onChange={event => setEntry({ ...entry, modalidad: event.target.value })}/></label>
        <fieldset><legend>Reinos relacionados</legend>{REALMS.map(realm => <label key={realm}><input type="checkbox" checked={entry.reinos.includes(realm)} onChange={event => setEntry({ ...entry, reinos: event.target.checked ? [...entry.reinos, realm] : entry.reinos.filter(item => item !== realm) })}/>{realm}</label>)}</fieldset>
        <fieldset><legend>Caminos relacionados</legend>{LIFE_PATHS.map(path => <label key={path.id}><input type="checkbox" checked={entry.caminos.includes(path.id)} onChange={event => setEntry({ ...entry, caminos: event.target.checked ? [...entry.caminos, path.id] : entry.caminos.filter(item => item !== path.id) })}/>{path.name}</label>)}</fieldset>
        <fieldset><legend>Recursos asociados</legend>{resources.map(item => <label key={item.id}><input type="checkbox" checked={entry.recurso_ids.includes(item.id)} onChange={event => setEntry({ ...entry, recurso_ids: event.target.checked ? [...entry.recurso_ids, item.id] : entry.recurso_ids.filter(id => id !== item.id) })}/>{item.titulo}</label>)}</fieldset>
        {entry.clase === "guia" && <><label>País<input value={entry.pais} onChange={event => setEntry({ ...entry, pais: event.target.value })}/></label><label>Idiomas<input value={entry.idioma} onChange={event => setEntry({ ...entry, idioma: event.target.value })}/></label><label>Certificaciones y servicios autorizados<textarea value={entry.certificaciones} onChange={event => setEntry({ ...entry, certificaciones: event.target.value })}/></label><label>Certificación vigente hasta<input type="date" value={entry.certificacion_hasta ?? ""} onChange={event => setEntry({ ...entry, certificacion_hasta: event.target.value || null })}/></label></>}
        <label><input type="checkbox" checked={entry.publicado} onChange={event => setEntry({ ...entry, publicado: event.target.checked })}/>Publicar ficha</label><p>El enlace externo no concede acceso ni confirma pagos. Publica únicamente precios, certificaciones y destinos verificados.</p><button className="admin-button" disabled={busy || !ready}>{busy ? "Guardando…" : "Guardar ficha"}</button>
      </form>
    </section>
  </main>;
}
