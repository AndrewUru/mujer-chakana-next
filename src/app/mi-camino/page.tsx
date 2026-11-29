"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LIFE_PATHS, type ExperiencePreferences } from "@/lib/experience";
import { loadExperience } from "@/lib/experience-store";
import { supabase } from "@/lib/supabaseClient";
import MaikuCatalogue from "@/components/MaikuCatalogue";
import styles from "@/components/MaikuHub.module.css";
export default function LifePathPage() {
  const router = useRouter();
  const [preferences, setPreferences] = useState<ExperiencePreferences | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { let active = true; async function load() { const { data: { user } } = await supabase.auth.getUser(); if (!user) { router.replace("/auth/login"); return; } const { data } = await supabase.from("perfiles").select("fecha_inicio").eq("user_id", user.id).maybeSingle(); const result = await loadExperience(supabase, user.id, data?.fecha_inicio ?? null); if (active) setPreferences(result.preferences); } void load().catch(() => { if (active) setError(true); }); return () => { active = false; }; }, [router]);
  const path = LIFE_PATHS.find(item => item.id === preferences?.camino);
  return <main className={styles.page}><nav className={styles.nav}><Link href="/dashboard">← Hoy · Mi Centro</Link><Link href="/setup">Editar o eliminar mi selección</Link></nav><p className={styles.kicker}>Camino de la Belleza</p><h1>{path?.name ?? "Mi Camino"}</h1><p className={styles.lead}>{path?.description ?? "Elige libremente la etapa con la que te identificas. Puedes cambiarla o dejarla sin selección. No se deduce de tu edad."}</p>{error ? <p role="alert">No pudimos cargar tu selección. <Link href="/setup">Abrir configuración</Link></p> : !preferences ? <p role="status">Abriendo tu camino…</p> : path ? <><div className={styles.actions}><Link href={`/recursos?camino=${path.id}`}>Enseñanzas y prácticas para mi camino ↗</Link><Link href="/setup">Cambiar mi camino ↗</Link></div><h2>Acompañamientos y ritos de paso</h2><MaikuCatalogue space="belleza" path={path.id}/></> : <div className={styles.actions}><Link href="/setup">Elegir mi camino ↗</Link></div>}</main>;
}
