import "server-only";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { ARTICLES_TABLE, isMissingTable, PUBLIC_ARTICLE_COLUMNS, type PublicArticle } from "./types";

// Las páginas de /aprende se regeneran cada 5 minutos: un artículo recién
// publicado puede tardar ese tiempo en aparecer.
export const ARTICLES_REVALIDATE = 300;

function client() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, next: { revalidate: ARTICLES_REVALIDATE, tags: ["articulos"] } }) },
  });
}

// Mientras la migración no esté aplicada no hay artículos; cualquier otro error
// se propaga para no servir una página vacía (ni un 404) por un fallo de red.
export const getPublishedArticles = cache(async (): Promise<PublicArticle[]> => {
  const { data, error } = await client().from(ARTICLES_TABLE).select(PUBLIC_ARTICLE_COLUMNS)
    .eq("estado", "publicado").order("publicado_at", { ascending: false }).limit(500)
    .abortSignal(AbortSignal.timeout(10000));
  if (error) { if (isMissingTable(error.code)) return []; throw new Error("Los artículos no están disponibles en este momento."); }
  return (data ?? []) as PublicArticle[];
});

export const getPublishedArticle = cache(async (slug: string): Promise<PublicArticle | null> => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;
  const { data, error } = await client().from(ARTICLES_TABLE).select(PUBLIC_ARTICLE_COLUMNS)
    .eq("estado", "publicado").eq("slug", slug).abortSignal(AbortSignal.timeout(10000)).maybeSingle();
  if (error) { if (isMissingTable(error.code)) return null; throw new Error("No pudimos consultar este artículo."); }
  return data as PublicArticle | null;
});
