import { phase } from "lune";

export const REALMS = ["Agua", "Tierra", "Fuego", "Aire"] as const;
export type Realm = typeof REALMS[number];
export type CycleMode = "lunar" | "menstrual" | "ambos";
export const LIFE_PATHS = [
  { id: "nina", name: "Niña", description: "Gestación, nacimiento y primera infancia" },
  { id: "eleccion", name: "Elección", description: "Pubertad y preparación de la primera menstruación" },
  { id: "joven", name: "Joven Mujer", description: "Identidad, vocación y sexualidad" },
  { id: "madre", name: "Madre", description: "Maternidad, creación y entrega" },
  { id: "recolectora", name: "Recolectora y Ritualista", description: "Sustento, cosecha y realización espiritual" },
  { id: "abuela", name: "Abuela o Maestra", description: "Madurez y transmisión" },
  { id: "sabia", name: "Sabia", description: "Remanso y legado" },
] as const;
export type LifePath = typeof LIFE_PATHS[number]["id"];
export interface ExperiencePreferences {
  modalidad: CycleMode;
  inicio_menstrual: string | null;
  duracion_ciclo: number | null;
  ciclo_irregular: boolean;
  fase_declarada: Realm | null;
  fase_declarada_fecha: string | null;
  recorrido_inicio: string | null;
  camino: LifePath | null;
  intencion: string;
  zona_horaria: string;
  consentimiento_corporal: boolean;
}
export function localDate(now = new Date(), timeZone?: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type)?.value).join("-");
}
export function dateOrdinal(value: string | null | undefined): number | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date.getTime() / 86400000 : null;
}
export function journeyAt(start: string | null, today: string) {
  const a = dateOrdinal(start), b = dateOrdinal(today);
  if (a === null || b === null || b < a) return null;
  const elapsed = b - a;
  const day = elapsed % 28 + 1;
  return { day, round: Math.floor(elapsed / 28) + 1, week: Math.ceil(day / 7), realm: REALMS[Math.floor((day - 1) / 7)] };
}
// Four symbolic quarters starting at the astronomical new moon, first quarter,
// full moon and last quarter. Each spans two eighths of the lunation; the image
// renderer separately chooses the nearest of eight illumination illustrations.
export function lunarRealm(fraction: number): Realm {
  const normalized = ((fraction % 1) + 1) % 1;
  return REALMS[Math.floor(normalized * 4)];
}
export function lunarPresenceDay(fraction: number) {
  return Math.floor((((fraction % 1) + 1) % 1) * 28) + 1;
}
export function defaultPreferences(legacyStart: string | null = null): ExperiencePreferences {
  return { modalidad: legacyStart ? "ambos" : "lunar", inicio_menstrual: legacyStart,
    duracion_ciclo: null, ciclo_irregular: false, fase_declarada: null, fase_declarada_fecha: null,
    recorrido_inicio: legacyStart, camino: null, intencion: "", zona_horaria: "Europe/Madrid", consentimiento_corporal: false };
}
/** El recorrido acompaña al ciclo indicado, también en perfiles guardados antes de esta regla. */
export function getJourneyStart(preferences: ExperiencePreferences): string | null {
  return preferences.modalidad !== "lunar" && preferences.inicio_menstrual
    ? preferences.inicio_menstrual
    : preferences.recorrido_inicio;
}
/** Duración del recorrido simbólico de 28 Lunas (no es la duración de un ciclo corporal). */
export const SYMBOLIC_DAYS = 28;
/** Días de calendario entre dos fechas AAAA-MM-DD (b - a), o null si alguna no es válida. */
export function daysBetween(a: string | null | undefined, b: string | null | undefined): number | null {
  const start = dateOrdinal(a), end = dateOrdinal(b);
  return start === null || end === null ? null : end - start;
}
/** Suma días de calendario a una fecha AAAA-MM-DD sin pasar por la hora local. */
export function addDays(value: string, days: number): string | null {
  const ordinal = dateOrdinal(value);
  return ordinal === null ? null : new Date((ordinal + days) * 86400000).toISOString().slice(0, 10);
}
/** Mediodía local de una fecha AAAA-MM-DD: estable frente a cambios de horario al formatearla o pedir su fase lunar. */
export function dateAtNoon(value: string): Date | null {
  return dateOrdinal(value) === null ? null : new Date(`${value}T12:00:00`);
}
/** La zona horaria del dispositivo, o la de respaldo si el navegador no la expone. */
export function deviceTimeZone(fallback = "Europe/Madrid") {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || fallback; } catch { return fallback; }
}
export function bodyAt(preferences: ExperiencePreferences, today: string) {
  if (preferences.modalidad === "lunar") return { day: null, realm: null, source: "desactivado" as const, beyondSymbolic: false };
  const elapsed = daysBetween(preferences.inicio_menstrual, today);
  // Conteo corporal: días desde el inicio indicado. No se reinicia a los 28 días,
  // porque solo la persona puede confirmar que ha empezado una nueva menstruación.
  const day = elapsed !== null && elapsed >= 0 ? elapsed + 1 : null;
  const beyondSymbolic = day !== null && day > SYMBOLIC_DAYS;
  if (preferences.fase_declarada && preferences.fase_declarada_fecha === today)
    return { day, realm: preferences.fase_declarada, source: "declarado" as const, beyondSymbolic };
  // Nunca se deduce una fase fisiológica (ovulación, lútea…) a partir de una fecha.
  return { day, realm: null, source: "desconocido" as const, beyondSymbolic };
}
export function experienceAt(preferences: ExperiencePreferences, now = new Date()) {
  const today = localDate(now, preferences.zona_horaria);
  const lunar = phase(now);
  const moonRealm = lunarRealm(lunar.phase);
  const body = bodyAt(preferences, today);
  const journeyStart = getJourneyStart(preferences);
  const journey = journeyAt(journeyStart, today);
  const lunarDay = lunarPresenceDay(lunar.phase);
  return { today, lunar, moonRealm, lunarDay, body, journey, journeyStart,
    /** Día que guía la presencia del día: lunar en modo lunar; el del recorrido en los demás. Null si faltan datos. */
    activeDay: preferences.modalidad === "lunar" ? lunarDay : journey?.day ?? null,
    activeSource: preferences.modalidad === "lunar" ? "lunar" as const : journey ? "recorrido" as const : null,
    recommendedRealm: body.realm ?? moonRealm };
}
export type CycleStartPreview =
  | { status: "empty" | "invalid" | "future"; message: string }
  | { status: "ok"; message: string; bodyDay: number; journeyDay: number; round: number };
/**
 * Vista previa de una fecha de inicio antes de guardarla. Usa las mismas reglas que
 * el dashboard (experienceAt), así lo que se ve al configurar es lo que se verá después.
 */
export function previewCycleStart(preferences: ExperiencePreferences, value: string | null, now = new Date()): CycleStartPreview {
  if (!value) return { status: "empty", message: "Sin fecha de inicio, no mostraremos un día corporal ni inventaremos un día 1." };
  if (dateOrdinal(value) === null) return { status: "invalid", message: "Esa fecha no es válida. Usa el formato día, mes y año." };
  const modalidad = preferences.modalidad === "lunar" ? "ambos" : preferences.modalidad;
  const current = experienceAt({ ...preferences, modalidad, inicio_menstrual: value }, now);
  const bodyDay = current.body.day, journey = current.journey;
  if (bodyDay === null || !journey) return { status: "future", message: "Elige hoy o un día anterior: aún no podemos contar desde una fecha futura." };
  const message = bodyDay > SYMBOLIC_DAYS
    ? `Hoy sería el día ${bodyDay} desde ese inicio. El recorrido simbólico va por el día ${journey.day} (vuelta ${journey.round}); eso no indica que haya empezado una nueva menstruación.`
    : `Hoy sería el día ${bodyDay} desde ese inicio, y el día ${journey.day} de tu recorrido de 28 Lunas.`;
  return { status: "ok", message, bodyDay, journeyDay: journey.day, round: journey.round };
}
/** Vista previa del inicio del recorrido simbólico (modo lunar o sin fecha corporal). */
export function previewJourneyStart(value: string | null, timeZone: string, now = new Date()): { status: "empty" | "invalid" | "future" | "ok"; message: string } {
  if (!value) return { status: "empty", message: "Si lo dejas vacío, tu recorrido empezará hoy, en el día 1." };
  if (dateOrdinal(value) === null) return { status: "invalid", message: "Esa fecha no es válida. Usa el formato día, mes y año." };
  const journey = journeyAt(value, localDate(now, timeZone));
  if (!journey) return { status: "future", message: "Elige hoy o un día anterior." };
  return { status: "ok", message: `Hoy sería el día ${journey.day} de tu recorrido de 28 Lunas (vuelta ${journey.round}).` };
}
export function realmHref(realm: Realm, format?: "audio" | "pdf") {
  return `/recursos?reino=${encodeURIComponent(realm)}${format ? `&formato=${format}` : ""}`;
}
export function normalizeText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
export function resourceMatchesRealm(resource: { titulo: string; elemento?: string; reinos?: string[] }, realm: string) {
  const target = normalizeText(realm);
  const tags = resource.reinos?.length ? resource.reinos : resource.elemento ? [resource.elemento] : [];
  if (tags.length) return tags.some(tag => normalizeText(tag === "Cielo" ? "Aire" : tag) === target);
  return new RegExp(`\\b${target}\\b`).test(normalizeText(resource.titulo));
}
