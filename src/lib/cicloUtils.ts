import { localDate, journeyAt } from "./experience";

export const calcularDiaCiclo = (startDate: string): number => journeyAt(startDate, localDate())?.day ?? 1;

export const DIAS_CICLO = 28;
const DIA_MS = 86_400_000;

export type FaseCiclo = "Agua" | "Tierra" | "Fuego" | "Aire";

export const faseDelDia = (dia: number): FaseCiclo =>
  dia <= 7 ? "Agua" : dia <= 14 ? "Tierra" : dia <= 21 ? "Fuego" : "Aire";

/**
 * Día, vuelta y fase del ciclo en una fecha (AAAA-MM-DD), según la fecha de
 * inicio actual del perfil. Devuelve null si la fecha es anterior al inicio:
 * el modelo de 28 días no define días previos.
 */
export function cicloEnFecha(inicio: string, fecha: string) {
  const dias = Math.floor((Date.parse(fecha.slice(0, 10)) - Date.parse(inicio.slice(0, 10))) / DIA_MS);
  if (!Number.isFinite(dias) || dias < 0) return null;
  const dia = (dias % DIAS_CICLO) + 1;
  return { dia, vuelta: Math.floor(dias / DIAS_CICLO) + 1, fase: faseDelDia(dia) };
}
