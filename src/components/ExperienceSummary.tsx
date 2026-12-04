"use client";
import Link from "next/link";
import { experienceAt, LIFE_PATHS, realmHref, type ExperiencePreferences } from "@/lib/experience";
import { getLunarImageForDate } from "@/lib/lunarImages";
import styles from "./ExperienceSummary.module.css";

export default function ExperienceSummary({ preferences }: { preferences: ExperiencePreferences }) {
  const current = experienceAt(preferences);
  const path = LIFE_PATHS.find(item => item.id === preferences.camino);
  return <section className={styles.summary} aria-label="Tu momento lunar, corporal y vital">
    <div><span>Mi Luna · exterior</span><strong>{getLunarImageForDate(new Date()).name}</strong><Link href={realmHref(current.moonRealm)}>Reino {current.moonRealm} ↗</Link></div>
    {preferences.modalidad !== "lunar" && <div><span>Mi Ciclo · corporal</span><strong>{current.body.realm ? `${current.body.realm} · declarado hoy` : "Fase no determinada"}</strong><p>{current.body.day ? `Día ${current.body.day} desde tu último inicio` : "Tu ritmo, sin una duración impuesta"}</p><Link href="/setup">Actualizar mi ciclo ↗</Link></div>}
    <div><span>28 Lunas · recorrido</span><strong>{current.journey ? `Día ${current.journey.day} · vuelta ${current.journey.round}` : "A tu ritmo"}</strong><Link href="/moonboard">Mi Moonboard ↗</Link></div>
    {path && <div><span>Mi Camino</span><strong>{path.name}</strong><p>{path.description}</p><Link href="/mi-camino">Explorar mi camino ↗</Link></div>}
    <p className={styles.note}>{preferences.modalidad !== "lunar" && preferences.inicio_menstrual ? "El recorrido simbólico de 28 Lunas cuenta desde el inicio de tu ciclo. La Luna exterior sigue su propio ritmo." : "La Luna exterior y el recorrido de 28 Lunas tienen ritmos independientes."}</p>
  </section>;
}
