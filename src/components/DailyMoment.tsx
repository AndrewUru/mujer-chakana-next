"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Clock3, Feather, Pause, Play, RotateCcw } from "lucide-react";
import { localDate } from "@/lib/experience";
import { MOODS, NEEDS, isMomentId, momentReason, recommendMoments, type Mood, type Need } from "@/lib/daily-moment";
import styles from "./DailyMoment.module.css";

type Stage = "questions" | "proposal" | "practice" | "done";
const storageKey = (userId: string) => `ginergetica:daily-moment:v1:${userId}`;

/** Date boundary resets the experience even if the dashboard stays open overnight. */
export default function DailyMoment({ userId, timeZone }: { userId: string; timeZone: string }) {
  const [date, setDate] = useState(() => localDate(new Date(), timeZone));
  useEffect(() => {
    const refresh = () => setDate(localDate(new Date(), timeZone));
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [timeZone]);
  return <MomentFlow key={`${userId}:${date}`} userId={userId} date={date} />;
}

function MomentFlow({ userId, date }: { userId: string; date: string }) {
  const [stage, setStage] = useState<Stage>("questions");
  const [mood, setMood] = useState<Mood | null>(null);
  const [need, setNeed] = useState<Need | null>(null);
  const [alternative, setAlternative] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [running, setRunning] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [completedToday, setCompletedToday] = useState(false);
  const [remembered, setRemembered] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusNextStage = useRef(false);
  const choices = mood && need ? recommendMoments(mood, need) : [];
  const moment = choices[alternative];
  const ticking = running && remaining > 0 && stage === "practice";

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey(userId)) || "null");
      if (saved?.date === date && isMomentId(saved?.momentId)) {
        setCompletedToday(true);
        setRemembered(true);
        setStage("done");
      }
    } catch { /* Storage is optional; the moment still works when unavailable. */ }
  }, [userId, date]);

  useEffect(() => {
    if (focusNextStage.current) { heading.current?.focus({ preventScroll: true }); focusNextStage.current = false; }
  }, [stage]);

  // Count active time, not time spent in another tab or with the screen locked.
  useEffect(() => {
    if (!ticking) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setRemaining(value => Math.max(0, value - 1));
    }, 1000);
    const pauseWhenHidden = () => { if (document.hidden) setRunning(false); };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", pauseWhenHidden); };
  }, [ticking]);

  function navigate(next: Stage) {
    focusNextStage.current = true;
    setStage(next);
  }
  function start() {
    if (!moment) return;
    setRemaining(moment.seconds);
    setRunning(true);
    navigate("practice");
  }
  function finish() {
    if (!moment) return;
    setRunning(false);
    setCompletedToday(true);
    try {
      // Only completion is remembered on this device. No feelings or writing.
      localStorage.setItem(storageKey(userId), JSON.stringify({ date, momentId: moment.id }));
      setRemembered(true);
    } catch { setRemembered(false); }
    navigate("done");
  }
  const step = moment ? Math.min(2, Math.floor((moment.seconds - remaining) / (moment.seconds / 3))) : 0;
  const title = stage === "questions" ? "Mi momento de hoy" : stage === "done" ? "Te has dedicado un momento." : moment?.title || "Mi momento de hoy";

  return <section className={styles.moment} aria-labelledby="daily-moment-title" data-testid="daily-moment">
    <header className={styles.header}>
      <span><Feather size={15} aria-hidden="true" /> Un tiempo para ti</span>
      <span><Clock3 size={14} aria-hidden="true" /> {moment && stage !== "questions" && stage !== "done" ? `${moment.seconds / 60} min` : "1–3 min"}</span>
    </header>
    <h2 id="daily-moment-title" ref={heading} tabIndex={-1}>{title}</h2>

    {stage === "questions" && <form onSubmit={event => { event.preventDefault(); if (mood && need) { setAlternative(0); navigate("proposal"); } }}>
      <p className={styles.lead}>Empieza por escucharte. Encontraremos un pequeño gesto para este momento.</p>
      <fieldset className={styles.question}>
        <legend><span>01</span> ¿Cómo estás?</legend>
        <div className={styles.options}>{MOODS.map(item => <label key={item.id} className={styles.option}>
          <input type="radio" name="moment-mood" value={item.id} checked={mood === item.id} onChange={() => setMood(item.id)} required />
          <span>{item.label}</span>
        </label>)}</div>
      </fieldset>
      <fieldset className={styles.question}>
        <legend><span>02</span> ¿Qué necesitas hoy?</legend>
        <div className={styles.options}>{NEEDS.map(item => <label key={item.id} className={styles.option}>
          <input type="radio" name="moment-need" value={item.id} checked={need === item.id} onChange={() => setNeed(item.id)} required />
          <span>{item.label}</span>
        </label>)}</div>
      </fieldset>
      <button type="submit" className={styles.primary} disabled={!mood || !need}>Encontrar mi momento <ArrowRight size={16} aria-hidden="true" /></button>
      {completedToday && <p className={styles.note}>Hoy ya te dedicaste un momento. Puedes elegir otro si te apetece.</p>}
    </form>}

    {stage === "proposal" && moment && mood && need && <div>
      <p className={styles.reason}>{momentReason(mood, need)}</p>
      <p className={styles.invitation}>{moment.invitation}</p>
      <p className={styles.format}>{moment.kind === "writing" ? "Una pregunta de escritura" : "Una práctica guiada paso a paso"} · {moment.seconds / 60} min</p>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={start}>{moment.kind === "writing" ? "Empezar a escribir" : "Empezar mi pausa"} <ArrowRight size={16} aria-hidden="true" /></button>
        <button type="button" className={styles.secondary} onClick={() => { setAlternative(index => (index + 1) % choices.length); heading.current?.focus({ preventScroll: true }); }}>Elegir otra cosa <RotateCcw size={14} aria-hidden="true" /></button>
      </div>
      <button type="button" className={styles.textButton} onClick={() => navigate("questions")}>Cambiar mis respuestas</button>
    </div>}

    {stage === "practice" && moment && <div>
      <div className={styles.timerRow}>
        <span className={styles.time} role="timer" aria-label="Tiempo restante">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</span>
        {remaining > 0 && <button type="button" className={styles.secondary} onClick={() => setRunning(value => !value)}>{running ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}{running ? "Pausar" : "Continuar"}</button>}
      </div>
      <div className={styles.track} aria-hidden="true"><span style={{ width: `${100 * (1 - remaining / moment.seconds)}%` }} /></div>
      <div className={styles.guidance} aria-live="polite" aria-atomic="true"><span>Paso {step + 1} de 3</span><p>{moment.steps[step]}</p></div>
      {moment.kind === "writing" && <div className={styles.writing}>
        <label htmlFor="moment-writing">{moment.prompt}</label>
        <textarea id="moment-writing" rows={3} maxLength={1000} value={drafts[moment.id] || ""} onChange={event => setDrafts(current => ({ ...current, [moment.id]: event.target.value }))} placeholder="Puedes empezar con una palabra…" aria-describedby="moment-writing-note" />
        <p id="moment-writing-note" className={styles.note}>Escribir es opcional. Este borrador dura mientras tengas esta página abierta; no se guarda en tu Diario.</p>
      </div>}
      <p className={styles.note} role="status">{remaining === 0 ? "Tu tiempo ha terminado. Puedes quedarte un poco más o cerrar este momento." : "A tu ritmo. Puedes terminar cuando lo necesites."}</p>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={finish}>Terminar mi momento <Check size={16} aria-hidden="true" /></button>
        <button type="button" className={styles.secondary} onClick={() => { setRunning(false); navigate("proposal"); }}>Volver a la propuesta</button>
      </div>
    </div>}

    {stage === "done" && <div>
      <span className={styles.completed}><Check size={18} aria-hidden="true" /> Tu momento de hoy, completo</span>
      <p className={styles.invitation}>Quédate con lo que te haya servido. El resto del día puede continuar a tu ritmo.</p>
      {moment?.kind === "writing" && drafts[moment.id] && <details className={styles.draft}><summary>Volver a mis palabras</summary><p>{drafts[moment.id]}</p><small>Este borrador se pierde al salir de la página.</small></details>}
      <p className={styles.note}>{remembered ? "Recordaremos que lo completaste hoy en este navegador." : "Has completado este momento. No hemos podido recordarlo en este navegador."}</p>
      <button type="button" className={styles.secondary} onClick={() => { setMood(null); setNeed(null); setAlternative(0); navigate("questions"); }}>Dedicarme otro momento <ArrowRight size={15} aria-hidden="true" /></button>
    </div>}
  </section>;
}
