"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Hash, ListChecks, MessagesSquare, Pencil, Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import ChannelChat from "./ChannelChat";
import ChannelTasks from "./ChannelTasks";
import { lastSeen, markSeen, slugify, type Admin, type Channel, type Message, type Task } from "./shared";
import "./canales.css";

const MESSAGE_LIMIT = 300;
type ChannelDraft = { id?: string; nombre: string; descripcion: string };

export default function CanalesPage() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"chat" | "tareas">("chat");
  const [messages, setMessages] = useState<Message[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(true);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [channelDraft, setChannelDraft] = useState<ChannelDraft | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const selectedRef = useRef<string | null>(null);
  const meRef = useRef<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  selectedRef.current = selected;
  meRef.current = me;

  const current = channels.find(channel => channel.id === selected) ?? null;
  const channelTasks = useMemo(() => tasks.filter(task => task.canal_id === selected), [tasks, selected]);
  const openTasks = useCallback((id: string) => tasks.filter(task => task.canal_id === id && task.estado !== "hecho").length, [tasks]);

  const loadChannels = useCallback(async () => {
    const { data, error } = await supabase.from("admin_channels").select("id, slug, nombre, descripcion, orden").order("orden").order("created_at");
    if (error) { setStatus(["42P01", "PGRST205"].includes(error.code) ? "missing" : "error"); return null; }
    const list = (data ?? []) as Channel[];
    setChannels(list);
    return list;
  }, []);

  const loadTasks = useCallback(async () => {
    const { data } = await supabase.from("admin_channel_tasks").select("*").order("updated_at", { ascending: false });
    if (data) setTasks(data as Task[]);
  }, []);

  // Carga inicial: canales, equipo, tareas y no leídos de cada canal.
  useEffect(() => {
    let active = true;
    async function init() {
      const [{ data: auth }, list, { data: team }] = await Promise.all([
        supabase.auth.getUser(),
        loadChannels(),
        supabase.from("perfiles").select("user_id, display_name, email").eq("rol", "admin").order("display_name"),
      ]);
      if (!active || !list) return;
      const userId = auth.user?.id ?? null;
      setMe(userId);
      setAdmins((team ?? []) as Admin[]);
      void loadTasks();
      const { data: recent } = await supabase.from("admin_channel_messages").select("canal_id, autor, created_at").order("created_at", { ascending: false }).limit(500);
      const counts: Record<string, number> = {};
      for (const message of recent ?? []) {
        if (message.autor !== userId && message.created_at > lastSeen(message.canal_id)) counts[message.canal_id] = (counts[message.canal_id] ?? 0) + 1;
      }
      if (!active) return;
      setUnread(counts);
      const requested = new URLSearchParams(window.location.search).get("canal");
      setSelected((list.find(channel => channel.slug === requested) ?? list[0])?.id ?? null);
      setStatus("ready");
    }
    void init().catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, [loadChannels, loadTasks]);

  // Mensajes del canal abierto.
  useEffect(() => {
    if (!selected) return;
    let active = true;
    setMessagesLoading(true);
    void supabase.from("admin_channel_messages").select("*").eq("canal_id", selected)
      .order("created_at", { ascending: false }).limit(MESSAGE_LIMIT)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setNotice({ error: true, text: "No se pudieron cargar los mensajes." });
        setMessages(((data ?? []) as Message[]).reverse());
        setMessagesLoading(false);
        markSeen(selected);
        setUnread(counts => ({ ...counts, [selected]: 0 }));
      });
    return () => { active = false; };
  }, [selected]);

  // El canal abierto queda en la URL para poder compartirlo o recargar.
  const currentSlug = current?.slug;
  useEffect(() => {
    if (currentSlug) window.history.replaceState(null, "", `?canal=${currentSlug}`);
  }, [currentSlug]);

  // En vivo: mensajes de cualquier canal (para los no leídos), tareas y canales.
  useEffect(() => {
    const live = supabase.channel("admin-canales")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "admin_channel_messages" }, payload => {
        const message = payload.new as Message;
        if (message.canal_id === selectedRef.current) {
          setMessages(list => list.some(item => item.id === message.id) ? list : [...list, message]);
          markSeen(message.canal_id, message.created_at);
        } else if (message.autor !== meRef.current) {
          setUnread(counts => ({ ...counts, [message.canal_id]: (counts[message.canal_id] ?? 0) + 1 }));
        }
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "admin_channel_messages" }, payload => {
        const id = (payload.old as { id?: string }).id;
        if (id) setMessages(list => list.filter(item => item.id !== id));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "admin_channel_tasks" }, () => { void loadTasks(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "admin_channels" }, () => { void loadChannels(); })
      .subscribe();
    return () => { void supabase.removeChannel(live); };
  }, [loadChannels, loadTasks]);

  useEffect(() => {
    const node = dialog.current;
    if (channelDraft && node && !node.open) node.showModal();
    if (!channelDraft && node?.open) node.close();
  }, [channelDraft]);

  async function saveChannel(event: FormEvent) {
    event.preventDefault();
    if (!channelDraft?.nombre.trim()) return;
    setSaving(true);
    const nombre = channelDraft.nombre.trim();
    const descripcion = channelDraft.descripcion.trim();
    let error;
    let createdId: string | null = null;
    if (channelDraft.id) {
      ({ error } = await supabase.from("admin_channels").update({ nombre, descripcion }).eq("id", channelDraft.id));
    } else {
      const base = slugify(nombre) || "canal";
      const taken = new Set(channels.map(channel => channel.slug));
      let slug = base;
      for (let index = 2; taken.has(slug); index++) slug = `${base}-${index}`;
      const orden = Math.max(0, ...channels.map(channel => channel.orden)) + 1;
      const result = await supabase.from("admin_channels").insert({ slug, nombre, descripcion, orden }).select("id").single();
      error = result.error;
      createdId = result.data?.id ?? null;
    }
    setSaving(false);
    if (error) { setNotice({ error: true, text: "No se pudo guardar el canal. Inténtalo de nuevo." }); return; }
    setChannelDraft(null);
    setNotice({ text: channelDraft.id ? "Canal actualizado." : `Canal «${nombre}» creado.` });
    await loadChannels();
    if (createdId) { setSelected(createdId); setTab("chat"); }
  }

  async function deleteChannel() {
    if (!channelDraft?.id) return;
    if (!window.confirm(`¿Eliminar el canal «${channelDraft.nombre}»? Se borrarán también todos sus mensajes y tareas. No se puede deshacer.`)) return;
    setSaving(true);
    const { error } = await supabase.from("admin_channels").delete().eq("id", channelDraft.id);
    setSaving(false);
    if (error) { setNotice({ error: true, text: "No se pudo eliminar el canal." }); return; }
    setChannelDraft(null);
    setNotice({ text: "Canal eliminado." });
    const list = await loadChannels();
    setSelected(list?.[0]?.id ?? null);
  }

  return <main className="admin-page canales">
    <header className="admin-heading">
      <div><p className="admin-eyebrow">Equipo</p><h1>Canales.</h1><p className="admin-subtitle">Un espacio por equipo para hablar, encargar y revisar el trabajo.</p></div>
      <button className="admin-button primary" onClick={() => setChannelDraft({ nombre: "", descripcion: "" })}><Plus size={16} aria-hidden="true" /> Nuevo canal</button>
    </header>

    {notice && <div role={notice.error ? "alert" : "status"} className={`admin-notice ${notice.error ? "error" : ""}`}>{notice.text}</div>}

    {status === "loading" ? <div className="admin-empty" role="status">Cargando los canales…</div>
      : status === "missing" ? <div className="admin-notice error" role="alert">Faltan las tablas de los canales: aplica la migración <code>202612050002_admin_channels.sql</code> en Supabase.</div>
      : status === "error" ? <div className="admin-notice error" role="alert">No pudimos cargar los canales. Recarga la página para intentarlo de nuevo.</div>
      : !channels.length ? <div className="admin-empty">Todavía no hay canales. Crea el primero con «Nuevo canal».</div>
      : <div className="canales-layout">
        <nav className="canales-list" aria-label="Canales">
          {channels.map(channel => {
            const pending = unread[channel.id] ?? 0;
            const open = openTasks(channel.id);
            return <button key={channel.id} type="button" className="canales-item" aria-current={channel.id === selected ? "true" : undefined} onClick={() => setSelected(channel.id)}>
              <Hash size={16} aria-hidden="true" />
              <span><strong>{channel.nombre}</strong><small>{open ? `${open} ${open === 1 ? "tarea abierta" : "tareas abiertas"}` : "Sin tareas abiertas"}</small></span>
              {pending > 0 && channel.id !== selected && <span className="canales-unread" aria-label={`${pending} mensajes sin leer`}>{pending > 99 ? "99+" : pending}</span>}
            </button>;
          })}
        </nav>

        {current && <section className="canales-main" aria-labelledby="canal-title">
          <header className="canales-header">
            <div><h2 id="canal-title"><Hash size={20} aria-hidden="true" />{current.nombre}</h2>{current.descripcion && <p>{current.descripcion}</p>}</div>
            <button type="button" className="admin-button" onClick={() => setChannelDraft({ id: current.id, nombre: current.nombre, descripcion: current.descripcion })}><Pencil size={14} aria-hidden="true" /> Editar canal</button>
          </header>
          <div className="canales-tabs" role="tablist" aria-label={`Secciones de ${current.nombre}`}>
            <button type="button" role="tab" id="tab-chat" aria-selected={tab === "chat"} aria-controls="panel-canal" onClick={() => setTab("chat")}><MessagesSquare size={16} aria-hidden="true" /> Conversación</button>
            <button type="button" role="tab" id="tab-tareas" aria-selected={tab === "tareas"} aria-controls="panel-canal" onClick={() => setTab("tareas")}><ListChecks size={16} aria-hidden="true" /> Tareas <span className="roadmap-count">{openTasks(current.id)}</span></button>
          </div>
          <div id="panel-canal" role="tabpanel" aria-labelledby={tab === "chat" ? "tab-chat" : "tab-tareas"}>
            {tab === "chat"
              ? <ChannelChat key={current.id} channel={current} messages={messages} loading={messagesLoading} admins={admins} me={me}
                  onSent={message => { setMessages(list => list.some(item => item.id === message.id) ? list : [...list, message]); markSeen(current.id, message.created_at); }}
                  onDeleted={id => setMessages(list => list.filter(item => item.id !== id))} />
              : <ChannelTasks key={current.id} channel={current} tasks={channelTasks} admins={admins} me={me} setTasks={setTasks} reload={() => void loadTasks()} />}
          </div>
        </section>}
      </div>}

    <dialog ref={dialog} className="roadmap-dialog" aria-labelledby="channel-dialog-title" onClose={() => setChannelDraft(null)}>
      {channelDraft && <form onSubmit={saveChannel}>
        <header>
          <h2 id="channel-dialog-title">{channelDraft.id ? "Editar canal" : "Nuevo canal"}</h2>
          <button type="button" className="roadmap-close" onClick={() => setChannelDraft(null)} aria-label="Cerrar"><X size={18} /></button>
        </header>
        <div className="admin-fields">
          <label className="wide">Nombre<input required maxLength={60} value={channelDraft.nombre} onChange={event => setChannelDraft({ ...channelDraft, nombre: event.target.value })} placeholder="Ej.: Newsletter, Lanzamientos, Web…" /></label>
          <label className="wide">Para qué sirve<textarea rows={3} maxLength={280} value={channelDraft.descripcion} onChange={event => setChannelDraft({ ...channelDraft, descripcion: event.target.value })} placeholder="Una línea para que el equipo sepa qué va aquí." /></label>
        </div>
        <footer>
          {channelDraft.id && <button type="button" className="admin-button danger" onClick={() => void deleteChannel()} disabled={saving}><Trash2 size={15} aria-hidden="true" /> Eliminar canal</button>}
          <span />
          <button type="button" className="admin-button" onClick={() => setChannelDraft(null)}>Cancelar</button>
          <button type="submit" className="admin-button primary" disabled={saving || !channelDraft.nombre.trim()}>{saving ? "Guardando…" : "Guardar"}</button>
        </footer>
      </form>}
    </dialog>
  </main>;
}
