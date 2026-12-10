"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useRouter } from "next/navigation";

type SubscriptionActions = {
  subscription: {
    create: (params: { plan_id: string; custom_id: string }) => Promise<string>;
  };
};

type PayPalButtons = {
  render: (container: HTMLElement) => Promise<void>;
  close: () => Promise<void>;
};

declare global {
  interface Window {
    paypal?: {
      Buttons: (options: Record<string, unknown>) => PayPalButtons;
    };
  }
}

// La página /suscripcion carga el SDK de PayPal antes de montar este componente.
export default function PayPalSubscriptionButton({
  planId,
  userId,
}: {
  planId: string;
  userId: string | null;
}) {
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    const node = container.current;
    if (!userId || !node) return;
    if (!window.paypal?.Buttons) {
      setNotice({ error: true, text: "No se pudo cargar PayPal. Recarga la página para intentarlo de nuevo." });
      return;
    }

    const buttons = window.paypal.Buttons({
      style: {
        shape: "rect",
        color: "gold",
        layout: "vertical",
        label: "subscribe",
      },
      async createSubscription(_data: Record<string, unknown>, actions: SubscriptionActions) {
        const { data: { session } } = await supabase.auth.getSession();
        const check = await fetch("/api/suscripcion/activar", { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
        const eligibility = await check.json();
        if (!check.ok || !eligibility.configured || !eligibility.eligible) throw new Error("Ya existe una membresía o no se pudo verificar la facturación. Revisa tu cuenta antes de contratar.");
        // custom_id liga la suscripción a esta cuenta: el servidor y el
        // webhook lo comprueban antes de activar nada.
        return actions.subscription.create({
          plan_id: planId,
          custom_id: userId,
        });
      },
      async onApprove(data: { subscriptionID: string }) {
        setNotice({ text: "Verificando tu suscripción con PayPal…" });
        try {
          const { data: { session } } = await supabase.auth.getSession();
          const response = await fetch("/api/suscripcion/activar", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session?.access_token ?? ""}`,
            },
            body: JSON.stringify({ subscriptionID: data.subscriptionID }),
          });
          if (!response.ok) {
            const body = await response.json().catch(() => null);
            throw new Error(body?.error || "No se pudo activar la suscripción.");
          }
          setNotice({ text: "Tu suscripción está activa. Entrando en tu espacio…" });
          router.push("/dashboard");
        } catch (error) {
          setNotice({
            error: true,
            text: `${error instanceof Error ? error.message : "No se pudo activar la suscripción."} Tu pago quedó registrado en PayPal (referencia ${data.subscriptionID}); si el acceso no se activa en unos minutos, escríbenos con esa referencia.`,
          });
        }
      },
      onError() {
        setNotice({ error: true, text: "PayPal no pudo completar el pago. No se ha realizado ningún cobro." });
      },
    });

    node.innerHTML = "";
    buttons.render(node).catch(() => {
      // Al desmontar antes de terminar de pintar, PayPal rechaza el render: no es un error.
      if (node.isConnected) setNotice({ error: true, text: "No se pudieron mostrar los botones de PayPal. Recarga la página." });
    });
    return () => { void buttons.close().catch(() => {}); };
  }, [planId, userId, router]);

  return (
    <div className="my-4">
      <div ref={container} />
      {notice && (
        <p role={notice.error ? "alert" : "status"} style={{ marginTop: 12, fontSize: 14, lineHeight: 1.5 }}>
          {notice.text}
        </p>
      )}
    </div>
  );
}
