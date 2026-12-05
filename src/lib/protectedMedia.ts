"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { protectedMediaPath, SIGNED_URL_SECONDS } from "@/lib/protectedMediaPath";

// Guardamos la URL pública como referencia; para reproducir el archivo hace falta
// un enlace firmado, y Storage solo lo firma si la usuaria tiene acceso.
export { protectedMediaPath };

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
