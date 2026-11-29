"use client";
import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import styles from "@/components/MaikuHub.module.css";
export default function PersonalDataPage() {
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState("");
  async function exportData() {
    setBusy(true); setNotice("");
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Inicia sesión para descargar tus datos.");
      const records: unknown[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase.from("registros").select("*").eq("user_id", user.id).order("id").range(offset, offset + 999);
        if (error) throw error; records.push(...data); if (data.length < 1000) break;
      }
      const [profile, preferences] = await Promise.all([supabase.from("perfiles").select("display_name,avatar_url,fecha_inicio").eq("user_id", user.id).maybeSingle(), supabase.from("preferencias_ciclicas").select("*").eq("user_id", user.id).maybeSingle()]);
      if (profile.error || preferences.error) throw new Error("No pudimos preparar una exportación completa. Inténtalo de nuevo.");
      const blob = new Blob([JSON.stringify({ fecha_exportacion: new Date().toISOString(), perfil: profile.data, experiencia: preferences.data, registros: records }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob), anchor = document.createElement("a"); anchor.href = url; anchor.download = "mis-datos-ginergetica.json"; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); setNotice("Descarga preparada. Incluye tu perfil, experiencia y todos tus registros.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "No pudimos exportar tus datos."); } finally { setBusy(false); }
  }
  return <main className={styles.page}><nav className={styles.nav}><Link href="/setup">← Mi espacio</Link></nav><p className={styles.kicker}>Tu privacidad</p><h1>Mis datos</h1><p className={styles.lead}>Tu ciclo, tu camino vital y tus emociones pertenecen a tu espacio personal. No se utilizan para segmentar campañas comerciales.</p><h2>Descargar mi información</h2><button className="app-focus-ring border rounded-full px-6 py-3" disabled={busy} onClick={() => void exportData()}>{busy ? "Preparando…" : "Descargar mis datos"}</button>{notice && <p role="status">{notice}</p>}<h2>Editar o borrar</h2><p className={styles.lead}>Elige «Solo ciclo lunar» para borrar la configuración corporal actual. Selecciona «Sin selección» para eliminar Mi Camino. Puedes eliminar cada entrada desde Mi Diario.</p><div className={styles.actions}><Link href="/setup">Editar mi experiencia ↗</Link><Link href="/registros">Gestionar mis registros ↗</Link></div></main>;
}
