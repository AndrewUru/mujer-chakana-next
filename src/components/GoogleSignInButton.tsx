"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

// Acceso con Google Identity Services: Google entrega un token de identidad en esta misma web,
// así la pantalla de Google muestra ginergetica.com y no el dominio de Supabase.
// El identificador de cliente es público (no es un secreto), como el de PayPal.
export const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  "732472366254-m449nab3n8saecquk7p4kjochcgujrqh.apps.googleusercontent.com";

const GSI_SRC = "https://accounts.google.com/gsi/client";

interface GoogleIdentity {
  accounts: {
    id: {
      initialize(options: Record<string, unknown>): void;
      renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

let loader: Promise<GoogleIdentity> | null = null;

function loadGoogleIdentity(): Promise<GoogleIdentity> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  loader ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GSI_SRC;
    script.async = true;
    script.onload = () => (window.google?.accounts?.id ? resolve(window.google) : reject(new Error("gsi")));
    script.onerror = () => {
      loader = null; // permite reintentar en otra visita a la página
      script.remove();
      reject(new Error("gsi"));
    };
    document.head.appendChild(script);
  });
  return loader;
}

/** Google recibe el hash del nonce; Supabase, el valor original para comprobar que coinciden. */
async function createNonce() {
  const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return { raw, hashed };
}

interface Props {
  /** Recibe el token de identidad de Google y el nonce original. */
  onIdToken: (token: string, nonce: string) => void;
  /** Se muestra mientras carga Google o si no llega a cargar (bloqueadores, sin red). */
  fallback: ReactNode;
  disabled?: boolean;
}

export default function GoogleSignInButton({ onIdToken, fallback, disabled = false }: Props) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onIdToken);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    callbackRef.current = onIdToken;
  }, [onIdToken]);

  useEffect(() => {
    let active = true;
    Promise.all([loadGoogleIdentity(), createNonce()])
      .then(([google, nonce]) => {
        const wrapper = wrapperRef.current;
        const button = buttonRef.current;
        if (!active || !wrapper || !button) return;
        google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          nonce: nonce.hashed,
          context: "signin",
          ux_mode: "popup",
          itp_support: true,
          callback: ({ credential }: { credential?: string }) => {
            if (credential) callbackRef.current(credential, nonce.raw);
          },
        });
        // Google limita el ancho del botón a 400 px.
        const width = Math.round(Math.min(400, Math.max(220, wrapper.getBoundingClientRect().width)));
        google.accounts.id.renderButton(button, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "rectangular",
          text: "continue_with",
          logo_alignment: "center",
          locale: "es",
          width,
        });
        setReady(true);
      })
      .catch(() => {
        // Sin Google Identity Services queda el botón de redirección.
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div ref={wrapperRef} data-google-ready={ready ? "" : undefined}>
      <div
        ref={buttonRef}
        aria-disabled={disabled || undefined}
        style={{
          display: ready ? "flex" : "none",
          justifyContent: "center",
          minHeight: 44,
          opacity: disabled ? 0.6 : 1,
          pointerEvents: disabled ? "none" : undefined,
        }}
      />
      {!ready && fallback}
    </div>
  );
}

/** Botón de respaldo (redirección a Google), común al acceso y al registro. */
export function GoogleRedirectButton({ onClick, disabled, loading }: { onClick: () => void; disabled: boolean; loading: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-busy={loading || undefined}
      data-google-sign-in
      className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-semibold text-stone-800 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : (
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6C44.4 38.03 46.98 31.87 46.98 24.55Z" />
          <path fill="#FBBC05" d="M10.53 28.59A14.41 14.41 0 0 1 9.75 24c0-1.59.27-3.13.78-4.59l-7.98-6.19A23.87 23.87 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
        </svg>
      )}
      <span>{loading ? "Abriendo Google…" : "Continuar con Google"}</span>
    </button>
  );
}
