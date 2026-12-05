import { NextResponse } from "next/server";
import { AdminAuthError, requireUser } from "@/lib/supabaseAdmin";
import { experienceAt } from "@/lib/experience";
import { loadExperience } from "@/lib/experience-store";
import { protectedMediaPath, SIGNED_URL_SECONDS } from "@/lib/protectedMediaPath";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// El arquetipo del día es gratuito para todas. Sus audios y rituales están en un
// bucket privado que solo firman las suscriptoras, así que el servidor calcula
// el día de la usuaria y firma únicamente los archivos de ese día.
export async function GET(request: Request) {
  try {
    const { admin, user } = await requireUser(request);
    const { data: profile, error: profileError } = await admin
      .from("perfiles").select("fecha_inicio").eq("user_id", user.id).maybeSingle();
    if (profileError) throw profileError;

    const { preferences } = await loadExperience(admin, user.id, profile?.fecha_inicio ?? null);
    const day = experienceAt(preferences).activeDay;
    if (!day) return json({ day: null });

    const { data: archetype, error } = await admin
      .from("mujer_chakana").select("audio_url, ritual_pdf").eq("dia_ciclo", day).maybeSingle();
    if (error) throw error;

    async function sign(url: string | null | undefined) {
      const target = protectedMediaPath(url);
      if (!target) return url ?? null;
      const { data } = await admin.storage.from(target.bucket).createSignedUrl(target.path, SIGNED_URL_SECONDS);
      return data?.signedUrl ?? url ?? null;
    }
    const [audio_url, ritual_pdf] = await Promise.all([sign(archetype?.audio_url), sign(archetype?.ritual_pdf)]);
    return json({ day, audio_url, ritual_pdf });
  } catch (error) {
    if (error instanceof AdminAuthError) return json({ error: error.message }, error.status);
    console.error("Arquetipo del día:", error);
    return json({ error: "No se pudo preparar el arquetipo del día." }, 500);
  }
}
