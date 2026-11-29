import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultPreferences, type ExperiencePreferences } from "./experience";

/** Legacy installations can read their existing journey until migration is deployed. */
export async function loadExperience(client: SupabaseClient, userId: string, legacyStart: string | null) {
  const { data, error } = await client.from("preferencias_ciclicas").select("*").eq("user_id", userId).maybeSingle();
  if (error && !["42P01", "PGRST205"].includes(error.code)) throw error;
  return { preferences: { ...defaultPreferences(legacyStart), ...data } as ExperiencePreferences, available: !error };
}
