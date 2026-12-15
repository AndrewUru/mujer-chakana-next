"use client";
import { useEffect, useState } from "react";
import { useVerifiedUser } from "@/components/SessionGate";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, PenLine } from "lucide-react";
import Moonboard from "@/components/Moonboard";
import JourneyLink from "@/components/JourneyLink";
import { supabase } from "@/lib/supabaseClient";
import { loadExperience } from "@/lib/experience-store";
import { experienceAt } from "@/lib/experience";
import styles from "./moonboard-page.module.css";

export default function MoonboardPage() {
  const [journey, setJourney] = useState<{ start: string | null; today: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const user = useVerifiedUser();
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError("");
      try {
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
  }, [user, attempt]);
  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <nav className={styles.navigation} aria-label="Recorrido lunar">
          <JourneyLink href="/dashboard" label="Mi Centro">
            <ArrowLeft size={17} aria-hidden="true" /> Mi Centro
          </JourneyLink>
          <h1>
            <Image src="/simbolos/moonboard-sm.webp" width={36} height={36} alt="" />
            Moonboard
          </h1>
          <JourneyLink href="/dashboard#journey-registro" label="Mi registro">
            <PenLine size={16} aria-hidden="true" /> Dejar huella
          </JourneyLink>
        </nav>
        {loading ? (
          <p className={styles.status} role="status">Preparando tu cielo lunar…</p>
        ) : error ? (
          <div className={styles.status} role="alert">
            <p>{error}</p>
            <button onClick={() => setAttempt(value => value + 1)}>Reintentar</button>
          </div>
        ) : (
          <Moonboard startDate={journey?.start ?? null} today={journey?.today} immersive standalone />
        )}
        <footer className={styles.footer}>
          <p>Las cuatro etapas siguen tu recorrido de 28 días. La fase de la Luna depende de la fecha.</p>
          <JourneyLink href="/registros" label="Mi diario">
            Volver a lo que has vivido <ArrowUpRight size={16} aria-hidden="true" />
          </JourneyLink>
        </footer>
      </div>
    </main>
  );
}
