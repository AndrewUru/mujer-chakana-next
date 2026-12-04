"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/lib/supabaseClient";
import styles from "./WeeklyArchetypes.module.css";
type Presence = { id: string; dia_ciclo: number; arquetipo: string; imagen_url: string | null };
/** Sin día (faltan datos) se muestra la primera semana como exploración, sin marcar ningún día como hoy. */
export default function WeeklyArchetypes({ day }: { day: number | null }) {
  const [items, setItems] = useState<Presence[]>([]);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const week = day ? Math.ceil(day / 7) : 1;
  useEffect(() => {
    let active = true;
    setError(false);
    supabase.from("mujer_chakana").select("id,dia_ciclo,arquetipo,imagen_url").gte("dia_ciclo", (week - 1) * 7 + 1).lte("dia_ciclo", week * 7).order("dia_ciclo").then(
      ({ data, error }) => { if (active) { setItems(data ?? []); setError(Boolean(error)); } },
      () => { if (active) setError(true); },
    );
    return () => { active = false; };
  }, [week, attempt]);
  return <div><p>{day ? `Las siete presencias de esta semana · ${week}` : "Las siete presencias de la primera semana"}</p>{error ? <div role="alert"><p>No pudimos cargar las presencias.</p><button type="button" onClick={() => setAttempt(value => value + 1)} className="min-h-11 underline underline-offset-2">Reintentar</button></div> : <div className={styles.gallery}>{items.map(item => <Link key={item.id} href={`/ciclo?dia=${item.dia_ciclo}`} aria-current={item.dia_ciclo === day ? "date" : undefined}>{item.imagen_url && <Image src={item.imagen_url} alt="" width={150} height={180} />}<small>Día {item.dia_ciclo}</small><strong>{item.arquetipo}</strong></Link>)}</div>}<Link href="/ciclo">Explorar las 28 presencias ↗</Link></div>;
}
