import type { SupabaseClient } from "@supabase/supabase-js";
import { cicloEnFecha, faseDelDia, type FaseCiclo } from "./cicloUtils";
import { experienceAt, type CycleMode, type ExperiencePreferences } from "./experience";

/**
 * Contexto del ciclo tal como se vio al guardar un registro. Se guarda junto al
 * registro para que cambiar después la configuración no reescriba su historia.
 * Los registros anteriores a esta columna no tienen contexto: no se inventa.
 */
export interface ContextoRegistro {
  version: 1;
  modalidad: CycleMode;
  /** Día del recorrido simbólico de 28 Lunas (null si no había inicio). */
  dia_recorrido: number | null;
  vuelta: number | null;
  /** Días desde el inicio de ciclo indicado; puede superar 28. */
  dia_corporal: number | null;
  /** Día de la presencia mostrada ese día (lunar en modo lunar). */
  dia_presencia: number | null;
  arquetipo: string | null;
  zona_horaria: string;
}

export function crearContexto(preferences: ExperiencePreferences, arquetipo: string | null, now = new Date()): ContextoRegistro {
  const current = experienceAt(preferences, now);
  return {
    version: 1,
    modalidad: preferences.modalidad,
    dia_recorrido: current.journey?.day ?? null,
    vuelta: current.journey?.round ?? null,
    dia_corporal: current.body.day,
    dia_presencia: current.activeDay,
    arquetipo: arquetipo?.trim() || null,
    zona_horaria: preferences.zona_horaria,
  };
}

const day = (value: unknown, max = 28) => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max ? value : null;

/** Lee el contexto guardado; cualquier valor inesperado se trata como ausente. */
export function leerContexto(value: unknown): ContextoRegistro | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (raw.version !== 1 || !["lunar", "menstrual", "ambos"].includes(raw.modalidad as string)) return null;
  return {
    version: 1,
    modalidad: raw.modalidad as CycleMode,
    dia_recorrido: day(raw.dia_recorrido),
    vuelta: day(raw.vuelta, 10000),
    dia_corporal: day(raw.dia_corporal, 10000),
    dia_presencia: day(raw.dia_presencia),
    arquetipo: typeof raw.arquetipo === "string" && raw.arquetipo.trim() ? raw.arquetipo.trim() : null,
    zona_horaria: typeof raw.zona_horaria === "string" ? raw.zona_horaria : "",
  };
}

export interface ContextoVisible {
  origen: "guardado" | "calculado";
  dia: number;
  fase: FaseCiclo;
  /** Etiqueta del día: «Día 4» o «Presencia lunar · día 9». */
  etiqueta: string;
  arquetipo: string | null;
  diaCorporal: number | null;
}

/**
 * Contexto que se muestra para un registro. Prioriza lo guardado; si no existe,
 * lo calcula con el inicio actual y lo marca como «calculado» para no presentarlo
 * como un dato histórico.
 */
export function contextoVisible(registro: { fecha: string; contexto_ciclo?: unknown }, inicioActual: string | null): ContextoVisible | null {
  const guardado = leerContexto(registro.contexto_ciclo);
  if (guardado) {
    const dia = guardado.dia_presencia ?? guardado.dia_recorrido;
    if (dia === null) return null;
    return {
      origen: "guardado",
      dia,
      fase: faseDelDia(dia),
      etiqueta: guardado.modalidad === "lunar" ? `Presencia lunar · día ${dia}` : `Día ${dia}`,
      arquetipo: guardado.arquetipo,
      diaCorporal: guardado.modalidad === "lunar" ? null : guardado.dia_corporal,
    };
  }
  const ciclo = cicloEnFecha(inicioActual, registro.fecha);
  return ciclo ? { origen: "calculado", dia: ciclo.dia, fase: ciclo.fase, etiqueta: `Día ${ciclo.dia}`, arquetipo: null, diaCorporal: null } : null;
}

/** Reino del recorrido simbólico de un registro, para agrupar sus métricas. */
export function faseDeRegistro(registro: { fecha: string; contexto_ciclo?: unknown }, inicioActual: string | null) {
  const guardado = leerContexto(registro.contexto_ciclo);
  if (guardado?.dia_recorrido) return { fase: faseDelDia(guardado.dia_recorrido), origen: "guardado" as const };
  if (guardado) return null; // Se guardó sin recorrido: no se reinterpreta.
  const ciclo = cicloEnFecha(inicioActual, registro.fecha);
  return ciclo ? { fase: ciclo.fase, origen: "calculado" as const } : null;
}

type RegistroNuevo = { fecha: string; emociones: string; energia: number; creatividad: number; espiritualidad: number; notas: string; user_id: string };

/** La columna aún no existe (migración pendiente): PostgREST o Postgres lo indican así. */
const isMissingColumn = (error: { code?: string; message?: string } | null) =>
  Boolean(error && (error.code === "PGRST204" || error.code === "42703") && /contexto_ciclo/.test(error.message ?? ""));

/**
 * Inserta un registro con su contexto. Si la base de datos aún no tiene la columna
 * `contexto_ciclo`, guarda el registro sin ella en lugar de fallar.
 */
export async function insertarRegistro(client: SupabaseClient, registro: RegistroNuevo, contexto: ContextoRegistro | null) {
  const insert = (row: Record<string, unknown>) => client.from("registros").insert([row]).select("id").single();
  const first = await insert(contexto ? { ...registro, contexto_ciclo: contexto } : registro);
  if (contexto && isMissingColumn(first.error)) return { ...(await insert(registro)), contextoGuardado: false };
  return { ...first, contextoGuardado: Boolean(contexto) && !first.error };
}
