// Solo rutas personales. La biblioteca, la guía y los planes son públicos.
const privateRoots = [
  "/dashboard", "/moonboard", "/ciclo", "/registros", "/setup",
  "/mi-camino", "/bienvenida", "/suscripcion/gestionar", "/admin",
];

export function requiresAccount(path: string) {
  return privateRoots.some(root => path === root || path.startsWith(root + "/"));
}

// Conserva solo los parámetros de navegación que usa la app, nunca credenciales.
export function returnPath(value: string | null): string | null {
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  const url = new URL(value, "https://local.invalid");
  if (url.origin !== "https://local.invalid" || url.pathname.startsWith("//")) return null;
  const library = /^\/recursos(?:\/[a-f0-9-]{36})?$/i.test(url.pathname);
  if (!requiresAccount(url.pathname) && !library && url.pathname !== "/suscripcion") return null;
  const day = url.searchParams.get("dia");
  const search = url.pathname === "/ciclo" && day && /^(?:[1-9]|1\d|2[0-8])$/.test(day) ? "?dia=" + day : "";
  const hash = /^#(?:journey-[a-z-]+|semana-[1-4])$/.test(url.hash) ? url.hash : "";
  return url.pathname + search + hash;
}

export function loginHref(path: string) {
  const next = returnPath(path);
  return next ? "/auth/login?next=" + encodeURIComponent(next) : "/auth/login";
}
