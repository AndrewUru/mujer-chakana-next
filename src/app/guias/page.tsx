import Link from "next/link";
import MaikuCatalogue from "@/components/MaikuCatalogue";
import styles from "@/components/MaikuHub.module.css";
export default function GuidesPage() { return <main className={styles.page}><nav className={styles.nav}><Link href="/maiku">← Maikú</Link></nav><p className={styles.kicker}>Acompañamiento</p><h1>Guías Maikú</h1><p className={styles.lead}>Encuentra acompañamiento por país, idioma y modalidad. Las reservas se realizan con cada profesional.</p><MaikuCatalogue guides/></main>; }
