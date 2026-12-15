"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, LoaderCircle, Sparkles, X } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { AmbientControl, Fireflies, useAmbientMotion } from "@/components/AmbientMotion";
import BrandLogo from "@/components/ui/BrandLogo";
import { enter } from "@/lib/motion";
import styles from "./home-story.module.css";

const ORACLE_RESPONSES = {
  claridad:
    "Hoy no necesitas resolverlo todo. Nombra una sola verdad y deja que ordene el resto.",
  descanso:
    "Tu pausa no interrumpe el camino: también es camino. Baja el ritmo y escucha lo que permanece.",
  movimiento:
    "La energía quiere circular. Elige un gesto pequeño, hazlo presente y permite que abra espacio.",
};

function OracleMoment() {
  const [intention, setIntention] =
    useState<keyof typeof ORACLE_RESPONSES>("claridad");
  const [seed, setSeed] = useState("");
  const [reading, setReading] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const openReading = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsListening(true);
    setReading("");
    setError("");

    try {
      const response = await fetch("/api/samari/umbral", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intention, seed }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error || "La lectura no pudo comenzar.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        setReading((current) => current + decoder.decode(value, { stream: true }));
      }
    } catch (requestError) {
      if (requestError instanceof DOMException && requestError.name === "AbortError") return;
      setReading(ORACLE_RESPONSES[intention]);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Samari está en pausa. Te dejamos una semilla para este momento.",
      );
    } finally {
      if (abortRef.current === controller) {
        setIsListening(false);
        abortRef.current = null;
      }
    }
  };

  return (
    <div className={styles.oracle} role="group" aria-label="Una microlectura con Samari">
      <div className={styles.oracleHeading}>
        <p className={styles.oracleQuestion}>Samari</p>
        <span className={styles.oracleAi}>IA</span>
      </div>
      <p className={styles.oraclePrompt}>¿Qué necesitas encontrar ahora?</p>
      <div className={styles.oracleChoices}>
        {(Object.keys(ORACLE_RESPONSES) as Array<keyof typeof ORACLE_RESPONSES>).map(
          (choice) => (
            <button
              key={choice}
              type="button"
              className={
                intention === choice ? styles.oracleChoiceActive : styles.oracleChoice
              }
              disabled={isListening}
              aria-pressed={intention === choice}
              onClick={() => {
                setIntention(choice);
                setReading("");
                setError("");
              }}
            >
              {choice}
            </button>
          ),
        )}
      </div>
      <label className={styles.oracleSeed}>
        <span>Deja una palabra <small>opcional</small></span>
        <input
          value={seed}
          onChange={(event) => setSeed(event.target.value.slice(0, 80))}
          placeholder="Ej. decisión, cansancio, comienzo…"
          maxLength={80}
          disabled={isListening}
        />
      </label>
      <button
        type="button"
        className={styles.oracleAction}
        onClick={openReading}
        disabled={isListening}
      >
        {isListening ? (
          <>
            <LoaderCircle className={styles.oracleSpinner} aria-hidden="true" />
            Samari está escuchando
          </>
        ) : (
          <>
            <Sparkles aria-hidden="true" />
            Abrir mi microlectura
          </>
        )}
      </button>
      <div className={styles.oracleReading} aria-live="polite" aria-busy={isListening}>
        <AnimatePresence mode="wait">
          {(reading || isListening) && (
            <motion.blockquote
              key={isListening && !reading ? "listening" : "reading"}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={enter()}
            >
              {reading || "Escuchando el espacio entre tus palabras…"}
              {isListening && reading ? <span className={styles.oracleCursor} /> : null}
            </motion.blockquote>
          )}
        </AnimatePresence>
      </div>
      {error ? <p className={styles.oracleError}>{error}</p> : null}
      <p className={styles.oracleNote}>
        Samari usa inteligencia artificial para esta lectura simbólica. Evita compartir datos personales.
      </p>
      {reading ? (
        <Link href="/auth/register" className={styles.oracleInvitation}>
          Llevar esta conversación a mi ciclo
          <ArrowRight aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const ambient = useAmbientMotion();
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted && session) router.replace("/dashboard");
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) router.replace("/dashboard");
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [router]);

  return (
    <main className={styles.home} data-ambient={ambient.paused || preview ? "paused" : "active"}>
      <section className={styles.hero} aria-labelledby="home-title">
        <Image src="/mujer-elementos.webp" fill sizes="(max-width: 760px) 130vh, 100vw" priority quality={88} alt="" />
        <div className={styles.sky} aria-hidden="true">
          <div className={styles.sigil}><span /></div>
          <Fireflies />
        </div>
        <header className={styles.bar}>
          <BrandLogo href="/" aria-label="Ginergética, inicio" />
          <AmbientControl motion={ambient} />
          <Link className={styles.login} href="/auth/login">Entrar <ArrowRight size={17} aria-hidden="true" /></Link>
        </header>
        <div className={styles.copy}>
          <h1 id="home-title">Tu ciclo, <em>a tu ritmo.</em></h1>
          <p>Un calendario lunar y un diario para escuchar tu cuerpo y reconocer cómo te sientes cada día.</p>
          <div className={styles.actions}>
            <Link href="/auth/register" className={styles.start}>Crear mi espacio <ArrowRight size={18} aria-hidden="true" /></Link>
            <button type="button" className={styles.try} aria-haspopup="dialog" onClick={() => {
              setPreview(true);
              dialog.current?.showModal();
            }}>
              <Sparkles size={17} aria-hidden="true" /> Probar con Samari
            </button>
          </div>
        </div>
      </section>

      <dialog className={styles.preview} ref={dialog} aria-label="Una microlectura con Samari" onClose={() => setPreview(false)}>
        <button type="button" className={styles.close} aria-label="Cerrar" onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></button>
        {preview && <OracleMoment />}
      </dialog>

      <footer className={styles.footer}>
        <nav aria-label="Explorar Ginergética">
          <Link href="/manual">Cómo funciona</Link>
          <Link href="/aprende">Aprende</Link>
          <Link href="/recursos">Biblioteca</Link>
          <Link href="/suscripcion">Planes</Link>
        </nav>
        <nav aria-label="Información legal">
          <Link href="/condiciones">Condiciones</Link>
          <Link href="/privacidad">Privacidad</Link>
          <Link href="/politica-cookies">Cookies</Link>
        </nav>
      </footer>
    </main>
  );
}
