// Tabla y permisos: supabase/migrations/202612060001_articulos.sql
export const ARTICLES_TABLE = "articulos";

export type ArticleStatus = "borrador" | "revision" | "publicado";

export type PublicArticle = {
  slug: string;
  titulo: string;
  descripcion: string;
  categoria: string;
  cuerpo: string;
  portada_url: string | null;
  portada_alt: string;
  autora: string;
  autora_url: string | null;
  publicado_at: string;
  actualizado_at: string;
};

export type Article = PublicArticle & {
  id: string;
  busqueda: string;
  estado: ArticleStatus;
  notas: string;
  publicado_at: string | null;
  revisado_por: string | null;
  revisado_at: string | null;
  created_at: string;
  updated_at: string;
};

// Columnas que el rol anónimo puede leer (deben coincidir con el GRANT de la migración).
export const PUBLIC_ARTICLE_COLUMNS = "slug, titulo, descripcion, categoria, cuerpo, portada_url, portada_alt, autora, autora_url, publicado_at, actualizado_at";

export const DEFAULT_AUTHOR = "Samarí Luz";

export const STATUS_LABELS: Record<ArticleStatus, string> = {
  borrador: "Borrador",
  revision: "En revisión",
  publicado: "Publicado",
};

export function slugify(text: string) {
  return text
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90)
    .replace(/-+$/, "");
}

export function readingMinutes(markdown: string) {
  const words = markdown.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function formatArticleDate(value: string) {
  return new Date(value).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
}

export const isMissingTable = (code?: string) => code === "42P01" || code === "PGRST205";
