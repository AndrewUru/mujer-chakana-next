"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { CATALOGUE_STATES, safeExternalUrl, type CatalogueEntry } from "@/lib/maiku-catalogue";
import styles from "./MaikuHub.module.css";
export default function MaikuCatalogue({ space, realm, path, guides = false }: { space?: string; realm?: string; path?: string; guides?: boolean }) {
  const [items, setItems] = useState<CatalogueEntry[]>([]);
  const [state, setState] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState({ pais: "", idioma: "", modalidad: "" });
  useEffect(() => {
    let active = true;
    async function load() {
      setState("loading");
      let query = supabase.from("catalogo_maiku").select("*").eq("publicado", true).neq("estado", "borrador").order("fecha", { ascending: true, nullsFirst: false });
      if (space) query = query.eq("espacio", space);
      if (realm) query = query.contains("reinos", [realm]);
      if (path) query = query.contains("caminos", [path]);
      if (guides) query = query.eq("clase", "guia");
      const { data, error } = await query;
      if (active) { setItems(data ?? []); setState(error ? ["42P01", "PGRST205"].includes(error.code) ? "unavailable" : "error" : "ready"); }
    }
    void load().catch(() => { if (active) setState("error"); });
    return () => { active = false; };
  }, [space, realm, path, guides, attempt]);
  if (state === "loading") return <p role="status">Consultando la agenda y los acompañamientos…</p>;
  if (state === "error") return <p role="alert">No pudimos cargar el catálogo. <button onClick={() => setAttempt(n => n + 1)}>Reintentar</button></p>;
  if (!items.length) return <p className={styles.empty}>Todavía no hay {guides ? "Guías publicadas" : "convocatorias publicadas"} para este espacio. <Link href="/aprende">Explorar las lecturas abiertas ↗</Link></p>;
  const visible = guides ? items.filter(item => Object.entries(filters).every(([key, value]) => !value || item[key as keyof typeof filters] === value)) : items;
  return <>{guides && <div className={styles.filters}>{([['pais','País'],['idioma','Idioma'],['modalidad','Modalidad']] as const).map(([key,label]) => <label key={key}>{label}<select value={filters[key]} onChange={event => setFilters({ ...filters, [key]: event.target.value })}><option value="">Todos</option>{Array.from(new Set(items.map(item => item[key]).filter(Boolean))).sort().map(value => <option key={value}>{value}</option>)}</select></label>)}</div>}
  {!visible.length && <p role="status">No hay Guías con esta combinación. Prueba otros filtros.</p>}
  <div className={styles.entries}>{visible.map(item => {
    const url = safeExternalUrl(item.accion_url);
    const certified = item.certificacion_hasta && item.certificacion_hasta >= new Date().toISOString().slice(0, 10);
    return <article key={item.id}><p className={styles.kicker}>{item.clase} · {CATALOGUE_STATES[item.estado]}</p><h3>{item.titulo}</h3><p>{item.descripcion}</p>
      {item.fecha && <time dateTime={item.fecha}>{new Date(item.fecha).toLocaleString("es-ES", { dateStyle: "long", timeStyle: "short" })}</time>}
      <p>{[item.modalidad, item.pais, item.idioma].filter(Boolean).join(" · ")}</p>
      {item.clase === "guia" && <p>{certified ? `Certificación vigente hasta ${item.certificacion_hasta}: ${item.certificaciones}` : "Certificación pendiente de actualización"}</p>}
      {item.precio !== null && <p>{new Intl.NumberFormat("es-ES", { style: "currency", currency: /^[A-Z]{3}$/.test(item.moneda) ? item.moneda : "EUR" }).format(item.precio)}</p>}
      {url && item.estado !== "cerrado" && (item.clase !== "guia" || certified) && <a href={url} target="_blank" rel="noopener noreferrer">{item.accion_texto} ↗</a>}
      {item.recurso_ids?.length > 0 && <nav aria-label={`Recursos de ${item.titulo}`}>{item.recurso_ids.filter(id => /^[0-9a-f-]{36}$/i.test(id)).map((id, index) => <Link key={id} href={`/recursos/${id}`}>Consultar recurso {index + 1} ↗</Link>)}</nav>}
    </article>;
  })}</div></>;
}
