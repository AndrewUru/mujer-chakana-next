"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AlertTriangle, Bug, CalendarDays, Lightbulb, Plus, Search, StickyNote, Trash2, X, type LucideIcon } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import "./roadmap.css";

// Tabla y permisos: supabase/migrations/202612050001_admin_roadmap.sql
const TABLE = "admin_roadmap_items";

type Tipo = "mejora" | "bug" | "incidencia" | "nota";
type Estado = "pendiente" | "en_curso" | "hecho";
type Prioridad = "baja" | "media" | "alta" | "critica";
type Item = {
  id: string; tipo: Tipo; titulo: string; descripcion: string; estado: Estado; prioridad: Prioridad; area: string;
  responsable: string | null; fecha_objetivo: string | null; created_at: string; updated_at: string; completed_at: string | null;
};
type Draft = Omit<Item, "id" | "created_at" | "updated_at" | "completed_at"> & { id?: string };
type Admin = { user_id: string; display_name: string | null; email: string | null };

const TIPOS: Record<Tipo, { label: string; plural: string; icon: LucideIcon; placeholder: string }> = {
  mejora: { label: "Mejora", plural: "Mejoras", icon: Lightbulb, placeholder: "Qué queremos conseguir y por qué." },
  bug: { label: "Bug", plural: "Bugs", icon: Bug, placeholder: "Qué ocurre, dónde (página, dispositivo, navegador) y pasos para reproducirlo." },
  incidencia: { label: "Incidencia", plural: "Incidencias", icon: AlertTriangle, placeholder: "Qué está afectando a las usuarias, desde cuándo y a cuántas." },
  nota: { label: "Nota", plural: "Notas", icon: StickyNote, placeholder: "Escribe la nota para el equipo…" },
};
const ESTADOS: { id: Estado; label: string; hint: string }[] = [
  { id: "pendiente", label: "Pendiente", hint: "Detectado o planificado" },
  { id: "en_curso", label: "En curso", hint: "Alguien está en ello" },
  { id: "hecho", label: "Hecho", hint: "Resuelto o publicado" },
];
const PRIORIDADES: Record<Prioridad, { label: string; rank: number }> = {
  critica: { label: "Crítica", rank: 3 }, alta: { label: "Alta", rank: 2 }, media: { label: "Media", rank: 1 }, baja: { label: "Baja", rank: 0 },
};
const AREAS = ["Web", "Pagos", "Contenido", "Samari (IA)", "Admin", "Diseño"];
const DONE_VISIBLE = 12;

const emptyDraft = (tipo: Tipo, estado: Estado = "pendiente"): Draft => ({
  tipo, titulo: "", descripcion: "", estado, prioridad: tipo === "incidencia" ? "alta" : "media", area: "", responsable: null, fecha_objetivo: null,
});
const today = () => new Date().toISOString().slice(0, 10);
const shortDate = (value: string) => new Date(value.length === 10 ? `${value}T12:00:00` : value).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
const initials = (name: string) => name.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(part => part[0]!.toUpperCase()).join("");

// Las notas que vienen de la pizarra repiten el título en la primera línea del texto.
function noteBody(note: Item) {
  const text = note.descripcion.trim();
  return text.startsWith(note.titulo) ? text.slice(note.titulo.length).trim() : text;
}

function byPriority(a: Item, b: Item) {
  return PRIORIDADES[b.prioridad].rank - PRIORIDADES[a.prioridad].rank
    || (a.fecha_objetivo ?? "9999").localeCompare(b.fecha_objetivo ?? "9999")
    || b.updated_at.localeCompare(a.updated_at);
}

export default function RoadmapPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [query, setQuery] = useState("");
  const [tipo, setTipo] = useState<Tipo | "todos">("todos");
  const [owner, setOwner] = useState("todas");
  const [showAllDone, setShowAllDone] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<Estado | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const load = useCallback(async () => {
    const [{ data, error }, { data: team }] = await Promise.all([
      supabase.from(TABLE).select("*").order("updated_at", { ascending: false }),
      supabase.from("perfiles").select("user_id, display_name, email").eq("rol", "admin").order("display_name"),
    ]);
    if (error) { setStatus(["42P01", "PGRST205"].includes(error.code) ? "missing" : "error"); return; }
    setItems((data ?? []) as Item[]);
    setAdmins((team ?? []) as Admin[]);
    setStatus("ready");
  }, []);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setMe(data.user?.id ?? null));
    void load();
    // Lo que cambia otra administradora aparece sin recargar.
    const channel = supabase.channel("admin-roadmap")
      .on("postgres_changes", { event: "*", schema: "public", table: TABLE }, () => { void load(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [load]);

  useEffect(() => {
    const node = dialog.current;
    if (draft && node && !node.open) node.showModal();
    if (!draft && node?.open) node.close();
  }, [draft]);

  const adminName = useCallback((id: string | null) => {
    const admin = admins.find(item => item.user_id === id);
    return admin ? admin.display_name || admin.email || "Administradora" : null;
  }, [admins]);

  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("es");
    return items.filter(item =>
      (tipo === "todos" || item.tipo === tipo || item.tipo === "nota") &&
      (owner === "todas" || (owner === "mias" ? item.responsable === me : owner === "sin" ? !item.responsable : item.responsable === owner)) &&
      (!needle || `${item.titulo} ${item.descripcion} ${item.area}`.toLocaleLowerCase("es").includes(needle)));
  }, [items, query, tipo, owner, me]);

  const columns = useMemo(() => ESTADOS.map(column => {
    const list = visible.filter(item => item.tipo !== "nota" && item.estado === column.id);
    return { ...column, items: column.id === "hecho" ? list.sort((a, b) => (b.completed_at ?? b.updated_at).localeCompare(a.completed_at ?? a.updated_at)) : list.sort(byPriority) };
  }), [visible]);
  const notes = visible.filter(item => item.tipo === "nota");

  const stats = useMemo(() => {
    const open = items.filter(item => item.tipo !== "nota" && item.estado !== "hecho");
    const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString();
    return [
      { label: "Bugs abiertos", value: open.filter(item => item.tipo === "bug").length, detail: `${open.filter(item => item.tipo === "bug" && (item.prioridad === "critica" || item.prioridad === "alta")).length} de prioridad alta o crítica` },
      { label: "Incidencias abiertas", value: open.filter(item => item.tipo === "incidencia").length, detail: "Afectan a las usuarias ahora" },
      { label: "En curso", value: open.filter(item => item.estado === "en_curso").length, detail: `${open.filter(item => item.estado === "pendiente").length} pendientes` },
      { label: "Hechas este mes", value: items.filter(item => item.estado === "hecho" && item.tipo !== "nota" && (item.completed_at ?? "") >= monthAgo).length, detail: "Últimos 30 días" },
    ];
  }, [items]);

  async function move(id: string, estado: Estado) {
    const current = items.find(item => item.id === id);
    if (!current || current.estado === estado) return;
    setItems(list => list.map(item => item.id === id ? { ...item, estado, updated_at: new Date().toISOString(), completed_at: estado === "hecho" ? new Date().toISOString() : null } : item));
    const { error } = await supabase.from(TABLE).update({ estado }).eq("id", id);
    if (error) { setNotice({ error: true, text: "No se pudo mover la tarjeta. Revisa tu conexión." }); void load(); }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    const titulo = draft.titulo.trim();
    if (!titulo) return;
    setSaving(true);
    const payload = {
      tipo: draft.tipo, titulo, descripcion: draft.descripcion.trim(), estado: draft.estado, prioridad: draft.prioridad,
      area: draft.area.trim(), responsable: draft.responsable || null, fecha_objetivo: draft.fecha_objetivo || null,
    };
    const { error } = draft.id
      ? await supabase.from(TABLE).update(payload).eq("id", draft.id)
      : await supabase.from(TABLE).insert(payload);
    setSaving(false);
    if (error) { setNotice({ error: true, text: "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo." }); return; }
    setNotice({ text: draft.id ? "Cambios guardados." : `${TIPOS[draft.tipo].label} añadida al roadmap.` });
    setDraft(null);
    void load();
  }

  async function remove() {
    if (!draft?.id || !window.confirm(`¿Eliminar «${draft.titulo}»? No se puede deshacer.`)) return;
    setSaving(true);
    const { error } = await supabase.from(TABLE).delete().eq("id", draft.id);
    setSaving(false);
    if (error) { setNotice({ error: true, text: "No se pudo eliminar. Inténtalo de nuevo." }); return; }
    setNotice({ text: "Entrada eliminada." });
    setDraft(null);
    void load();
  }

  const open = (item: Item) => setDraft({ ...item });

  // Función y no componente: un componente declarado aquí dentro se volvería a
  // montar en cada render y cortaría el arrastre en curso.
  function renderCard(item: Item) {
    const meta = TIPOS[item.tipo];
    const name = adminName(item.responsable);
    const overdue = item.fecha_objetivo && item.estado !== "hecho" && item.fecha_objetivo < today();
    return <article key={item.id} className="roadmap-card" data-tipo={item.tipo} data-dragging={dragId === item.id} draggable
      onDragStart={event => { setDragId(item.id); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", item.id); }}
      onDragEnd={() => { setDragId(null); setDropTarget(null); }}>
      <div className="roadmap-card-top">
        <span className={`roadmap-type is-${item.tipo}`}><meta.icon size={13} aria-hidden="true" />{meta.label}</span>
        <span className={`roadmap-priority is-${item.prioridad}`}>{PRIORIDADES[item.prioridad].label}</span>
      </div>
      <h3><button type="button" onClick={() => open(item)}>{item.titulo}</button></h3>
      {item.descripcion && <p>{item.descripcion}</p>}
      <footer>
        {item.area && <span className="admin-badge">{item.area}</span>}
        {item.fecha_objetivo && <span className={`roadmap-date ${overdue ? "is-overdue" : ""}`}><CalendarDays size={13} aria-hidden="true" />{overdue ? "Vencida · " : ""}{shortDate(item.fecha_objetivo)}</span>}
        {name && <span className="roadmap-owner" title={name} aria-label={`Responsable: ${name}`}>{initials(name)}</span>}
      </footer>
      <label className="roadmap-move"><span>Mover a</span>
        <select value={item.estado} onChange={event => void move(item.id, event.target.value as Estado)} aria-label={`Mover «${item.titulo}»`}>
          {ESTADOS.map(column => <option key={column.id} value={column.id}>{column.label}</option>)}
        </select>
      </label>
    </article>;
  }

  return <main className="admin-page roadmap">
    <header className="admin-heading">
      <div><p className="admin-eyebrow">Equipo</p><h1>Roadmap.</h1><p className="admin-subtitle">Mejoras, bugs, incidencias y notas del equipo en un solo lugar. Arrastra las tarjetas para cambiar su estado.</p></div>
      <div className="roadmap-create">
        <button className="admin-button primary" onClick={() => setDraft(emptyDraft("mejora"))}><Plus size={16} aria-hidden="true" /> Nueva mejora</button>
        <button className="admin-button" onClick={() => setDraft(emptyDraft("bug"))}><Bug size={16} aria-hidden="true" /> Reportar bug</button>
        <button className="admin-button" onClick={() => setDraft(emptyDraft("incidencia"))}><AlertTriangle size={16} aria-hidden="true" /> Incidencia</button>
      </div>
    </header>

    {notice && <div role={notice.error ? "alert" : "status"} className={`admin-notice ${notice.error ? "error" : ""}`}>{notice.text}</div>}

    {status === "loading" ? <div className="admin-empty" role="status">Cargando el roadmap…</div>
      : status === "missing" ? <div className="admin-notice error" role="alert">Falta crear la tabla del roadmap: aplica la migración <code>202612050001_admin_roadmap.sql</code> en Supabase.</div>
      : status === "error" ? <div className="admin-notice error" role="alert">No pudimos cargar el roadmap. <button className="admin-button" onClick={() => { setStatus("loading"); void load(); }}>Reintentar</button></div>
      : <>
        <section className="admin-stats" aria-label="Resumen">
          {stats.map(stat => <div className="admin-stat" key={stat.label}><span>{stat.label}</span><strong>{stat.value}</strong><small>{stat.detail}</small></div>)}
        </section>

        <div className="roadmap-toolbar">
          <label className="admin-search"><Search size={18} aria-hidden="true" /><input value={query} onChange={event => setQuery(event.target.value)} aria-label="Buscar en el roadmap" placeholder="Buscar por título, descripción o área…" /></label>
          <div className="roadmap-chips" role="group" aria-label="Filtrar por tipo">
            {(["todos", "mejora", "bug", "incidencia"] as const).map(value => <button key={value} type="button" aria-pressed={tipo === value} onClick={() => setTipo(value)}>{value === "todos" ? "Todo" : TIPOS[value].plural}</button>)}
          </div>
          <select value={owner} onChange={event => setOwner(event.target.value)} aria-label="Filtrar por responsable">
            <option value="todas">Todas las responsables</option>
            <option value="mias">Asignadas a mí</option>
            <option value="sin">Sin asignar</option>
            {admins.map(admin => <option key={admin.user_id} value={admin.user_id}>{admin.display_name || admin.email}</option>)}
          </select>
        </div>

        <div className="roadmap-layout">
          <div className="roadmap-board">
            {columns.map(column => {
              const shown = column.id === "hecho" && !showAllDone ? column.items.slice(0, DONE_VISIBLE) : column.items;
              return <section key={column.id} className="roadmap-column" data-drop={dropTarget === column.id} aria-labelledby={`col-${column.id}`}
                onDragOver={event => { if (!dragId) return; event.preventDefault(); setDropTarget(column.id); }}
                onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null); }}
                onDrop={event => { event.preventDefault(); const id = event.dataTransfer.getData("text/plain") || dragId; setDropTarget(null); setDragId(null); if (id) void move(id, column.id); }}>
                <header><div><h2 id={`col-${column.id}`}>{column.label}</h2><small>{column.hint}</small></div><span className="roadmap-count">{column.items.length}</span></header>
                <div className="roadmap-cards">
                  {shown.map(renderCard)}
                  {!column.items.length && <p className="roadmap-empty">{column.id === "pendiente" ? "Nada pendiente con estos filtros." : column.id === "en_curso" ? "Arrastra aquí lo que empieces." : "Aquí aparecerá lo resuelto."}</p>}
                  {column.id === "hecho" && column.items.length > DONE_VISIBLE && <button type="button" className="admin-button" onClick={() => setShowAllDone(value => !value)}>{showAllDone ? "Ver menos" : `Ver las ${column.items.length}`}</button>}
                </div>
                {column.id !== "hecho" && <button type="button" className="roadmap-add" onClick={() => setDraft(emptyDraft("mejora", column.id))}><Plus size={14} aria-hidden="true" /> Añadir</button>}
              </section>;
            })}
          </div>

          <aside className="roadmap-notes" aria-labelledby="notes-title">
            <header><div><h2 id="notes-title">Notas</h2><small>Acuerdos, recordatorios y contexto</small></div><button type="button" className="admin-button" onClick={() => setDraft(emptyDraft("nota"))}><Plus size={14} aria-hidden="true" /> Nota</button></header>
            {notes.length ? notes.map(note => <article key={note.id} className="roadmap-note">
              <h3><button type="button" onClick={() => open(note)}>{note.titulo}</button></h3>
              {noteBody(note) && <p>{noteBody(note)}</p>}
              <small>{adminName(note.responsable) ? `${adminName(note.responsable)} · ` : ""}{shortDate(note.updated_at)}</small>
            </article>) : <p className="roadmap-empty">Todavía no hay notas.</p>}
          </aside>
        </div>
      </>}

    <dialog ref={dialog} className="roadmap-dialog" aria-labelledby="roadmap-dialog-title" onClose={() => setDraft(null)}>
      {draft && <form onSubmit={save}>
        <header>
          <h2 id="roadmap-dialog-title">{draft.id ? `Editar ${TIPOS[draft.tipo].label.toLowerCase()}` : draft.tipo === "nota" ? "Nueva nota" : draft.tipo === "bug" ? "Reportar un bug" : `Nueva ${TIPOS[draft.tipo].label.toLowerCase()}`}</h2>
          <button type="button" className="roadmap-close" onClick={() => setDraft(null)} aria-label="Cerrar"><X size={18} /></button>
        </header>
        <fieldset className="roadmap-types"><legend>Tipo</legend>
          {(Object.keys(TIPOS) as Tipo[]).map(value => { const Icon = TIPOS[value].icon; return <label key={value} data-checked={draft.tipo === value}>
            <input type="radio" name="tipo" value={value} checked={draft.tipo === value} onChange={() => setDraft({ ...draft, tipo: value })} /><Icon size={15} aria-hidden="true" />{TIPOS[value].label}
          </label>; })}
        </fieldset>
        <div className="admin-fields">
          <label className="wide">Título<input required maxLength={160} value={draft.titulo} onChange={event => setDraft({ ...draft, titulo: event.target.value })} placeholder={draft.tipo === "bug" ? "Ej.: El audio del día no suena en iPhone" : "Resumen en una línea"} autoFocus /></label>
          <label className="wide">{draft.tipo === "nota" ? "Nota" : "Descripción"}<textarea rows={5} maxLength={4000} value={draft.descripcion} onChange={event => setDraft({ ...draft, descripcion: event.target.value })} placeholder={TIPOS[draft.tipo].placeholder} /></label>
          {draft.tipo !== "nota" && <>
            <label>Estado<select value={draft.estado} onChange={event => setDraft({ ...draft, estado: event.target.value as Estado })}>{ESTADOS.map(column => <option key={column.id} value={column.id}>{column.label}</option>)}</select></label>
            <label>Prioridad<select value={draft.prioridad} onChange={event => setDraft({ ...draft, prioridad: event.target.value as Prioridad })}>{(Object.keys(PRIORIDADES) as Prioridad[]).map(value => <option key={value} value={value}>{PRIORIDADES[value].label}</option>)}</select></label>
            <label>Área<input list="roadmap-areas" maxLength={60} value={draft.area} onChange={event => setDraft({ ...draft, area: event.target.value })} placeholder="Web, Pagos, Contenido…" /></label>
            <label>Fecha objetivo<input type="date" value={draft.fecha_objetivo ?? ""} onChange={event => setDraft({ ...draft, fecha_objetivo: event.target.value || null })} /></label>
          </>}
          <label className={draft.tipo === "nota" ? "wide" : ""}>{draft.tipo === "nota" ? "Autora o responsable" : "Responsable"}<select value={draft.responsable ?? ""} onChange={event => setDraft({ ...draft, responsable: event.target.value || null })}>
            <option value="">Sin asignar</option>
            {admins.map(admin => <option key={admin.user_id} value={admin.user_id}>{admin.display_name || admin.email}{admin.user_id === me ? " (yo)" : ""}</option>)}
          </select></label>
        </div>
        <datalist id="roadmap-areas">{Array.from(new Set([...AREAS, ...items.map(item => item.area).filter(Boolean)])).map(area => <option key={area} value={area} />)}</datalist>
        <footer>
          {draft.id && <button type="button" className="admin-button danger" onClick={() => void remove()} disabled={saving}><Trash2 size={15} aria-hidden="true" /> Eliminar</button>}
          <span />
          <button type="button" className="admin-button" onClick={() => setDraft(null)}>Cancelar</button>
          <button type="submit" className="admin-button primary" disabled={saving || !draft.titulo.trim()}>{saving ? "Guardando…" : "Guardar"}</button>
        </footer>
      </form>}
    </dialog>
  </main>;
}
