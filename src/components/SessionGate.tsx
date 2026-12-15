"use client";

import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { MoonStar } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getVerifiedUser } from "@/lib/authFlow";
import { loginHref, requiresAccount } from "@/lib/accessRoutes";
import styles from "./SessionGate.module.css";

type SessionState =
  | { status: "checking" | "guest" | "signedOut" | "error"; user: null }
  | { status: "member"; user: User };

const checking: SessionState = { status: "checking", user: null };
const guest: SessionState = { status: "guest", user: null };
const SessionContext = createContext<SessionState>(checking);
export const useAccount = () => useContext(SessionContext);

export function useVerifiedUser() {
  const { user } = useAccount();
  if (!user) throw new Error("Se requiere una sesión verificada.");
  return user;
}

// La sesión de Supabase vive en el navegador. El primer render de cualquier
// ruta personal, incluido el HTML inicial, solo contiene la espera.
export default function SessionGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const required = requiresAccount(pathname);
  const personalContent = required || pathname.startsWith("/recursos") || pathname === "/suscripcion";
  const [session, setSession] = useState<SessionState>(checking);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let version = 0;
    let account: string | undefined;

    function clear() {
      version++;
      account = undefined;
      setSession(previous => previous.user ? { status: "signedOut", user: null } : guest);
    }

    async function check() {
      const current = ++version;
      try {
        const { user, error } = await getVerifiedUser(supabase);
        if (!active || current !== version) return;
        if (error && error.name !== "AuthSessionMissingError") throw error;
        account = user?.id;
        setSession(user ? { status: "member", user } : guest);
      } catch {
        if (active && current === version) setSession({ status: "error", user: null });
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (!active || event === "INITIAL_SESSION") return;
      if (event === "SIGNED_OUT") {
        clear();
      } else if (next && next.user.id !== account) {
        // No llamar a Supabase desde dentro de su propio bloqueo de sesión.
        account = next.user.id;
        setSession(checking);
        queueMicrotask(() => { if (active && account === next.user.id) void check(); });
      }
    });

    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setSession(checking);
      void check();
    }
    function hide(event: PageTransitionEvent) {
      if (event.persisted) {
        version++;
        flushSync(() => setSession(checking));
      }
    }

    void check();
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    return () => {
      active = false;
      subscription.unsubscribe();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
    };
  }, [attempt]);

  useEffect(() => {
    if (session.status === "signedOut") {
      if (required) router.replace(pathname === "/dashboard" ? "/" : "/auth/login");
      else setSession(guest);
    } else if (required && session.status === "guest") {
      router.replace(loginHref(pathname + window.location.search + window.location.hash));
    } else if (pathname === "/" && session.status === "member") {
      router.replace("/dashboard");
    }
  }, [pathname, required, router, session.status]);

  if (required && !session.user) {
    return (
      <main className={styles.wait}>
        <MoonStar size={30} aria-hidden="true" />
        {session.status === "error" ? (
          <>
            <p role="alert">No pudimos comprobar tu sesión. Revisa tu conexión.</p>
            <button type="button" onClick={() => { setSession(checking); setAttempt(n => n + 1); }}>Reintentar</button>
            <Link href="/">Volver al inicio</Link>
          </>
        ) : (
          <p role="status">{session.status === "signedOut" ? "Sesión cerrada" : session.status === "guest" ? "Abriendo el acceso…" : "Comprobando tu sesión…"}</p>
        )}
      </main>
    );
  }

  return (
    <SessionContext.Provider value={session}>
      <Fragment key={personalContent ? session.user?.id : "public"}>{children}</Fragment>
    </SessionContext.Provider>
  );
}
