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
export function bodyAt(preferences: ExperiencePreferences, today: string) {
  if (preferences.modalidad === "lunar") return { day: null, realm: null, source: "desactivado" as const };
  const start = dateOrdinal(preferences.inicio_menstrual), date = dateOrdinal(today);
  const length = preferences.duracion_ciclo;
  const day = start !== null && date !== null && date >= start ? date - start + 1 : null;
  if (preferences.fase_declarada && preferences.fase_declarada_fecha === today)
    return { day, realm: preferences.fase_declarada, source: "declarado" as const };
  // Never roll over an unconfirmed period or estimate ovulation from a date.
  if (preferences.ciclo_irregular || !length || !day || day > length)
    return { day, realm: null, source: "desconocido" as const };
  return { day, realm: null, source: "desconocido" as const };
}
export function experienceAt(preferences: ExperiencePreferences, now = new Date()) {
  const today = localDate(now, preferences.zona_horaria);
  const lunar = phase(now);
  const moonRealm = lunarRealm(lunar.phase);
  const body = bodyAt(preferences, today);
  const journey = journeyAt(getJourneyStart(preferences), today);
  const lunarDay = lunarPresenceDay(lunar.phase);
  return { today, lunar, moonRealm, lunarDay, body, journey, activeDay: preferences.modalidad === "lunar" ? lunarDay : journey?.day ?? null, recommendedRealm: body.realm ?? moonRealm };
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
