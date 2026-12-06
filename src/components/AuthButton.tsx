"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LogIn, LogOut, Moon } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import styles from "./AuthButton.module.css";

type Status = "loading" | "in" | "out";
type Transition = { kind: "salir" | "entrar"; x: number; y: number };

// Cuánto dura como mínimo el cruce: si el cierre de sesión tarda más, se espera a él.
const CROSSING_MS = { salir: 1700, entrar: 900 };
const EASE = [0.76, 0, 0.24, 1] as const;

/**
 * Entrar / cerrar sesión con el cruce del umbral de /bienvenida: un círculo se
 * abre desde el botón y cubre la pantalla mientras se cierra la sesión.
 */
export default function AuthButton({ accent = "#f3a8bd", className }: { accent?: string; className?: string }) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [status, setStatus] = useState<Status>("loading");
  const [transition, setTransition] = useState<Transition | null>(null);
  const [failed, setFailed] = useState(false);
  // El portal solo existe en el navegador: así el HTML del servidor y el primer render coinciden.
  const [mounted, setMounted] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const apply = (session: Session | null) => setStatus(session ? "in" : "out");
    void supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => apply(session));
    return () => subscription.unsubscribe();
  }, []);

  async function cross() {
    if (transition || status === "loading") return;
    const kind = status === "in" ? "salir" : "entrar";
    const rect = button.current?.getBoundingClientRect();
    setFailed(false);
    setTransition({ kind, x: rect ? rect.left + rect.width / 2 : window.innerWidth / 2, y: rect ? rect.top + rect.height / 2 : window.innerHeight / 2 });

    const minimum = new Promise(resolve => window.setTimeout(resolve, reduceMotion ? 250 : CROSSING_MS[kind]));
    if (kind === "entrar") {
      router.prefetch("/auth/login");
      await minimum;
      router.push("/auth/login");
      return;
    }

    try {
      const [{ error }] = await Promise.all([supabase.auth.signOut(), minimum]);
      // Sin conexión con el servidor, al menos se cierra en este dispositivo.
      if (error) await supabase.auth.signOut({ scope: "local" });
      router.replace("/");
    } catch {
      setTransition(null);
      setFailed(true);
    }
  }

  const leaving = status === "in";
  const label = leaving ? "Cerrar sesión" : "Entrar";
  const Icon = leaving ? LogOut : LogIn;
  const style = { "--auth-accent": accent } as CSSProperties;

  return <div className={`${styles.wrap} ${className ?? ""}`} style={style}>
    <button ref={button} type="button" className={styles.button} onClick={() => void cross()}
      disabled={status === "loading" || Boolean(transition)} aria-busy={Boolean(transition)} data-state={status}>
      <span className={styles.seal} aria-hidden="true">
        <span className={styles.orbit} />
        <Icon size={15} />
      </span>
      <span className={styles.label}>{status === "loading" ? "Cerrar sesión" : label}</span>
    </button>
    {failed && <span role="alert" className={styles.error}>No se pudo cerrar la sesión. Inténtalo de nuevo.</span>}

    {mounted && createPortal(
      <AnimatePresence>
        {transition && <motion.div
          key="umbral"
          className={styles.overlay}
          style={style}
          initial={reduceMotion ? { opacity: 0 } : { clipPath: `circle(0px at ${transition.x}px ${transition.y}px)` }}
          animate={reduceMotion ? { opacity: 1 } : { clipPath: `circle(150vmax at ${transition.x}px ${transition.y}px)` }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0.15 : 0.75, ease: EASE }}
        >
          <div className={styles.rings} aria-hidden="true">
            <motion.span className={styles.ringOuter} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 1.1, delay: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }} />
            <motion.span className={styles.ringInner} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 1.1, delay: reduceMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }} />
            <motion.span className={styles.core} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: reduceMotion ? 0 : 0.6, delay: reduceMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}><Moon /></motion.span>
          </div>
          <motion.div
            className={styles.copy}
            role="status"
            initial={{ opacity: 0, y: 14 }}
            animate={reduceMotion ? { opacity: 1, y: 0 } : { opacity: [0, 1, 1], y: [14, 0, 0] }}
            transition={reduceMotion ? { duration: 0.2 } : { duration: 0.9, delay: 0.45, times: [0, 0.6, 1], ease: "easeOut" }}
          >
            <p>{transition.kind === "salir" ? "Hasta la próxima luna" : "Abriendo tu umbral"}</p>
            <span>{transition.kind === "salir" ? "Cerrando tu espacio" : "Te esperamos dentro"}</span>
          </motion.div>
        </motion.div>}
      </AnimatePresence>,
      document.body,
    )}
  </div>;
}
