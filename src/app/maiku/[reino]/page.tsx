import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { publicMetadata } from "@/lib/seo";
import { AccountLink, HomeLink } from "@/components/AccountLink";
import Link from "next/link";
import { REALMS, realmHref } from "@/lib/experience";
import MaikuCatalogue from "@/components/MaikuCatalogue";
import styles from "@/components/MaikuHub.module.css";
const content = [
  { description: "Sentir, memoria, emociones y receptividad.", moon: "Luna nueva", season: "Invierno", center: "Umbrales · trompas de Falopio" },
  { description: "Cuerpo, nutrición, arraigo y cómo nos vemos.", moon: "Luna creciente", season: "Primavera", center: "Matriz" },
  { description: "Pensamiento, creación y transformación.", moon: "Luna llena", season: "Verano", center: "Ovarios · Casa de las Estrellas" },
  { description: "Expresión, inspiración y liberación.", moon: "Luna menguante", season: "Otoño", center: "Canal del parto, vulva y piel" },
];
// Solo existen los cuatro reinos: se generan en el build y cualquier otro devuelve 404.
export const dynamicParams = false;
export function generateStaticParams() { return REALMS.map(realm => ({ reino: realm.toLowerCase() })); }

export async function generateMetadata({ params }: { params: Promise<{ reino: string }> }): Promise<Metadata> {
  const { reino } = await params;
  const index = REALMS.findIndex(item => item.toLowerCase() === reino);
  if (index === -1) return {};
  const realm = REALMS[index], info = content[index];
  return publicMetadata(`Reino ${realm} · Maikú`, `${info.description} Correspondencias simbólicas del Reino ${realm} (${info.moon.toLowerCase()}, ${info.season.toLowerCase()}) y sus guías, audios y prácticas en Maikú.`, `/maiku/${reino}`);
}

export default async function RealmPage({ params }: { params: Promise<{ reino: string }> }) {
  const { reino } = await params;
  const index = REALMS.findIndex(item => item.toLowerCase() === reino);
  if (index === -1) notFound();
  const realm = REALMS[index], info = content[index];
  return <main className={styles.page}><nav className={styles.nav}><Link href="/maiku">← Cuatro Reinos</Link><HomeLink /></nav><p className={styles.kicker}>Maikú · Cuatro Reinos de Gaia</p><h1>Reino {realm}</h1><p className={styles.lead}>{info.description}</p><h2>Correspondencias simbólicas</h2><p>{info.moon} · {info.season}</p><p className={styles.lead}>{info.center}. Estas asociaciones pertenecen a la enseñanza espiritual; no describen una sincronización fisiológica.</p><div className={styles.actions}><Link href={realmHref(realm, "pdf")}>Guías del reino ↗</Link><Link href={realmHref(realm, "audio")}>Audios y meditaciones ↗</Link><Link href={realmHref(realm)}>Prácticas y rituales ↗</Link><AccountLink href={`/ciclo#semana-${index + 1}`}>Siete presencias del recorrido ↗</AccountLink></div><h2>Profundizar a tu ritmo</h2><MaikuCatalogue realm={realm}/></main>;
}
