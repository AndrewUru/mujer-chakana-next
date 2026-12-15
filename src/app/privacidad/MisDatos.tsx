"use client";

import { useState } from "react";
import { AccountLink } from "@/components/AccountLink";
import { supabase } from "@/lib/supabaseClient";
import policy from "../politica-cookies/politica.module.css";
import styles from "./privacidad.module.css";

/** Descarga en JSON todo lo que la usuaria ha guardado en su espacio (derecho de acceso y portabilidad). */
export default function MisDatos() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function exportData() {
    setBusy(true);
    setNotice("");
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Inicia sesión para descargar tus datos.");
      const records: unknown[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase.from("registros").select("*").eq("user_id", user.id).order("id").range(offset, offset + 999);
        if (error) throw error;
        records.push(...data);
        if (data.length < 1000) break;
      }
      const [profile, preferences] = await Promise.all([
        supabase.from("perfiles").select("display_name,avatar_url,fecha_inicio").eq("user_id", user.id).maybeSingle(),
        supabase.from("preferencias_ciclicas").select("*").eq("user_id", user.id).maybeSingle(),
      ]);
      if (profile.error || preferences.error) throw new Error("No pudimos preparar una exportación completa. Inténtalo de nuevo.");
      const blob = new Blob(
        [JSON.stringify({ fecha_exportacion: new Date().toISOString(), perfil: profile.data, experiencia: preferences.data, registros: records }, null, 2)],
        { type: "application/json" },
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "mis-datos-ginergetica.json";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Descarga preparada. Incluye tu perfil, experiencia y todos tus registros.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No pudimos exportar tus datos.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.panel}>
      <h3>Mis datos</h3>
      <p>
        Descarga en un archivo JSON tu perfil, tu experiencia cíclica y todos los
        registros de tu diario. Necesitas haber iniciado sesión.
      </p>
      <button type="button" className={policy.action} disabled={busy} onClick={() => void exportData()}>
        {busy ? "Preparando…" : "Descargar mis datos"}
      </button>
      {notice && <p role="status" className={styles.status}>{notice}</p>}
      <p>
        Para editar o borrar: elige «Solo ciclo lunar» para eliminar la configuración
        corporal, selecciona «Sin selección» para eliminar Mi Camino y borra cada
        entrada desde Mi Diario.
      </p>
      <div className={styles.links}>
        <AccountLink href="/setup">Editar mi experiencia ↗</AccountLink>
        <AccountLink href="/registros">Gestionar mis registros ↗</AccountLink>
      </div>
    </div>
  );
}
