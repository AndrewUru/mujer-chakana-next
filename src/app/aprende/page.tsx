import type { Metadata } from "next";
import Link from "next/link";
import BrandLogo from "@/components/ui/BrandLogo";
import { getPublishedArticles } from "@/lib/articles/public";
import { breadcrumbJsonLd, jsonLd, organizationJsonLd, privateMetadata, publicMetadata, SITE_URL } from "@/lib/seo";
import ArticleCard from "./article-card";
import styles from "./aprende.module.css";

// Literal: Next no admite aquí una constante importada. Igual que ARTICLES_REVALIDATE.
export const revalidate = 300;

const TITLE = "Aprende: ciclo menstrual, luna y autoconocimiento";
const DESCRIPTION = "Artículos de Ginergética sobre las fases del ciclo menstrual, la luna, los rituales y el registro emocional, escritos y revisados por Samarí Luz.";

export async function generateMetadata(): Promise<Metadata> {
  const articles = await getPublishedArticles();
  // Una portada sin artículos no debe indexarse como página vacía.
  if (!articles.length) return { ...privateMetadata, title: "Aprende" };
  return publicMetadata(TITLE, DESCRIPTION, "/aprende");
}

export default async function LearnPage() {
  const articles = await getPublishedArticles();
  return <main className={styles.page}>
    {articles.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/aprende#page`,
        url: `${SITE_URL}/aprende`,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: "es",
        publisher: organizationJsonLd,
        mainEntity: { "@type": "ItemList", itemListElement: articles.map((article, index) => ({ "@type": "ListItem", position: index + 1, url: `${SITE_URL}/aprende/${article.slug}`, name: article.titulo })) },
      },
      breadcrumbJsonLd([{ name: "Inicio", path: "/" }, { name: "Aprende", path: "/aprende" }]),
    ] })} />}
    <header className={styles.topbar}>
      <BrandLogo href="/" />
      <nav aria-label="Ginergética"><Link href="/recursos">Biblioteca</Link><Link href="/suscripcion">Planes</Link><Link href="/auth/login">Entrar</Link></nav>
    </header>
    <section className={styles.hero}>
      <p className={styles.eyebrow}>Ginergética / Aprende</p>
      <h1>Aprende a escuchar<br /><em>tu ciclo.</em></h1>
      <p>Lo que la ciencia sabe del ciclo menstrual y lo que las prácticas de autoconocimiento proponen, explicado con claridad y sin promesas.</p>
    </section>
    {articles.length
      ? <ul className={styles.grid}>{articles.map(article => <li key={article.slug}><ArticleCard article={article} /></li>)}</ul>
      : <p className={styles.empty}>Estamos preparando los primeros artículos. Mientras tanto, puedes <Link href="/recursos">explorar la biblioteca</Link>.</p>}
  </main>;
}
