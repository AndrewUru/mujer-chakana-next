import type { SupabaseClient } from "@supabase/supabase-js";

/** Adónde va una persona con sesión iniciada: a configurar su perfil o a la bienvenida. */
export type ProfileDestination =
  | { ok: true; path: "/setup" | "/bienvenida" }
  | { ok: false; reason: "sin-sesion" | "sin-perfil" | "error" };

export async function profileDestination(client: SupabaseClient, userId?: string): Promise<ProfileDestination> {
  let id = userId;
  if (!id) {
    const { data: { user }, error } = await client.auth.getUser();
    if (!user) return { ok: false, reason: error && error.name !== "AuthSessionMissingError" ? "error" : "sin-sesion" };
    id = user.id;
  }
  const { data, error } = await client.from("perfiles").select("perfil_completo").eq("user_id", id);
  if (error) return { ok: false, reason: "error" };
  if (!data?.length) return { ok: false, reason: "sin-perfil" };
  return { ok: true, path: data[0].perfil_completo ? "/bienvenida" : "/setup" };
}

/** Mensaje para cuando la sesión existe pero no se puede decidir el destino. */
export function destinationProblem(reason: "sin-sesion" | "sin-perfil" | "error") {
  if (reason === "sin-perfil") return "Tu cuenta todavía no tiene un perfil. Vuelve a intentarlo en unos segundos o contacta con asistencia.";
  if (reason === "sin-sesion") return "La sesión no se completó. Inténtalo de nuevo.";
  return "Tu sesión está iniciada, pero no pudimos cargar tu perfil. Comprueba la conexión y vuelve a intentarlo.";
}

/**
 * Acceso principal: Google entrega un token de identidad en esta web y Supabase lo
 * canjea. Si la cuenta es nueva, Supabase la crea y el trigger crea su perfil.
 */
export async function signInWithGoogleToken(client: SupabaseClient, token: string, nonce: string): Promise<ProfileDestination | { ok: false; reason: "google" }> {
  const { data, error } = await client.auth.signInWithIdToken({ provider: "google", token, nonce });
  if (error || !data.user) return { ok: false, reason: "google" };
  return profileDestination(client, data.user.id);
}

/**
 * Alternativa por redirección cuando Google Identity Services no carga. Vuelve a
 * /auth/login, que comprueba el perfil y envía a setup o bienvenida.
 */
export async function startGoogleRedirect(client: SupabaseClient, origin = window.location.origin) {
  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/login`, queryParams: { prompt: "select_account" } },
  });
  return !error;
}
