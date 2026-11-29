"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
export default function DiaryDownload() {
  const [resourceId, setResourceId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  useEffect(() => { let active = true; supabase.from("recursos").select("*").eq("activo", true).then(({ data }) => { const resource = data?.find(item => item.uso === "diario") ?? data?.find(item => /diario/i.test(item.titulo) && item.tipo.toLowerCase() === "pdf"); if (active) { setResourceId(resource?.id ?? null); setPending(resource?.archivo_disponible === false); } }); return () => { active = false; }; }, []);
  return <Link href={resourceId ? `/recursos/${resourceId}` : "/recursos?q=Diario&formato=pdf"}>{pending ? "Diario imprimible · en preparación" : "Diario y mandala imprimible ↗"}</Link>;
}
