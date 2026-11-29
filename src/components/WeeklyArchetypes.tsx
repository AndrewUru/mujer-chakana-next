"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/lib/supabaseClient";
import styles from "./WeeklyArchetypes.module.css";
type Presence = { id: string; dia_ciclo: number; arquetipo: string; imagen_url: string | null };
export default function WeeklyArchetypes({ day }: { day: number }) {
  const [items, setItems] = useState<Presence[]>([]);
  const [error, setError] = useState(false);
  const week = Math.ceil(day / 7);
  useEffect(() => {
    let active = true;
    supabase.from("mujer_chakana").select("id,dia_ciclo,arquetipo,imagen_url").gte("dia_ciclo", (week - 1) * 7 + 1).lte("dia_ciclo", week * 7).order("dia_ciclo").then(({ data, error }) => { if (active) { setItems(data ?? []); setError(Boolean(error)); } });
    return () => { active = false; };
  }, [week]);
  return <div><p>Las siete presencias de esta semana · {week}</p>{error ? <p role="status">No pudimos cargar las presencias. Puedes abrir el atlas.</p> : <div className={styles.gallery}>{items.map(item => <Link key={item.id} href={`/ciclo?dia=${item.dia_ciclo}`} aria-current={item.dia_ciclo === day ? "date" : undefined}>{item.imagen_url && <Image src={item.imagen_url} alt="" width={150} height={180} />}<small>Día {item.dia_ciclo}</small><strong>{item.arquetipo}</strong></Link>)}</div>}<Link href="/ciclo">Explorar las 28 presencias ↗</Link></div>;
}
