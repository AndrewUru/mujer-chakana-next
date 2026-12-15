import { AccountLink, HomeLink } from "@/components/AccountLink";
import Link from "next/link";
import Image from "next/image";
import { REALMS } from "@/lib/experience";
import MaikuCatalogue from "@/components/MaikuCatalogue";
import styles from "@/components/MaikuHub.module.css";
import { publicMetadata } from "@/lib/seo";
export const metadata = publicMetadata("Maikú: escuela de los Cuatro Reinos de Gaia", "Maikú es la escuela de Ginergética: cuatro reinos, Agua, Tierra, Fuego y Aire, con enseñanzas, rituales, formaciones y acompañamientos para explorar a tu ritmo.", "/maiku");
export default function MaikuPage() {
  return <main className={styles.page}><nav className={styles.nav}><HomeLink /><Link href="/recursos">Biblioteca</Link><Link href="/red-rubi">Red Rubí</Link></nav><p className={styles.kicker}>Maikú · Escuela de Ginergética</p><h1>Conecta con la<br/>conciencia de Gaia.</h1><p className={styles.lead}>Cuatro reinos de conocimiento y experiencia. Explora sus enseñanzas, rituales y prácticas a tu ritmo.</p><div className={styles.realms}>{REALMS.map(realm => <Link className={styles.realm} key={realm} href={`/maiku/${realm.toLowerCase()}`}><Image src={`/${realm === "Aire" ? "cielo" : realm.toLowerCase()}-ui.webp`} alt="" fill sizes="(max-width:600px) 50vw,25vw"/><span>{realm}</span></Link>)}</div><div className={styles.actions}><Link href="/recursos">Recursos y rituales ↗</Link><AccountLink href="/mi-camino">Camino de la Belleza ↗</AccountLink><Link href="/guias">Guías Maikú ↗</Link></div><h2>Formación y acompañamientos</h2><MaikuCatalogue space="maiku"/></main>;
}
