"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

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
    <div ref={wrapperRef}>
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
