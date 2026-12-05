// Buckets privados (supabase/migrations/202612040002_paid_media_private.sql).
// Sin "use client": lo usan tanto el navegador como las rutas del servidor.
export const PROTECTED_BUCKETS = ["arquetipo-recursos", "recursos-archivos"];
export const SIGNED_URL_SECONDS = 60 * 60;

/** Extrae bucket y ruta de una URL de Storage de un bucket protegido; null si no lo es. */
export function protectedMediaPath(url: string | null | undefined): { bucket: string; path: string } | null {
  if (!url) return null;
  const match = url.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/?#]+)\/([^?#]+)/);
  if (!match || !PROTECTED_BUCKETS.includes(match[1])) return null;
  return { bucket: match[1], path: decodeURIComponent(match[2]) };
}
