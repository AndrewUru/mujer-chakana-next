import { getPublicResources } from "@/lib/public-resources";
import { getPublishedArticles } from "@/lib/articles/public";
import LibraryContent from "./library-content";

export const dynamic = "force-dynamic";

export default async function RecursosPage() {
  // Si los artículos fallan, la biblioteca se sirve igual, solo sin el enlace a Aprende.
  const [resources, articles] = await Promise.all([getPublicResources(), getPublishedArticles().catch(() => [])]);
  return <LibraryContent initialResources={resources} hasArticles={articles.length > 0} />;
}
