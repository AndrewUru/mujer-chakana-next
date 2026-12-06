import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import BrandLogo from "@/components/ui/BrandLogo";
import { ArticleBody, articleHeadings } from "@/lib/articles/markdown";
import { getPublishedArticle, getPublishedArticles } from "@/lib/articles/public";
import { formatArticleDate, readingMinutes } from "@/lib/articles/types";
import { breadcrumbJsonLd, jsonLd, organizationJsonLd, publicMetadata, SITE_URL } from "@/lib/seo";
import ArticleCard from "../article-card";
import styles from "../aprende.module.css";

type Props = { params: Promise<{ slug: string }> };

// Literal: Next no admite aquí una constante importada. Igual que ARTICLES_REVALIDATE.
export const revalidate = 300;
// Se generan al visitarse por primera vez y se regeneran cada 5 minutos.
export function generateStaticParams() { return []; }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await getPublishedArticle((await params).slug);
  if (!article) return { title: "Artículo no encontrado" };
  return publicMetadata(article.titulo, article.descripcion, `/aprende/${article.slug}`, {
    publishedTime: article.publicado_at,
    modifiedTime: article.actualizado_at,
    author: article.autora,
    image: article.portada_url ? { url: article.portada_url, alt: article.portada_alt } : null,
  });
}

export default async function ArticlePage({ params }: Props) {
  const article = await getPublishedArticle((await params).slug);
  if (!article) notFound();

  const url = `${SITE_URL}/aprende/${article.slug}`;
  const headings = articleHeadings(article.cuerpo);
  const updated = article.actualizado_at.slice(0, 10) > article.publicado_at.slice(0, 10);
  const others = (await getPublishedArticles()).filter(item => item.slug !== article.slug);
  const related = [...others.filter(item => article.categoria && item.categoria === article.categoria), ...others.filter(item => !article.categoria || item.categoria !== article.categoria)].slice(0, 3);
  const crumbs = [{ name: "Inicio", path: "/" }, { name: "Aprende", path: "/aprende" }, { name: article.titulo, path: `/aprende/${article.slug}` }];

  return <main className={styles.page}>
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#article`,
        mainEntityOfPage: url,
        headline: article.titulo,
        description: article.descripcion,
        inLanguage: "es",
        datePublished: article.publicado_at,
        dateModified: article.actualizado_at,
        wordCount: article.cuerpo.split(/\s+/).filter(Boolean).length,
        ...(article.categoria ? { articleSection: article.categoria } : {}),
        image: article.portada_url ? [article.portada_url] : [`${SITE_URL}/og-image.jpg`],
        author: { "@type": "Person", name: article.autora, ...(article.autora_url ? { url: article.autora_url } : {}) },
        publisher: organizationJsonLd,
      },
      breadcrumbJsonLd(crumbs),
    ] })} />

    <header className={styles.topbar}>
      <BrandLogo href="/" />
      <nav aria-label="Ginergética"><Link href="/aprende">Aprende</Link><Link href="/recursos">Biblioteca</Link><Link href="/auth/login">Entrar</Link></nav>
    </header>

    <article className={styles.article}>
      <nav aria-label="Ruta de navegación"><ol className={styles.breadcrumb}><li><Link href="/">Inicio</Link></li><li><Link href="/aprende">Aprende</Link></li>{article.categoria && <li>{article.categoria}</li>}</ol></nav>

      <header className={styles.header}>
        {article.categoria && <p className={styles.eyebrow}>{article.categoria}</p>}
        <h1>{article.titulo}</h1>
        {article.descripcion && <p className={styles.lead}>{article.descripcion}</p>}
        <p className={styles.byline}>
          <span>Por {article.autora_url ? <a href={article.autora_url} target="_blank" rel="noopener noreferrer author"><strong>{article.autora}</strong></a> : <strong>{article.autora}</strong>}</span>
          <span>Publicado el <time dateTime={article.publicado_at}>{formatArticleDate(article.publicado_at)}</time></span>
          {updated && <span>Actualizado el <time dateTime={article.actualizado_at}>{formatArticleDate(article.actualizado_at)}</time></span>}
          <span>{readingMinutes(article.cuerpo)} min de lectura</span>
        </p>
      </header>

      {article.portada_url && <Image className={styles.cover} src={article.portada_url} alt={article.portada_alt} width={1200} height={675} priority unoptimized />}

      {headings.length >= 3 && <nav className={styles.toc} aria-labelledby="toc-title">
        <p id="toc-title" className={styles.eyebrow}>En este artículo</p>
        <ol>{headings.map(heading => <li key={heading.id}><a href={`#${heading.id}`}>{heading.text}</a></li>)}</ol>
      </nav>}

      <div className={styles.body}><ArticleBody markdown={article.cuerpo} /></div>

      <p className={styles.disclaimer}>Este artículo es divulgativo y no sustituye la consulta con un profesional sanitario. Si algo de tu ciclo te preocupa (dolor intenso, sangrados muy abundantes o cambios bruscos), consulta con tu médica o ginecóloga.</p>

      <aside className={styles.cta} aria-labelledby="cta-title">
        <p className={styles.eyebrow}>Ginergética</p>
        <h2 id="cta-title">Lleva tu ciclo y la luna en un mismo lugar.</h2>
        <p>Registra tu ciclo y tus emociones, sigue las fases de la luna en tu Moonboard y descubre audios, rituales y guías para acompañar cada etapa. Crear tu espacio es gratis.</p>
        <div className={styles.ctaActions}>
          <Link className={styles.primary} href="/auth/register">Crear mi espacio <ArrowRight size={16} aria-hidden="true" /></Link>
          <Link className={styles.secondary} href="/suscripcion">Ver la membresía</Link>
        </div>
      </aside>
    </article>

    {related.length > 0 && <section className={`${styles.article} ${styles.related}`} aria-labelledby="related-title">
      <h2 id="related-title">Sigue leyendo</h2>
      <ul className={styles.grid}>{related.map(item => <li key={item.slug}><ArticleCard article={item} headingLevel={3} /></li>)}</ul>
    </section>}
  </main>;
}
