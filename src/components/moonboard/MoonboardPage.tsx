"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Moonboard from "@/components/Moonboard";
import JourneyLink from "@/components/JourneyLink";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { loadExperience } from "@/lib/experience-store";
import { experienceAt } from "@/lib/experience";
import styles from "./moonboard-page.module.css";

export default function MoonboardPage() {
  const [journey, setJourney] = useState<{ start: string | null; today: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const router = useRouter();
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError("");
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        // Un fallo de red se muestra con reintento; solo sin sesión se vuelve al acceso.
        if (authError && isAuthRetryableFetchError(authError)) throw authError;
        if (!user) { router.replace("/auth/login"); return; }
        const { data, error: profileError } = await supabase.from("perfiles").select("fecha_inicio").eq("user_id", user.id).maybeSingle();
        if (profileError) throw profileError;
        const { preferences } = await loadExperience(supabase, user.id, data?.fecha_inicio ?? null);
        if (active) {
          const current = experienceAt(preferences);
          setJourney({ start: current.journeyStart, today: current.today });
        }
      } catch { if (active) setError("No pudimos abrir tu mapa. Vuelve a intentarlo."); }
      finally { if (active) setLoading(false); }
    }
    void load(); return () => { active = false; };
  }, [router, attempt]);
  return <main className={styles.page}><div className={styles.container}><nav className={styles.navigation} aria-label="Recorrido lunar"><JourneyLink href="/dashboard" label="Mi espacio">← Mi espacio</JourneyLink><JourneyLink href="/dashboard#journey-registro" label="Mi registro">Dejar una huella ↗</JourneyLink></nav><header className={styles.heading}><p>Ginergética · Observatorio personal</p><h1>Tu tiempo.<br /><em>Tu constelación.</em></h1><span>No tienes que llegar a ningún lugar.<br />Empieza por estar aquí.</span></header>{loading ? <p className={styles.status} role="status">Preparando tu cielo lunar…</p> : error ? <div className={styles.status} role="alert"><p>{error}</p><button onClick={() => setAttempt(value => value + 1)}>Reintentar</button></div> : <Moonboard startDate={journey?.start ?? null} today={journey?.today} immersive standalone />}<footer className={styles.footer}><p>Las cuatro etapas son un recorrido simbólico de 28 días. Las fases lunares se calculan por fecha.</p><JourneyLink href="/registros" label="Mi diario">Volver a lo que has vivido ↗</JourneyLink></footer></div></main>;
}
