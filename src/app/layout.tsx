import "./globals.css";
import { CartProvider } from "@/components/shop/CartProvider";
import SessionGate from "@/components/SessionGate";
import Navbar from "@/components/Navbar";
import CookieConsent from "@/components/CookieConsent";
import PresenceTracker from "@/components/PresenceTracker";
import type { Metadata, Viewport } from "next";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo";
import { Cormorant_Garamond, Nunito_Sans } from "next/font/google";
import PageTransition from "@/components/PageTransition";

const bodyFont = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

// Los estilos usan 400–700 y cursiva; sin cargarlos el navegador los sintetiza.
const displayFont = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: "%s | Ginergética" },
  description: SITE_DESCRIPTION,
  formatDetection: { email: false, address: false, telephone: false },
  robots: { index: true, follow: true },
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
  icons: {
    icon: { url: "/favicon.svg", type: "image/svg+xml", sizes: "any" },
    apple: { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#190b17" };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className={`${bodyFont.variable} ${displayFont.variable}`}
    >
      <head>

        {/* PWA / App */}
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Ginergética" />

      </head>
      <body className="relative min-h-screen antialiased">
        <a className="skip-link" href="#main-content">
          Saltar al contenido
        </a>

        {/* Contenido principal */}
        <CartProvider><PageTransition><SessionGate>
          <div className="relative z-20 flex flex-col min-h-screen">
            <div id="main-content" className="app-main flex-1" tabIndex={-1}>
              {children}
            </div>
            <Navbar />
          </div>
        </SessionGate></PageTransition></CartProvider>

        {/* Componentes de terceros */}
        <CookieConsent />
        <PresenceTracker />

      </body>
    </html>
  );
}
