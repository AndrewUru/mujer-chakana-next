"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

// Buckets privados (supabase/migrations/202612040002_paid_media_private.sql).
// Guardamos la URL pública como referencia; para reproducir el archivo hace falta
// un enlace firmado, y Storage solo lo firma si la usuaria tiene acceso.
const PROTECTED_BUCKETS = ["arquetipo-recursos", "recursos-archivos"];
const SIGNED_URL_SECONDS = 60 * 60;

/** Extrae bucket y ruta de una URL de Storage de un bucket protegido; null si no lo es. */
export function protectedMediaPath(url: string | null | undefined): { bucket: string; path: string } | null {
  if (!url) return null;
  const match = url.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/?#]+)\/([^?#]+)/);
  if (!match || !PROTECTED_BUCKETS.includes(match[1])) return null;
  return { bucket: match[1], path: decodeURIComponent(match[2]) };
}

/**
 * URL lista para reproducir: firmada si el archivo está en un bucket protegido.
 * Si Storage no la firma (sin acceso, o migración aún sin aplicar) se devuelve la
 * original: mientras el bucket sea público funciona y, una vez privado, no abre nada.
 */
export async function playableMediaUrl(url: string): Promise<string> {
  const target = protectedMediaPath(url);
  if (!target) return url;
  const { data, error } = await supabase.storage.from(target.bucket).createSignedUrl(target.path, SIGNED_URL_SECONDS);
  return error || !data?.signedUrl ? url : data.signedUrl;
}

/** Traduce la URL guardada a una reproducible. Devuelve null mientras se firma. */
export function usePlayableMedia(url: string | null | undefined): string | null {
  const [signed, setSigned] = useState<{ for: string; src: string } | null>(null);

  useEffect(() => {
    if (!url) return;
    let active = true;
    playableMediaUrl(url)
      .catch(() => url)
      .then(src => { if (active) setSigned({ for: url, src }); });
    return () => { active = false; };
  }, [url]);

  return url && signed?.for === url ? signed.src : null;
}
