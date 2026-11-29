import Link from "next/link";
import { realmHref, resourceMatchesRealm, type Realm } from "@/lib/experience";
export interface RealmResource { id: string; titulo: string; tipo: string; elemento?: string; reinos?: string[]; uso?: string; }
export function resourceHref(resources: RealmResource[], realm: Realm, kind: "pdf" | "audio") {
  const usage = kind === "pdf" ? "guia_reino" : "audio_semanal";
  const item = resources.find(resource => resource.tipo.toLowerCase() === kind && resource.uso === usage && resourceMatchesRealm(resource, realm))
    ?? (kind === "pdf" ? resources.find(resource => resource.tipo.toLowerCase() === kind && resourceMatchesRealm(resource, realm) && /reino/i.test(resource.titulo)) : undefined);
  return item ? `/recursos/${item.id}` : realmHref(realm, kind);
}
export default function RealmResourceLinks({ resources, realm }: { resources: RealmResource[]; realm: Realm }) {
  return <div><Link href={resourceHref(resources, realm, "pdf")}>Guía del Reino {realm} ↗</Link>{" · "}<Link href={resourceHref(resources, realm, "audio")}>Audio de esta semana ↗</Link></div>;
}
