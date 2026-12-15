"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useReducedMotion } from "framer-motion";
import { ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Download, Headphones, LockKeyhole, MoonStar, Pause, Play, RotateCcw } from "lucide-react";
import { phase } from "lune";
import { REALMS, realmHref, SYMBOLIC_DAYS } from "@/lib/experience";
import { getLunarImage } from "@/lib/lunarImages";
import styles from "./observatory.module.css";

const Scene = dynamic(() => import("./MoonboardScene"), { ssr: false });
const WEEKS = [
  { name: "Conexión", image: "agua", question: "¿Qué notas en tu cuerpo cuando te das un momento de silencio?", color: "#b5dfe6" },
  { name: "Impulso", image: "tierra", question: "¿Qué pequeño paso te gustaría dar hoy?", color: "#c5deba" },
  { name: "Expansión", image: "fuego", question: "¿Qué parte de ti quiere hacerse escuchar?", color: "#ffce9d" },
  { name: "Integración", image: "cielo", question: "¿Qué quieres conservar de lo vivido y qué puedes soltar?", color: "#e5c4ef" },
];
const weekOf = (day: number) => Math.floor((day - 1) / 7);

function Orbit({ index }: { index: number }) {
  return (
    <svg className={styles.dial} viewBox="0 0 500 500" aria-hidden="true">
      <circle cx="250" cy="250" r="205" strokeOpacity=".44" />
      <circle cx="250" cy="250" r="177" strokeOpacity=".23" />
      <circle cx="250" cy="250" r="173" strokeOpacity=".54" strokeWidth="5" strokeDasharray="1 9.87" />
      <circle cx="250" cy="250" r="158" strokeOpacity=".36" />
      <g className={styles.comet}>
        <circle cx="250" cy="92" r="3" fill="currentColor" />
        <path d="M92 250a158 158 0 0 1 158-158" strokeOpacity=".6" />
        <path d="M250 401l7 7-7 7-7-7z" fill="currentColor" />
      </g>
      <g className={styles.needle} style={{ transform: `rotate(${index * 360 / 7}deg)` }}>
        <path d="M250 61V92" strokeOpacity=".65" />
        <path d="M250 82l5 10-5 10-5-10z" fill="currentColor" />
      </g>
    </svg>
  );
}

interface ObservatoryProps {
  currentDay: number;
  currentStart: Date;
  onOpen: (day: number) => void;
  motionPaused?: boolean;
  standalone: boolean;
}

export default function MoonboardObservatory({ currentDay, currentStart, onOpen, standalone, motionPaused = false }: ObservatoryProps) {
  const [preview, setPreview] = useState(currentDay);
  const [paused, setPaused] = useState(false);
  const [entered, setEntered] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const surface = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const reduce = useReducedMotion();
  const still = Boolean(reduce || paused || motionPaused);

  useEffect(() => {
    const node = surface.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setEntered(true);
        observer.disconnect();
      }
    }, { rootMargin: "150px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const week = weekOf(preview);
  const chapter = WEEKS[week];
  const date = new Date(currentStart);
  date.setDate(date.getDate() + preview - 1);
  const lunar = phase(date);
  const moon = getLunarImage(lunar.phase);
  const available = preview <= currentDay;
  const today = preview === currentDay;

  async function download() {
    setExporting(true);
    setExportMessage("");
    try {
      const { downloadLunarCard } = await import("./downloadLunarCard");
      await downloadLunarCard(date);
      setExportMessage("Postal preparada para descargar.");
    } catch {
      setExportMessage("No pudimos crear la postal. Vuelve a intentarlo.");
    } finally {
      setExporting(false);
    }
  }

  function selectDay(day: number) {
    if (day < 1 || day > SYMBOLIC_DAYS) return;
    setPreview(day);
    setExportMessage("");
  }

  function navigateOrbit(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const day = preview + step;
    if (day < 1 || day > SYMBOLIC_DAYS) return;
    selectDay(day);
    // Each of the seven buttons keeps its position when the week changes.
    event.currentTarget.querySelectorAll("button")[(day - 1) % 7]?.focus({ preventScroll: true });
  }

  const Heading = standalone ? 'h2' : 'h3';
  return (
    <div className={styles.observatory} style={{ "--moon-accent": chapter.color } as CSSProperties} data-still={still}>
      <div className={styles.experience}>
        <div className={styles.toolbar}>
          <div className={styles.dayCount} aria-live="polite">
            <span>{today ? "Hoy" : "Día " + preview}</span>
            {today ? `Día ${preview} de 28` : (
              <button type="button" aria-label={`Volver a hoy · Día ${currentDay}`} onClick={() => selectDay(currentDay)}>
                <RotateCcw size={14} aria-hidden="true" /> Volver a hoy
              </button>
            )}
          </div>
          {!reduce && (
            <button type="button" className={styles.pause}
              aria-label={paused ? "Activar movimiento lunar" : "Pausar movimiento lunar"}
              aria-pressed={paused} disabled={motionPaused} onClick={() => setPaused(value => !value)}>
              {paused || motionPaused ? <Play size={14} /> : <Pause size={14} />}
              <span>{paused || motionPaused ? "Activar" : "Pausar"}</span>
            </button>
          )}
        </div>

        <div className={styles.surface} ref={surface}
          onTouchStart={({ touches }) => {
            touch.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
          }}
          onTouchCancel={() => { touch.current = null; }}
          onTouchEnd={({ changedTouches }) => {
            if (!touch.current) return;
            const dx = changedTouches[0].clientX - touch.current.x;
            const dy = changedTouches[0].clientY - touch.current.y;
            touch.current = null;
            if (Math.abs(dx) > Math.max(44, Math.abs(dy) * 1.6)) selectDay(preview + (dx < 0 ? 1 : -1));
          }}>
          {entered && reduce === false && <Scene week={week} paused={still} />}
          <Orbit index={(preview - 1) % 7} />
          <button type="button" className={styles.centralMoon} disabled={!available}
            onClick={() => onOpen(preview)} aria-label={`Abrir ${moon.name}, día ${preview}`} aria-haspopup="dialog">
            <Image key={moon.src} src={moon.src} alt="" width={640} height={640} sizes="(max-width: 760px) 55vw, 320px" priority />
          </button>
          <div role="group" aria-label={`Días de ${chapter.name}`} onKeyDown={navigateOrbit}>
            {Array.from({ length: 7 }, (_, index) => {
              const day = week * 7 + index + 1;
              const angle = index / 7 * Math.PI * 2;
              return (
                <button key={index} type="button" className={styles.satellite}
                  style={{ left: `${50 + Math.sin(angle) * 41}%`, top: `${50 - Math.cos(angle) * 41}%` }}
                  aria-label={`Seleccionar día ${day}${day === currentDay ? ", hoy" : day > currentDay ? ", próximo" : ""}`}
                  aria-pressed={day === preview} aria-current={day === currentDay ? "date" : undefined}
                  onClick={() => selectDay(day)} data-future={day > currentDay}>
                  {String(day).padStart(2, "0")}
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.editorial}>
          <div className={styles.calendar}>
            <button type="button" aria-label="Día anterior" disabled={preview === 1} onClick={() => selectDay(preview - 1)}><ChevronLeft size={18} /></button>
            <span aria-live="polite">{date.toLocaleDateString("es-ES", { day: "numeric", month: "long" })}</span>
            <button type="button" aria-label="Día siguiente" disabled={preview === SYMBOLIC_DAYS} onClick={() => selectDay(preview + 1)}><ChevronRight size={18} /></button>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <Heading>{moon.name}</Heading>
            <p className={styles.light}><MoonStar size={16} aria-hidden="true" /> {Math.round(lunar.illuminated * 100)} % de iluminación</p>
            <p className={styles.question}>{available ? chapter.question : "La lectura se abrirá cuando llegue este día."}</p>
          </div>
          <button type="button" className={styles.enter} disabled={!available} aria-haspopup="dialog" onClick={() => onOpen(preview)}>
            {available ? <>Leer mi luna <ArrowUpRight size={19} aria-hidden="true" /></> : <>Todavía por vivir <LockKeyhole size={16} aria-hidden="true" /></>}
          </button>
          <div className={styles.resources}>
            <Link href={`/ciclo?dia=${preview}`}><Headphones size={17} aria-hidden="true" /> Enseñanza y audio</Link>
            <Link href={realmHref(REALMS[week], "pdf")}><BookOpen size={17} aria-hidden="true" /> Guía de {REALMS[week]}</Link>
          </div>
        </div>
      </div>

      <div className={styles.chapters} role="group" aria-label="Explorar las cuatro etapas">
        {WEEKS.map((item, index) => (
          <button key={item.name} type="button" aria-pressed={week === index}
            onClick={() => selectDay(weekOf(currentDay) === index ? currentDay : index * 7 + 1)}>
            <Image src={`/${item.image}-ui.webp`} alt="" width={100} height={100} sizes="54px" />
            <strong>{item.name}</strong>
            <small>{REALMS[index]} <span>·</span> {index * 7 + 1}–{index * 7 + 7}</small>
          </button>
        ))}
      </div>
      <div className={styles.share}>
        <div><strong>Tu postal lunar</strong><p>Solo incluye la luna y la fecha, sin datos de tu diario.</p></div>
        <button type="button" disabled={exporting || !available} onClick={() => void download()}>
          <Download size={16} aria-hidden="true" />{exporting ? "Preparando…" : "Guardar postal lunar"}
        </button>
      </div>
      {exportMessage && <p className={styles.exportMessage} role="status">{exportMessage}</p>}
    </div>
  );
}
