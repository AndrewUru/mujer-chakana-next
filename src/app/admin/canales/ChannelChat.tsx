"use client";

// La página la monta con key={canal}: al cambiar de canal empieza limpia.
import { Fragment, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { SendHorizontal, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { adminName, initials, type Admin, type Channel, type Message } from "./shared";

const URL_PATTERN = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g;

/** Texto con los enlaces http(s) convertidos en enlaces; nunca se inyecta HTML. */
function linkify(text: string): ReactNode[] {
  return text.split(URL_PATTERN).map((part, index) =>
    index % 2 === 1 ? <a key={index} href={part} target="_blank" rel="noopener noreferrer">{part}</a> : <Fragment key={index}>{part}</Fragment>);
}

const dayLabel = (iso: string) => {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (date.toDateString() === today.toDateString()) return "Hoy";
  if (date.toDateString() === yesterday.toDateString()) return "Ayer";
  return date.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
};
const time = (iso: string) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

type Props = {
  channel: Channel;
  messages: Message[];
  loading: boolean;
  admins: Admin[];
  me: string | null;
  onSent: (message: Message) => void;
  onDeleted: (id: string) => void;
};

export default function ChannelChat({ channel, messages, loading, admins, me, onSent, onDeleted }: Props) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);

  // Baja al último mensaje salvo que la usuaria esté leyendo más arriba.
  useLayoutEffect(() => {
    const node = list.current;
    if (node && nearBottom.current) node.scrollTop = node.scrollHeight;
  }, [messages]);

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const contenido = text.trim();
    if (!contenido || sending) return;
    setSending(true);
    setError("");
    const { data, error: insertError } = await supabase.from("admin_channel_messages")
      .insert({ canal_id: channel.id, contenido }).select("*").single();
    setSending(false);
    if (insertError || !data) { setError("No se pudo enviar el mensaje. Revisa tu conexión."); return; }
    nearBottom.current = true;
    setText("");
    onSent(data as Message);
  }

  async function remove(message: Message) {
    if (!window.confirm("¿Borrar este mensaje?")) return;
    const { error: deleteError } = await supabase.from("admin_channel_messages").delete().eq("id", message.id);
    if (deleteError) { setError("No se pudo borrar el mensaje."); return; }
    onDeleted(message.id);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Intro envía; Mayús+Intro hace un salto de línea.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); }
  }

  return <section className="canal-chat" aria-label={`Conversación de ${channel.nombre}`}>
    <div className="canal-messages" ref={list} role="log" aria-live="polite"
      onScroll={event => { const node = event.currentTarget; nearBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80; }}>
      {loading ? <p className="canal-empty" role="status">Cargando la conversación…</p>
        : !messages.length ? <p className="canal-empty">Todavía no hay mensajes en {channel.nombre}. Escribe el primero: un encargo, una duda o un enlace para revisar.</p>
        : messages.map((message, index) => {
          const previous = messages[index - 1];
          const newDay = !previous || new Date(previous.created_at).toDateString() !== new Date(message.created_at).toDateString();
          const grouped = !newDay && previous.autor === message.autor && Date.parse(message.created_at) - Date.parse(previous.created_at) < 5 * 60_000;
          const name = adminName(admins, message.autor) ?? "Alguien del equipo";
          return <Fragment key={message.id}>
            {newDay && <p className="canal-day"><span>{dayLabel(message.created_at)}</span></p>}
            <article className="canal-message" data-grouped={grouped} data-mine={message.autor === me}>
              {grouped ? <span className="canal-avatar is-spacer" aria-hidden="true" /> : <span className="canal-avatar" aria-hidden="true">{initials(name)}</span>}
              <div>
                {!grouped && <header><strong>{name}</strong><time dateTime={message.created_at}>{time(message.created_at)}</time></header>}
                <p>{linkify(message.contenido)}</p>
              </div>
              {message.autor === me && <button type="button" className="canal-delete" onClick={() => void remove(message)} aria-label="Borrar mensaje"><Trash2 size={14} /></button>}
            </article>
          </Fragment>;
        })}
    </div>
    {error && <p className="admin-notice error" role="alert">{error}</p>}
    <form className="canal-composer" onSubmit={send}>
      <label htmlFor="canal-text" className="canal-sr">Mensaje para {channel.nombre}</label>
      <textarea id="canal-text" rows={2} maxLength={4000} value={text} onChange={event => setText(event.target.value)} onKeyDown={onKeyDown}
        placeholder={`Escribe en ${channel.nombre}… (Intro envía, Mayús+Intro salto de línea)`} />
      <button type="submit" className="admin-button primary" disabled={sending || !text.trim()} aria-label="Enviar mensaje"><SendHorizontal size={16} aria-hidden="true" /><span>Enviar</span></button>
    </form>
  </section>;
}
