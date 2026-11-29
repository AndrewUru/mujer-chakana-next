export interface CatalogueEntry {
  id: string; clase: "programa" | "encuentro" | "guia"; titulo: string; descripcion: string;
  espacio: "maiku" | "red-rubi" | "belleza"; estado: string; publicado: boolean;
  reinos: string[]; caminos: string[]; recurso_ids: string[];
  accion_url: string | null; accion_texto: string; fecha: string | null;
  precio: number | null; moneda: string; modalidad: string; pais: string; idioma: string;
  certificaciones: string; certificacion_hasta: string | null;
}
export function safeExternalUrl(value: string | null): string | null {
  try { const url = new URL(value || ""); return url.protocol === "https:" && !url.username && !url.password ? url.href : null; } catch { return null; }
}
export const CATALOGUE_STATES: Record<string, string> = { borrador: "Borrador", informacion: "Información", abierto: "Abierto", lista_espera: "Lista de espera", en_curso: "En curso", cerrado: "Cerrado" };
