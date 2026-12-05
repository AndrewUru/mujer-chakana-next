// Tablas y permisos: supabase/migrations/202612050002_admin_channels.sql
export type Channel = { id: string; slug: string; nombre: string; descripcion: string; orden: number };
export type Message = { id: string; canal_id: string; autor: string; contenido: string; created_at: string };
export type TaskState = "pendiente" | "en_curso" | "revision" | "hecho";
export type Priority = "baja" | "media" | "alta" | "critica";
export type Task = {
  id: string; canal_id: string; titulo: string; descripcion: string; estado: TaskState; prioridad: Priority;
  responsable: string | null; fecha_entrega: string | null; enlace: string; created_at: string; updated_at: string; completed_at: string | null;
};
export type Admin = { user_id: string; display_name: string | null; email: string | null };

export const TASK_STATES: { id: TaskState; label: string; hint: string }[] = [
  { id: "pendiente", label: "Pendiente", hint: "Encargado, sin empezar" },
  { id: "en_curso", label: "En curso", hint: "Alguien está en ello" },
  { id: "revision", label: "En revisión", hint: "Listo para revisar" },
  { id: "hecho", label: "Hecho", hint: "Aprobado o publicado" },
];
export const PRIORITIES: Record<Priority, { label: string; rank: number }> = {
  critica: { label: "Urgente", rank: 3 }, alta: { label: "Alta", rank: 2 }, media: { label: "Media", rank: 1 }, baja: { label: "Baja", rank: 0 },
};

export const adminName = (admins: Admin[], id: string | null) => {
  const admin = admins.find(item => item.user_id === id);
  return admin ? admin.display_name || admin.email || "Administradora" : null;
};
export const initials = (name: string) => name.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(part => part[0]!.toUpperCase()).join("");
export const todayIso = () => new Date().toISOString().slice(0, 10);
export const shortDate = (value: string) =>
  new Date(value.length === 10 ? `${value}T12:00:00` : value).toLocaleDateString("es-ES", { day: "numeric", month: "short" });

/** Solo enlaces http(s): nada de javascript: ni otros esquemas. */
export function safeLink(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch { return null; }
}

export function slugify(name: string) {
  return name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

// «Visto por última vez» de cada canal, por navegador: basta para marcar no leídos.
const seenKey = (channelId: string) => `admin-canales:visto:${channelId}`;
export const lastSeen = (channelId: string) => (typeof window === "undefined" ? "" : window.localStorage.getItem(seenKey(channelId)) ?? "");
export const markSeen = (channelId: string, at = new Date().toISOString()) => window.localStorage.setItem(seenKey(channelId), at);
