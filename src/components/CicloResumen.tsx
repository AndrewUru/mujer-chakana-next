"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Sparkles, Music2, ScrollText, BookOpen } from "lucide-react";
import { resourceHref, type RealmResource } from "./RealmResourceLinks";
import { REALMS, realmHref, type Realm } from "@/lib/experience";
import styles from "./CicloResumen.module.css";

interface ArquetipoDia {
  elemento: string;
  semana?: string;
  audio_url?: string;
  ritual_pdf?: string;
  video_url?: string;
  tip_extra?: string;
}
const elements = {
  Agua: { image: "/avatares/agua.webp", phrase: "Haz espacio para lo que sientes.", description: "Regálate un momento de presencia para escuchar lo que sientes." },
  Fuego: { image: "/avatares/fuego.webp", phrase: "Dale espacio a tu chispa.", description: "Explora tu creatividad y encuentra una forma de expresar lo que llevas dentro." },
  Tierra: { image: "/avatares/tierra.webp", phrase: "Vuelve a lo que te sostiene.", description: "Baja el ritmo, conecta con tu cuerpo y cuida los pequeños gestos de cada día." },
  Aire: { image: "/avatares/aire.webp", phrase: "Abre una ventana a lo nuevo.", description: "Respira, ordena tus pensamientos y encuentra palabras para tu propia voz." },
};

export default function CicloResumen({ arquetipoDia, day, realm, resources: catalogue = [], round = 1, journeyDay, reason, immersive = false }: {
  immersive?: boolean;
  realm?: Realm;
  resources?: RealmResource[];
  round?: number;
  journeyDay?: number;
  reason?: string;
  day: number;
  userName?: string;
  arquetipoDia: ArquetipoDia;
  isSubscriber: boolean;
}) {
  const key = realm ?? REALMS[Math.floor((day - 1) / 7)];
  const element = elements[key as keyof typeof elements] || { image: "/mujer-elementos.webp", phrase: "Encuentra tu propia forma de estar.", description: "Escucha lo que necesitas hoy y deja espacio para descubrirlo sin prisa." };
  const resources = [
    { id: "audio", label: "Escuchar audio guía para esta semana", description: `Audios del Reino ${key}`, Icon: Music2, href: resourceHref(catalogue, key, "audio") },
    { id: "ritual", label: "Explorar el ritual de la semana", description: "Lleva tu intención a un pequeño gesto", Icon: ScrollText, href: realmHref(key) },
    { id: "pdf", label: `Guía del Reino ${key}`, description: "Prácticas para acompañar tu ritmo", Icon: BookOpen, href: resourceHref(catalogue, key, "pdf") },
  ];
  return <div className={`${styles.summary} ${immersive ? styles.immersive : ""}`}>
    <section className={styles.elementCard}>
      <div className={styles.elementTop}><span><Image src={element.image} alt="" width={32} height={32} className={styles.elementThumbnail} /> Tu reino · {key}</span><small>{journeyDay ? `28 LUNAS · VUELTA ${round} · DÍA ${journeyDay}` : "A TU RITMO"}</small></div>
      <Image src={element.image} alt="" width={256} height={256} sizes="(max-width: 720px) 160px, 224px" className={styles.elementArt} />
      <div className={styles.elementCopy}><p>UNA INVITACIÓN PARA HOY</p><h3>{element.phrase}</h3><span>{element.description}</span></div>
      <small className={styles.week}>{reason ?? `Semana ${Math.ceil(day / 7)} · recorrido de 28 Lunas`}</small>
    </section>
    <section className={styles.practices} aria-labelledby="daily-practices">
      <p className={styles.eyebrow}>A tu manera, sin prisa</p><h3 id="daily-practices">Prácticas y rituales.<br /><em>Un tiempo para ti.</em></h3>
      <div className={styles.resourceList}>
        {resources.map(({ id, label, description, Icon: ResourceIcon, href }) => <Link className={styles.resource} key={id} href={href}><span className={styles.resourceIcon}><ResourceIcon size={20}/></span><span><strong>{label}</strong><small>{description}</small></span><ArrowUpRight size={18}/></Link>)}
        <Link href={`/ciclo?dia=${day}`} className={styles.resource}><span className={styles.resourceIcon}><Sparkles size={20}/></span><span><strong>Tu presencia de hoy</strong><small>Enseñanza y audio del arquetipo</small></span><ArrowUpRight size={18}/></Link>
      </div>

    </section>
    {arquetipoDia.tip_extra && <aside className={styles.dailyTip}><Sparkles size={19} aria-hidden="true" /><div><p>Una idea para llevarte</p><span>{arquetipoDia.tip_extra}</span></div></aside>}
  </div>;
}
