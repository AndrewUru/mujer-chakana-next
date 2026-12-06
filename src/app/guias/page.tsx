import Link from "next/link";
import MaikuCatalogue from "@/components/MaikuCatalogue";
import styles from "@/components/MaikuHub.module.css";
import { publicMetadata } from "@/lib/seo";
export const metadata = publicMetadata("Guías Maikú: acompañamiento por país, idioma y modalidad", "Encuentra una Guía Maikú por país, idioma y modalidad. Las reservas se realizan directamente con cada profesional.", "/guias");
export default function GuidesPage() { return <main className={styles.page}><nav className={styles.nav}><Link href="/maiku">← Maikú</Link></nav><p className={styles.kicker}>Acompañamiento</p><h1>Guías Maikú</h1><p className={styles.lead}>Encuentra acompañamiento por país, idioma y modalidad. Las reservas se realizan con cada profesional.</p><MaikuCatalogue guides/></main>; }
