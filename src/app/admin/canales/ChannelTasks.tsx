"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CalendarDays, Link2, Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { adminName, initials, PRIORITIES, safeLink, shortDate, TASK_STATES, todayIso, type Admin, type Channel, type Priority, type Task, type TaskState } from "./shared";
import "../roadmap/roadmap.css";

type Draft = Pick<Task, "titulo" | "descripcion" | "estado" | "prioridad" | "responsable" | "fecha_entrega" | "enlace"> & { id?: string };
const DONE_VISIBLE = 10;
const emptyDraft = (estado: TaskState = "pendiente"): Draft => ({ titulo: "", descripcion: "", estado, prioridad: "media", responsable: null, fecha_entrega: null, enlace: "" });

type Props = {
  channel: Channel;
  tasks: Task[];
  admins: Admin[];
  me: string | null;
  setTasks: (update: (tasks: Task[]) => Task[]) => void;
  reload: () => void;
};

export default function ChannelTasks({ channel, tasks, admins, me, setTasks, reload }: Props) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [mine, setMine] = useState(false);
  const [showAllDone, setShowAllDone] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<TaskState | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const node = dialog.current;
    if (draft && node && !node.open) node.showModal();
    if (!draft && node?.open) node.close();
  }, [draft]);

  const columns = useMemo(() => TASK_STATES.map(column => {
    const list = tasks.filter(task => task.estado === column.id && (!mine || task.responsable === me));
    list.sort(column.id === "hecho"
      ? (a, b) => (b.completed_at ?? b.updated_at).localeCompare(a.completed_at ?? a.updated_at)
      : (a, b) => PRIORITIES[b.prioridad].rank - PRIORITIES[a.prioridad].rank
        || (a.fecha_entrega ?? "9999").localeCompare(b.fecha_entrega ?? "9999")
        || b.updated_at.localeCompare(a.updated_at));
    return { ...column, items: list };
  }), [tasks, mine, me]);

  async function move(id: string, estado: TaskState) {
    const current = tasks.find(task => task.id === id);
    if (!current || current.estado === estado) return;
    const now = new Date().toISOString();
    setTasks(list => list.map(task => task.id === id ? { ...task, estado, updated_at: now, completed_at: estado === "hecho" ? now : null } : task));
    const { error } = await supabase.from("admin_channel_tasks").update({ estado }).eq("id", id);
    if (error) { setNotice({ error: true, text: "No se pudo mover la tarea. Revisa tu conexión." }); reload(); }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft?.titulo.trim()) return;
    const enlace = draft.enlace.trim();
    if (enlace && !safeLink(enlace)) { setNotice({ error: true, text: "El enlace tiene que empezar por https://" }); return; }
    setSaving(true);
    const payload = {
      titulo: draft.titulo.trim(), descripcion: draft.descripcion.trim(), estado: draft.estado, prioridad: draft.prioridad,
      responsable: draft.responsable || null, fecha_entrega: draft.fecha_entrega || null, enlace,
    };
    const { error } = draft.id
      ? await supabase.from("admin_channel_tasks").update(payload).eq("id", draft.id)
      : await supabase.from("admin_channel_tasks").insert({ ...payload, canal_id: channel.id });
    setSaving(false);
    if (error) { setNotice({ error: true, text: "No se pudo guardar la tarea. Inténtalo de nuevo." }); return; }
    setNotice({ text: draft.id ? "Tarea actualizada." : "Tarea creada." });
    setDraft(null);
    reload();
  }

  async function remove() {
    if (!draft?.id || !window.confirm(`¿Eliminar «${draft.titulo}»? No se puede deshacer.`)) return;
    setSaving(true);
    const { error } = await supabase.from("admin_channel_tasks").delete().eq("id", draft.id);
    setSaving(false);
    if (error) { setNotice({ error: true, text: "No se pudo eliminar la tarea." }); return; }
    setNotice({ text: "Tarea eliminada." });
    setDraft(null);
    reload();
  }

  // Función y no componente anidado: así no se remonta la tarjeta durante el arrastre.
  function renderTask(task: Task) {
    const name = adminName(admins, task.responsable);
    const overdue = task.fecha_entrega && task.estado !== "hecho" && task.fecha_entrega < todayIso();
    const link = task.enlace ? safeLink(task.enlace) : null;
    return <article key={task.id} className="roadmap-card" data-tipo="tarea" data-dragging={dragId === task.id} draggable
      onDragStart={event => { setDragId(task.id); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", task.id); }}
      onDragEnd={() => { setDragId(null); setDropTarget(null); }}>
      <div className="roadmap-card-top"><span className={`roadmap-priority is-${task.prioridad}`}>{PRIORITIES[task.prioridad].label}</span></div>
      <h3><button type="button" onClick={() => setDraft({ ...task })}>{task.titulo}</button></h3>
      {task.descripcion && <p>{task.descripcion}</p>}
      <footer>
        {link && <a className="canal-task-link" href={link} target="_blank" rel="noopener noreferrer"><Link2 size={13} aria-hidden="true" /> Ver pieza</a>}
        {task.fecha_entrega && <span className={`roadmap-date ${overdue ? "is-overdue" : ""}`}><CalendarDays size={13} aria-hidden="true" />{overdue ? "Vencida · " : "Entrega "}{shortDate(task.fecha_entrega)}</span>}
        {name && <span className="roadmap-owner" title={name} aria-label={`Responsable: ${name}`}>{initials(name)}</span>}
      </footer>
      <label className="roadmap-move"><span>Mover a</span>
        <select value={task.estado} onChange={event => void move(task.id, event.target.value as TaskState)} aria-label={`Mover «${task.titulo}»`}>
          {TASK_STATES.map(column => <option key={column.id} value={column.id}>{column.label}</option>)}
        </select>
      </label>
    </article>;
  }

  return <section className="roadmap canal-tasks" aria-label={`Tareas de ${channel.nombre}`}>
    <div className="canal-tasks-toolbar">
      <button type="button" className="admin-button primary" onClick={() => setDraft(emptyDraft())}><Plus size={16} aria-hidden="true" /> Nueva tarea</button>
      <label className="canal-toggle"><input type="checkbox" checked={mine} onChange={event => setMine(event.target.checked)} /> Solo mis tareas</label>
    </div>
    {notice && <div role={notice.error ? "alert" : "status"} className={`admin-notice ${notice.error ? "error" : ""}`}>{notice.text}</div>}

    <div className="roadmap-board canal-board">
      {columns.map(column => {
        const shown = column.id === "hecho" && !showAllDone ? column.items.slice(0, DONE_VISIBLE) : column.items;
        return <section key={column.id} className="roadmap-column" data-drop={dropTarget === column.id} aria-labelledby={`task-col-${column.id}`}
          onDragOver={event => { if (!dragId) return; event.preventDefault(); setDropTarget(column.id); }}
          onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null); }}
          onDrop={event => { event.preventDefault(); const id = event.dataTransfer.getData("text/plain") || dragId; setDropTarget(null); setDragId(null); if (id) void move(id, column.id); }}>
          <header><div><h2 id={`task-col-${column.id}`}>{column.label}</h2><small>{column.hint}</small></div><span className="roadmap-count">{column.items.length}</span></header>
          <div className="roadmap-cards">
            {shown.map(renderTask)}
            {!column.items.length && <p className="roadmap-empty">{column.id === "revision" ? "Arrastra aquí lo que esté listo para revisar." : "Sin tareas."}</p>}
            {column.id === "hecho" && column.items.length > DONE_VISIBLE && <button type="button" className="admin-button" onClick={() => setShowAllDone(value => !value)}>{showAllDone ? "Ver menos" : `Ver las ${column.items.length}`}</button>}
          </div>
          {column.id !== "hecho" && <button type="button" className="roadmap-add" onClick={() => setDraft(emptyDraft(column.id))}><Plus size={14} aria-hidden="true" /> Añadir</button>}
        </section>;
      })}
    </div>

    <dialog ref={dialog} className="roadmap-dialog" aria-labelledby="task-dialog-title" onClose={() => setDraft(null)}>
      {draft && <form onSubmit={save}>
        <header>
          <h2 id="task-dialog-title">{draft.id ? "Editar tarea" : `Nueva tarea · ${channel.nombre}`}</h2>
          <button type="button" className="roadmap-close" onClick={() => setDraft(null)} aria-label="Cerrar"><X size={18} /></button>
        </header>
        <div className="admin-fields">
          <label className="wide">Título<input required maxLength={160} value={draft.titulo} onChange={event => setDraft({ ...draft, titulo: event.target.value })} placeholder="Ej.: Copy del email de bienvenida" /></label>
          <label className="wide">Encargo<textarea rows={5} maxLength={4000} value={draft.descripcion} onChange={event => setDraft({ ...draft, descripcion: event.target.value })} placeholder="Qué hay que hacer, para dónde es, formato, tono y cualquier referencia útil." /></label>
          <label>Estado<select value={draft.estado} onChange={event => setDraft({ ...draft, estado: event.target.value as TaskState })}>{TASK_STATES.map(column => <option key={column.id} value={column.id}>{column.label}</option>)}</select></label>
          <label>Prioridad<select value={draft.prioridad} onChange={event => setDraft({ ...draft, prioridad: event.target.value as Priority })}>{(Object.keys(PRIORITIES) as Priority[]).map(value => <option key={value} value={value}>{PRIORITIES[value].label}</option>)}</select></label>
          <label>Responsable<select value={draft.responsable ?? ""} onChange={event => setDraft({ ...draft, responsable: event.target.value || null })}>
            <option value="">Sin asignar</option>
            {admins.map(admin => <option key={admin.user_id} value={admin.user_id}>{admin.display_name || admin.email}{admin.user_id === me ? " (yo)" : ""}</option>)}
          </select></label>
          <label>Fecha de entrega<input type="date" value={draft.fecha_entrega ?? ""} onChange={event => setDraft({ ...draft, fecha_entrega: event.target.value || null })} /></label>
          <label className="wide">Enlace a la pieza<input type="url" maxLength={500} value={draft.enlace} onChange={event => setDraft({ ...draft, enlace: event.target.value })} placeholder="https://… (Canva, Drive, Figma, borrador…)" /></label>
        </div>
        <footer>
          {draft.id && <button type="button" className="admin-button danger" onClick={() => void remove()} disabled={saving}><Trash2 size={15} aria-hidden="true" /> Eliminar</button>}
          <span />
          <button type="button" className="admin-button" onClick={() => setDraft(null)}>Cancelar</button>
          <button type="submit" className="admin-button primary" disabled={saving || !draft.titulo.trim()}>{saving ? "Guardando…" : "Guardar"}</button>
        </footer>
      </form>}
    </dialog>
  </section>;
}
