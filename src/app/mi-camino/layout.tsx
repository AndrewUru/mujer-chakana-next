import { privateMetadata } from "@/lib/seo";

// Muestra la selección personal de cada cuenta: no se indexa.
export const metadata = { ...privateMetadata, title: "Mi Camino" };

export default function Layout({ children }: { children: React.ReactNode }) { return children; }
