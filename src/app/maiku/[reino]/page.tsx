import { notFound } from "next/navigation";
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
export default async function RealmPage({ params }: { params: Promise<{ reino: string }> }) {
  const { reino } = await params;
  const index = REALMS.findIndex(item => item.toLowerCase() === reino);
  if (index === -1) notFound();
  const realm = REALMS[index], info = content[index];
  return <main className={styles.page}><nav className={styles.nav}><Link href="/maiku">← Cuatro Reinos</Link><Link href="/dashboard">Hoy · Mi Centro</Link></nav><p className={styles.kicker}>Maikú · Cuatro Reinos de Gaia</p><h1>Reino {realm}</h1><p className={styles.lead}>{info.description}</p><h2>Correspondencias simbólicas</h2><p>{info.moon} · {info.season}</p><p className={styles.lead}>{info.center}. Estas asociaciones pertenecen a la enseñanza espiritual; no describen una sincronización fisiológica.</p><div className={styles.actions}><Link href={realmHref(realm, "pdf")}>Guías del reino ↗</Link><Link href={realmHref(realm, "audio")}>Audios y meditaciones ↗</Link><Link href={realmHref(realm)}>Prácticas y rituales ↗</Link><Link href={`/ciclo#semana-${index + 1}`}>Siete presencias del recorrido ↗</Link></div><h2>Profundizar a tu ritmo</h2><MaikuCatalogue realm={realm}/></main>;
}
