import Link from "next/link";
import { formatArticleDate, readingMinutes, type PublicArticle } from "@/lib/articles/types";
import styles from "./aprende.module.css";

export default function ArticleCard({ article, headingLevel = 2 }: { article: PublicArticle; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return <Link className={styles.card} href={`/aprende/${article.slug}`}>
    {article.categoria && <span className={styles.eyebrow}>{article.categoria}</span>}
    <Heading>{article.titulo}</Heading>
    {article.descripcion && <p>{article.descripcion}</p>}
    <small>{article.autora} · {formatArticleDate(article.publicado_at)} · {readingMinutes(article.cuerpo)} min de lectura</small>
  </Link>;
}
