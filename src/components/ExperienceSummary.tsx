"use client";
import Link from "next/link";
import { experienceAt, LIFE_PATHS, realmHref, type ExperiencePreferences } from "@/lib/experience";
import { getLunarImageForDate } from "@/lib/lunarImages";
import styles from "./ExperienceSummary.module.css";

/**
 * Tres ritmos distintos, cada uno con su nombre:
 * - Luna exterior: la fase astronómica de hoy.
 * - Conteo corporal: días desde el inicio indicado; sigue sumando más allá de 28.
 * - Recorrido simbólico: 28 presencias que vuelven a empezar en cada vuelta.
 */
export default function ExperienceSummary({ preferences }: { preferences: ExperiencePreferences }) {
  const current = experienceAt(preferences);
  const path = LIFE_PATHS.find(item => item.id === preferences.camino);
  const bodyTracking = preferences.modalidad !== "lunar";
  const linked = bodyTracking && Boolean(preferences.inicio_menstrual);
  return <section className={styles.summary} aria-label="Tu Luna exterior, tu conteo corporal y tu recorrido simbólico">
    <div><span>Luna exterior</span><strong>{getLunarImageForDate(new Date()).name}</strong>{preferences.modalidad === "lunar" && <p>Guía tu presencia de hoy · día {current.lunarDay} de 28</p>}<Link href={realmHref(current.moonRealm)}>Reino {current.moonRealm} ↗</Link></div>
    {bodyTracking && <div>
      <span>Conteo corporal</span>
      <strong>{current.body.day ? `Día ${current.body.day}` : "Sin fecha de inicio"}</strong>
      <p>{current.body.realm ? `${current.body.realm} · declarado por ti hoy` : current.body.day ? "Desde el inicio que indicaste. No deducimos tu fase por la fecha." : "Indica el primer día de tu último ciclo para empezar a contar."}</p>
      {current.body.beyondSymbolic && <p className={styles.alert}>Han pasado más de 28 días desde ese inicio. No suponemos un nuevo ciclo: si ha empezado, actualiza la fecha.</p>}
      <Link href="/setup">Actualizar mi ciclo ↗</Link>
    </div>}
    <div><span>Recorrido simbólico · 28 Lunas</span><strong>{current.journey ? `Día ${current.journey.day} · vuelta ${current.journey.round}` : "Sin fecha de inicio"}</strong>{!current.journey && <p>Configura cuándo empieza tu recorrido.</p>}<Link href="/moonboard">Mi Moonboard ↗</Link></div>
    {path && <div><span>Mi Camino</span><strong>{path.name}</strong><p>{path.description}</p><Link href="/mi-camino">Explorar mi camino ↗</Link></div>}
    <p className={styles.note}>{linked ? "El recorrido simbólico empieza el mismo día que tu ciclo y vuelve a empezar cada 28 días; tu conteo corporal no. La Luna exterior sigue su propio ritmo." : "La Luna exterior y el recorrido de 28 Lunas tienen ritmos independientes."}</p>
  </section>;
}
