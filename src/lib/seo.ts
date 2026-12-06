import type { Metadata } from "next";

export const SITE_URL = "https://www.ginergetica.com";
export const SITE_NAME = "Ginergética";
export const SITE_DESCRIPTION = "Registra tu ciclo y tus emociones, explora tu calendario lunar y descubre audios, rituales y guías de autoconocimiento femenino con Ginergética.";
// JPG de 1200x630: WebP no se previsualiza en todas las redes y apps de mensajería.
const socialImage = { url: `${SITE_URL}/og-image.jpg`, width: 1200, height: 630, alt: "Ginergética: ciclo lunar y autoconocimiento femenino" };

export function publicMetadata(title: string, description: string, path: string): Metadata {
  const url = new URL(path, SITE_URL).href;
  const fullTitle = `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", locale: "es_ES", siteName: SITE_NAME, url, title: fullTitle, description, images: [socialImage] },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [socialImage] },
    robots: { index: true, follow: true },
  };
}

export const privateMetadata: Metadata = {
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  alternates: { canonical: null },
};

export const publicPages = [
  "/", "/manual", "/recursos", "/suscripcion",
  "/maiku", "/maiku/agua", "/maiku/tierra", "/maiku/fuego", "/maiku/aire", "/red-rubi", "/guias",
  "/privacidad", "/condiciones",
] as const;

export const organizationJsonLd = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png`, width: 1024, height: 1024 },
};

// Serializa datos estructurados sin permitir que un "<" cierre la etiqueta <script>.
export const jsonLd = (data: object) => ({ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") });
