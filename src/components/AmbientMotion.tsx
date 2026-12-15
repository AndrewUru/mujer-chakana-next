"use client";

import { useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
import styles from "./AmbientMotion.module.css";

const preference = "ginergetica:ambient-paused";
const media = "(prefers-reduced-motion: reduce)";

function subscribe(update: () => void) {
  const query = window.matchMedia(media);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

function reduced() { return window.matchMedia(media).matches; }
function serverReduced() { return true; }

export function useAmbientMotion() {
  const systemReduced = useSyncExternalStore(subscribe, reduced, serverReduced);
  const [paused, setPaused] = useState(() => {
    try { return window.localStorage.getItem(preference) === "1"; }
    catch { return false; }
  });

  function toggle() {
    setPaused(!paused);
    try { window.localStorage.setItem(preference, paused ? "0" : "1"); }
    catch { /* La preferencia sigue vigente mientras se ve esta pantalla. */ }
  }

  return { systemReduced, paused, toggle, enabled: !systemReduced && !paused };
}

export function AmbientControl({ motion }: { motion: ReturnType<typeof useAmbientMotion> }) {
  if (motion.systemReduced) return null;
  const label = motion.paused ? "Reanudar animaciones de fondo" : "Pausar animaciones de fondo";
  const Icon = motion.paused ? Play : Pause;
  return <button type="button" className={styles.control} aria-label={label} title={label} onClick={motion.toggle}>
    <Icon size={16} aria-hidden="true" />
  </button>;
}

// Posiciones estables para que la primera pintura coincida con el servidor.
export function Fireflies() {
  return <span aria-hidden="true" className={styles.lights}>
    {Array.from({ length: 10 }, (_, index) => <i key={index} />)}
  </span>;
}
