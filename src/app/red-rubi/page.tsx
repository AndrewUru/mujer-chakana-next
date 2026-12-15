import { HomeLink } from "@/components/AccountLink";
import Link from "next/link";
import MaikuCatalogue from "@/components/MaikuCatalogue";
import styles from "@/components/MaikuHub.module.css";
import { publicMetadata } from "@/lib/seo";
export const metadata = publicMetadata("Red Rubí: hermandad femenina y círculos de Luna Nueva", "Red Rubí es una comunidad autónoma de hermandad femenina, con círculos de Luna Nueva y encuentros. Puedes acercarte sin estudiar Maikú ni certificarte.", "/red-rubi");
export default function RubyPage() { return <main className={styles.page}><nav className={styles.nav}><HomeLink /><Link href="/maiku">Maikú</Link></nav><p className={styles.kicker}>Red Rubí</p><h1>Un lugar<br/>para encontrarnos.</h1><p className={styles.lead}>Una comunidad autónoma de hermandad femenina. Puedes acercarte sin estudiar Maikú ni certificarte. La Activación Rubí es una ceremonia voluntaria, no un requisito para pertenecer.</p><div className={styles.actions}><Link href="/recursos?q=Rub%C3%AD">Explorar la Activación Rubí ↗</Link><Link href="/recursos">Volver a la biblioteca ↗</Link></div><h2>Luna Nueva, círculos y encuentros</h2><MaikuCatalogue space="red-rubi"/></main>; }
