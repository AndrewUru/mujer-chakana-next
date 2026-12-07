"use client";

import { Suspense, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, BookOpen, Check, ChevronDown, Clock3, Headphones, Lock, Play, Search, SlidersHorizontal, Sparkles, Heart, X } from "lucide-react";
import { useResourceFavorites } from "./useResourceFavorites";
import { LIFE_PATHS, REALMS, resourceMatchesRealm } from "@/lib/experience";
import styles from "./RecursosList.module.css";

type Tier = "gratuito" | "mensual" | "anual";
type Recurso = {
  id: string;
  tipo: string;
  titulo: string;
  url?: string;
  descripcion: string;
  imagen_url?: string;
  fase?: string;
  arquetipo?: string;
  elemento?: string;
  reinos?: string[];
  caminos?: string[];
  temas?: string[];
  archivo_disponible?: boolean;
  tipo_suscripcion: Tier | Tier[];
};
type Format = "audio" | "pdf" | "video" | "otro";
type Access = "todos" | "disponibles" | "exclusivos";
type Filters = { q: string; formato: Format | "todos"; acceso: Access; favoritos: string; reino: string; camino: string; tema: string };
const formats = {
  audio: { label: "Audios", singular: "Audio", action: "Explorar audio", icon: Headphones },
  pdf: { label: "Guías PDF", singular: "Guía PDF", action: "Abrir guía", icon: BookOpen },
  video: { label: "Vídeos", singular: "Vídeo", action: "Explorar vídeo", icon: Play },
  otro: { label: "Otros recursos", singular: "Recurso", action: "Explorar recurso", icon: Sparkles },
};
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
function getFormat(value: string): Format {
  const type = normalize(value);
  return type === "audio" || type === "pdf" || type === "video" ? type : "otro";
}

export default function RecursosList(props: { recursos: Recurso[]; isSubscriber: boolean }) {
  return <Suspense fallback={<p role="status">Preparando tus filtros…</p>}><ResourceLibrary {...props} /></Suspense>;
}

function ResourceLibrary({ recursos, isSubscriber }: { recursos: Recurso[]; isSubscriber: boolean }) {
  const favorites = useResourceFavorites();
  const searchId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const searchParams = useSearchParams();
  const onlyFavorites = searchParams.get("favoritos") === "si";
  const query = searchParams.get("q") ?? "";
  const requestedFormat = searchParams.get("formato");
  const format = requestedFormat === "audio" || requestedFormat === "pdf" || requestedFormat === "video" || requestedFormat === "otro" ? requestedFormat : "todos";
  const requestedAccess = searchParams.get("acceso");
  const access = requestedAccess === "disponibles" || requestedAccess === "exclusivos" ? requestedAccess : "todos";
  const normalizedQuery = normalize(query);
  const realm = searchParams.get("reino") || "todos";
  const path = searchParams.get("camino") || "todos";
  const topic = searchParams.get("tema") || "todos";

  const [filtersOpen, setFiltersOpen] = useState(false);
  const advancedId = useId();

  function updateFilters(changes: Partial<Filters>) {
    const url = new URL(window.location.href);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === "" || (key !== "q" && value === "todos")) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    });
    // Keep one history entry for the library and avoid refetching on each keystroke.
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }
  const library = useMemo(() => Array.from(new Map(recursos.map(resource => [resource.id, resource])).values()).map(resource => {
    const tiers = (Array.isArray(resource.tipo_suscripcion) ? resource.tipo_suscripcion : [resource.tipo_suscripcion]).map(tier => typeof tier === "string" ? normalize(tier) : "");
    const free = tiers.includes("gratuito");
    const paid = tiers.includes("mensual") || tiers.includes("anual");
    return {
      ...resource,
      format: getFormat(resource.tipo),
      available: free || (paid && isSubscriber),
      readyToUse: resource.archivo_disponible !== false && (free || (paid && isSubscriber)),
      knownAccess: free || paid,
      plan: free ? "Gratuito" : tiers.includes("mensual") && tiers.includes("anual") ? "Mensual · Anual" : tiers.includes("mensual") ? "Plan mensual" : tiers.includes("anual") ? "Plan anual" : "Acceso por confirmar",
    };
  }), [recursos, isSubscriber]);
  const availableCount = library.filter(resource => resource.readyToUse).length;
  const visible = library.filter(resource =>
    (realm === "todos" || resourceMatchesRealm(resource, realm)) &&
    (path === "todos" || resource.caminos?.includes(path)) &&
    (topic === "todos" || resource.temas?.includes(topic)) &&
    (!onlyFavorites || (favorites.ready && favorites.ids.includes(String(resource.id)))) &&
    (format === "todos" || resource.format === format) &&
    (access === "todos" || (access === "disponibles" ? resource.readyToUse : !resource.available && resource.knownAccess)) &&
    normalize([resource.titulo, resource.descripcion, resource.fase, resource.arquetipo, resource.elemento].filter(Boolean).join(" ")).includes(normalizedQuery)
  );
  const hasFilters = realm !== "todos" || path !== "todos" || topic !== "todos" || onlyFavorites || query !== "" || format !== "todos" || access !== "todos";
  const activeFilters: { key: keyof Filters; label: string; reset: string }[] = [
    ...(realm !== "todos" ? [{ key: "reino" as const, label: realm, reset: "todos" }] : []),
    ...(path !== "todos" ? [{ key: "camino" as const, label: LIFE_PATHS.find(item => item.id === path)?.name ?? path, reset: "todos" }] : []),
    ...(topic !== "todos" ? [{ key: "tema" as const, label: topic, reset: "todos" }] : []),
    ...(access !== "todos" ? [{ key: "acceso" as const, label: access === "disponibles" ? "Disponible para mí" : "Por desbloquear", reset: "todos" }] : []),
  ];
  const reset = () => {
    updateFilters({ q: "", formato: "todos", acceso: "todos", favoritos: "", reino: "todos", camino: "todos", tema: "todos" });
    searchRef.current?.focus();
  };

  return (
    <div className={styles.library}>
      {library.length > 0 && <>
        <div className={styles.toolbar}>
          <div className={styles.search}>
            <Search size={19} aria-hidden="true" />
            <label className={styles.srOnly} htmlFor={searchId}>Buscar en la biblioteca</label>
            <input ref={searchRef} id={searchId} type="search" placeholder="Busca una práctica, un tema…" value={query} onChange={event => updateFilters({ q: event.target.value })} />
            {query && <button type="button" onClick={() => { updateFilters({ q: "" }); searchRef.current?.focus(); }} aria-label="Borrar búsqueda"><X size={16} aria-hidden="true" /></button>}
          </div>
          <button type="button" className={styles.filterToggle} aria-expanded={filtersOpen} aria-controls={advancedId} onClick={() => setFiltersOpen(value => !value)}>
            <SlidersHorizontal size={17} aria-hidden="true" /> Filtros {activeFilters.length > 0 && <span>{activeFilters.length}</span>}<ChevronDown size={16} aria-hidden="true" />
          </button>
          <button className={styles.favoritesToggle} type="button" aria-pressed={onlyFavorites} disabled={!favorites.ready} onClick={() => updateFilters({ favoritos: onlyFavorites ? "" : "si" })}>
            <Heart size={17} aria-hidden="true" fill={onlyFavorites ? "currentColor" : "none"} /> Mis favoritos <span>{library.filter(resource => favorites.ids.includes(String(resource.id))).length}</span>
          </button>
        </div>
        <div className={styles.formatRow}>
          <div className={styles.filters} role="group" aria-label="Filtrar por formato">
            <button type="button" aria-pressed={format === "todos"} onClick={() => updateFilters({ formato: "todos" })}>Todo <span>{library.length}</span></button>
            {(Object.keys(formats) as Format[]).filter(key => library.some(resource => resource.format === key)).map(key => {
              const Icon = formats[key].icon;
              return <button key={key} type="button" aria-pressed={format === key} onClick={() => updateFilters({ formato: key })}><Icon size={16} aria-hidden="true" />{formats[key].label}<span>{library.filter(resource => resource.format === key).length}</span></button>;
            })}
          </div>
        </div>
        <div id={advancedId} className={styles.advancedFilters} hidden={!filtersOpen}>
          <fieldset className={styles.realmFilters}>
            <legend>Explora por reino</legend>
            <div className={styles.filters}>
              <button type="button" aria-pressed={realm === "todos"} onClick={() => updateFilters({ reino: "todos" })}>Todos los reinos</button>
              {REALMS.map(item => <button key={item} type="button" aria-pressed={realm === item} onClick={() => updateFilters({ reino: item })}>{item}</button>)}
            </div>
          </fieldset>
          <div className={styles.selectGrid}>
            <label className={styles.selectField}><span>Acceso</span>
              <select value={access} onChange={event => updateFilters({ acceso: event.target.value as Access })}>
                <option value="todos">Todo el contenido</option><option value="disponibles">Disponible para mí</option><option value="exclusivos">Por desbloquear</option>
              </select>
            </label>
            <label className={styles.selectField}><span>Mi Camino</span>
              <select value={path} onChange={event => updateFilters({ camino: event.target.value })}>
                <option value="todos">Todos los caminos</option>
                {LIFE_PATHS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className={styles.selectField}><span>Tema</span>
              <select value={topic} onChange={event => updateFilters({ tema: event.target.value })}>
                <option value="todos">Todos los temas</option>
                {Array.from(new Set([...library.flatMap(item => item.temas ?? []), ...(topic === "todos" ? [] : [topic])])).sort().map(item => <option key={item}>{item}</option>)}
              </select>
            </label>
          </div>
        </div>
        {activeFilters.length > 0 && <div className={styles.activeFilters} aria-label="Filtros activos">
          {activeFilters.map(filter => <button key={filter.key} type="button" onClick={() => updateFilters({ [filter.key]: filter.reset })} aria-label={"Quitar filtro: " + filter.label}>{filter.label}<X size={14} aria-hidden="true" /></button>)}
        </div>}
        <div className={styles.filterSummary}>
          <span className={styles.resultCount} role="status" aria-live="polite" aria-atomic="true">{visible.length} {visible.length === 1 ? "recurso" : "recursos"}{hasFilters ? " en tu selección" : " para explorar"}</span>
          {hasFilters ? <button type="button" className={styles.reset} onClick={reset}><X size={15} aria-hidden="true" /> Limpiar filtros</button> : <span className={styles.inventory}>{availableCount} disponibles para ti</span>}
        </div>
        {onlyFavorites && <p className={styles.favoriteHint}>{favorites.userId ? (favorites.synced ? "Tus favoritos están sincronizados con tu cuenta." : "Tus favoritos se guardan en este navegador para tu cuenta.") : <Link href="/auth/login">Inicia sesión para guardar y consultar tus favoritos <ArrowUpRight size={14} aria-hidden="true" /></Link>}</p>}
      </>}
      {favorites.error && <p className={styles.favoriteHint} role="alert">{favorites.error}</p>}
      <div className={styles.grid}>
        {visible.map(resource => {
          const meta = formats[resource.format];
          const Icon = meta.icon;
          return <article key={resource.id} className={styles.card} data-format={resource.format}>
            <div className={styles.art} aria-hidden="true">
              {resource.imagen_url && <Image src={resource.imagen_url} alt="" fill sizes="(max-width: 640px) 100vw, (max-width: 1100px) 50vw, 33vw" className={styles.cover} />}
              <span className={styles.orbit} /><span className={styles.orbitInner} />
              {resource.format === "audio" && <div className={styles.wave}>{[18, 32, 22, 48, 65, 38, 76, 48, 28, 58, 36, 20, 30].map((height, index) => <i key={index} style={{ height }} />)}</div>}
              <span className={styles.artIcon}><Icon size={30} strokeWidth={1.2} /></span>
              <span className={styles.formatLabel}>{meta.singular}</span>
              <span className={styles.artNumber}>{resource.archivo_disponible === false || !resource.knownAccess ? <Clock3 size={14} /> : resource.readyToUse ? <Check size={15} /> : <Lock size={14} />}</span>
            </div>
            <div className={styles.body}>
              <div className={styles.metadata}><span>{resource.plan}</span><span>{resource.archivo_disponible === false ? "Archivo en preparación" : resource.available ? "Disponible" : resource.knownAccess ? "Exclusivo" : "Próximamente"}</span></div>
              <h3>{resource.titulo}</h3>
              {favorites.userId && <button className={styles.favoriteButton} type="button" disabled={!favorites.ready || Boolean(favorites.error)} aria-pressed={favorites.ids.includes(String(resource.id))} aria-label={`${favorites.ids.includes(String(resource.id)) ? "Quitar de" : "Añadir a"} favoritos: ${resource.titulo}`} onClick={() => favorites.toggle(String(resource.id))}><Heart size={16} aria-hidden="true" fill={favorites.ids.includes(String(resource.id)) ? "currentColor" : "none"} />{favorites.ids.includes(String(resource.id)) ? "Guardado" : "Guardar"}</button>}
              <p>{resource.descripcion || "Un espacio para acompañar tu práctica y volver a ti."}</p>
              {[resource.fase, resource.arquetipo, resource.elemento].some(Boolean) && <div className={styles.tags}>{[resource.fase, resource.arquetipo, resource.elemento].filter(Boolean).map((tag, index) => <span key={index}>{tag}</span>)}</div>}
              {resource.knownAccess ? <Link className={styles.cardLink} href={resource.available ? `/recursos/${resource.id}` : "/suscripcion"} aria-label={`${resource.available ? (resource.archivo_disponible === false ? "Ver detalles" : meta.action) : "Conocer planes"}: ${resource.titulo}`}>
                <span>{resource.available ? (resource.archivo_disponible === false ? "Ver detalles" : meta.action) : "Conocer planes"}</span>
                {resource.available ? <ArrowUpRight size={18} aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />}
              </Link> : <span className={styles.pending}>Estamos preparando su acceso</span>}
            </div>
          </article>;
        })}
      </div>
      {visible.length === 0 && <div className={styles.empty}>
        <BookOpen size={32} strokeWidth={1} aria-hidden="true" />
        <h3>{onlyFavorites ? "Tus próximas pausas, aquí" : library.length ? "Probemos otro camino" : "Tu biblioteca está creciendo"}</h3>
        <p>{onlyFavorites ? "Guarda recursos con el corazón para encontrarlos aquí. Si ya tienes favoritos, prueba a limpiar los otros filtros." : library.length ? "No hay recursos que coincidan con esta selección. Prueba otra palabra o explora todos los formatos." : "Estamos preparando audios, guías y nuevas prácticas para acompañarte. Vuelve pronto."}</p>
        {hasFilters && <button type="button" onClick={reset}>Ver todos los recursos <ArrowUpRight size={16} aria-hidden="true" /></button>}
      </div>}
    </div>
  );
}
