import { journeyAt, SYMBOLIC_DAYS, type Realm } from "./experience";

export const DIAS_CICLO = SYMBOLIC_DAYS;

export type FaseCiclo = Realm;

export const faseDelDia = (dia: number): FaseCiclo =>
  dia <= 7 ? "Agua" : dia <= 14 ? "Tierra" : dia <= 21 ? "Fuego" : "Aire";

/**
 * Día, vuelta y fase del recorrido simbólico en una fecha (AAAA-MM-DD), contando
 * días de calendario desde `inicio`. Devuelve null si falta o no es válida alguna
 * fecha, o si la fecha es anterior al inicio: el recorrido no define días previos
 * y nunca se sustituye por un día 1 ficticio.
 */
export function cicloEnFecha(inicio: string | null | undefined, fecha: string | null | undefined) {
  if (!inicio || !fecha) return null;
  const journey = journeyAt(inicio.slice(0, 10), fecha.slice(0, 10));
  return journey ? { dia: journey.day, vuelta: journey.round, fase: journey.realm } : null;
}
