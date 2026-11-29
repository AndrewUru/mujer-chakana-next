"use client";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
const prefix = "ginergetica:resource-favorites:v1:";
function read(id: string): string[] {
  const value: unknown = JSON.parse(localStorage.getItem(prefix + id) ?? localStorage.getItem("chakana:resource-favorites:v1:" + id) ?? "[]");
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}
export function useResourceFavorites() {
  const [userId, setUserId] = useState<string | null>(null), [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false), [error, setError] = useState(""), [synced, setSynced] = useState(false);
  const busy = useRef(false);
  useEffect(() => {
    let active = true, revision = 0;
    let currentId: string | null = null;
    async function apply(id: string | null) {
      const request = ++revision; currentId = id;
      setUserId(id); setReady(false); setError(""); setIds([]); setSynced(false);
      if (!id) { setReady(true); return; }
      try {
        const { data, error: fetchError } = await supabase.from("recurso_favoritos").select("recurso_id").eq("user_id", id);
        if (!active || request !== revision) return;
        if (fetchError) { if (!["42P01", "PGRST205"].includes(fetchError.code)) throw fetchError; setIds(read(id)); return; }
        let remote = (data ?? []).map(item => String(item.recurso_id));
        const marker = `ginergetica:favorites-migrated:${id}`;
        let importLocal = false;
        try { importLocal = !localStorage.getItem(marker); } catch { /* Remote favorites still work without browser storage. */ }
        if (importLocal) {
          let legacy: string[] = [];
          try { legacy = read(id); } catch { /* Ignore an unreadable legacy cache. */ }
          const local = legacy.filter(item => /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(item));
          if (local.length) {
            const result = await supabase.from("recursos").select("id").in("id", local);
            if (result.error) throw result.error;
            const valid = (result.data ?? []).map(item => String(item.id));
            if (valid.length) { const result = await supabase.from("recurso_favoritos").upsert(valid.map(recurso_id => ({ user_id: id, recurso_id })), { onConflict: "user_id,recurso_id", ignoreDuplicates: true }); if (result.error) throw result.error; }
            remote = [...new Set([...remote, ...valid])];
          }
          try { localStorage.setItem(marker, "1"); } catch { /* Idempotent import may safely run again. */ }
        }
        if (active && request === revision) { setIds(remote); setSynced(true); }
      } catch { if (active && request === revision) setError("No pudimos sincronizar tus favoritos. Vuelve a abrir la biblioteca para reintentar."); }
      finally { if (active && request === revision) setReady(true); }
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => { if (session?.user.id !== currentId) void apply(session?.user.id ?? null); });
    void supabase.auth.getUser().then(({ data }) => { if (active && revision === 0) void apply(data.user?.id ?? null); });
    const refresh = () => { if (active) void apply(currentId); };
    window.addEventListener("focus", refresh); window.addEventListener("ginergetica-favorites-changed", refresh);
    return () => { active = false; revision++; subscription.unsubscribe(); window.removeEventListener("focus", refresh); window.removeEventListener("ginergetica-favorites-changed", refresh); };
  }, []);
  async function toggle(id: string) {
    if (!userId || !ready || error || busy.current) return;
    busy.current = true;
    try {
      const next = ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
      if (synced) {
        const result = ids.includes(id) ? await supabase.from("recurso_favoritos").delete().eq("user_id", userId).eq("recurso_id", id) : await supabase.from("recurso_favoritos").upsert({ user_id: userId, recurso_id: id }, { onConflict: "user_id,recurso_id", ignoreDuplicates: true });
        if (result.error) throw result.error;
      } else localStorage.setItem(prefix + userId, JSON.stringify(next));
      setIds(next); setError(""); window.dispatchEvent(new Event("ginergetica-favorites-changed"));
    } catch { setError("No se pudo guardar el favorito. Comprueba tu conexión."); }
    finally { busy.current = false; }
  }
  return { ids, ready, userId, error, toggle, synced };
}
