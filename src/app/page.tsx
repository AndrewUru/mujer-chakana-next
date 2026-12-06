import HomeContent from "./home-content";
import { jsonLd, organizationJsonLd, publicMetadata, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo";

// La plantilla "%s | Ginergética" del layout no se aplica a la portada: el título lleva la marca explícita.
export const metadata = { ...publicMetadata("Ciclo lunar y autoconocimiento femenino", SITE_DESCRIPTION, "/"), title: { absolute: `${SITE_NAME}: ciclo lunar y autoconocimiento femenino` } };

export default function HomePage() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: "es",
      publisher: organizationJsonLd,
    })} />
    <HomeContent />
  </>;
}
