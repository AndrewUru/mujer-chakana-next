"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getVerifiedUser } from "@/lib/authFlow";
import { billingAllowsManual } from "@/lib/membership";
import { PAYPAL_ENABLED } from "@/lib/payments";
import { Database } from "@/types/supabase";
import base from "../suscripcion.module.css";
import styles from "./gestionar.module.css";

type Perfil = Database["public"]["Tables"]["perfiles"]["Row"];

const PLANS: Record<string, { name: string; price: string; label: string }> = {
  mensual: { name: "A tu ritmo.", price: "2,99 € / mes", label: "Mensual" },
  anual: { name: "Vuelta tras vuelta.", price: "29,99 € / año", label: "Anual" },
};

const formatDate = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });

export default function GestionarSuscripcionPage() {
  const router = useRouter();
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  const load = useCallback(async () => {
    setState("loading");
    const { user, error: authError } = await getVerifiedUser(supabase);
    if (!user) {
      if (authError) { setState("error"); return; }
      router.replace("/auth/login");
      return;
    }
    const { data, error } = await supabase.from("perfiles").select("*").eq("user_id", user.id).maybeSingle<Perfil>();
    if (error || !data) { setState("error"); return; }
    setPerfil(data);
    setState("ready");
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  const active = Boolean(perfil?.suscripcion_activa);
  const renews = Boolean(perfil?.paypal_subscription_id && !billingAllowsManual(perfil.paypal_status));
  const endsOn = active ? perfil?.fecha_expiracion ?? null : null;
  const manual = Boolean(active && (perfil?.membership_manual || !perfil?.paypal_subscription_id));
  const plan = perfil?.tipo_plan ? PLANS[perfil.tipo_plan] : undefined;

  async function cancel() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.replace("/auth/login"); return; }

    // El servidor cancela también en PayPal cuando la suscripción se creó desde la app.
    setCancelling(true);
    setNotice(null);
    const response = await fetch("/api/suscripcion/cancelar", {
      method: "POST",
      headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: true }),
    }).catch(() => null);
    const body = await response?.json().catch(() => null);
    setCancelling(false);
    setConfirming(false);

    if (!response?.ok) {
      setNotice({ error: true, text: body?.error || "No se pudo cancelar la suscripción. Inténtalo de nuevo." });
      return;
    }
    if (body.profile) setPerfil(prev => prev ? { ...prev, ...body.profile } : prev);
    setNotice({ text: "PayPal ha confirmado el fin de la renovación. El acceso disponible se muestra en tu membresía." });
  }

  return (
    <main className={`${base.page} ${styles.page}`}>
      <Image src="/cielo-ui.webp" alt="" fill priority sizes="100vw" className={base.backdrop} /><div className={base.veil} aria-hidden="true" />
      <div className={base.content}>
        <Link href="/dashboard" className={base.back}><ArrowLeft size={15} /> Volver a mi espacio</Link>
        <header className={base.hero}>
          <p className={base.eyebrow}>Ginergética / Membresía</p>
          <h1>Tu <em>membresía.</em></h1>
        </header>

        {state === "loading" && <p className={base.loading} role="status">Cargando tu membresía…</p>}

        {state === "error" && (
          <section className={styles.card}>
            <p className={styles.notice} data-error="true" role="alert">No pudimos cargar tu membresía. Comprueba la conexión y vuelve a intentarlo.</p>
            <div className={styles.actions}><button className={styles.secondary} onClick={() => void load()}>Reintentar</button></div>
          </section>
        )}

        {state === "ready" && perfil && (
          <section className={styles.card} aria-labelledby="plan-title">
            <p className={base.eyebrow}>{active ? "Tu plan" : "Sin membresía activa"}</p>
            <h2 id="plan-title">{active ? plan?.name ?? "Membresía activa." : "Acceso gratuito."}</h2>
            {active && plan && !manual && <p className={styles.price}>{plan.price}</p>}

            <p className={styles.status} data-state={!active ? "inactive" : endsOn ? "ending" : "active"}>
              {!active ? "Inactiva" : "Activa"}
            </p>

            {active && (
              <dl className={styles.details}>
                {plan && <div><dt>Plan</dt><dd>{plan.label}</dd></div>}
                {renews && !manual && perfil.fecha_expiracion && <div><dt>Próxima renovación</dt><dd>{formatDate(perfil.fecha_expiracion)}</dd></div>}
                {endsOn && <div><dt>Acceso hasta</dt><dd>{formatDate(endsOn)}</dd></div>}
                {renews && <div><dt>Pago</dt><dd>PayPal</dd></div>}
                {manual && <div><dt>Origen</dt><dd>Activada por el equipo</dd></div>}
              </dl>
            )}

            {notice && <p className={styles.notice} data-error={notice.error ? "true" : undefined} role={notice.error ? "alert" : "status"}>{notice.text}</p>}

            {!active && <p className={styles.text}>Puedes ver el arquetipo de cada día gratis. Con la membresía se abren los audios, los rituales y todos los recursos.</p>}
            {endsOn && !renews && <p className={styles.text}>Tu acceso está disponible hasta la fecha indicada. Cuando termine tu acceso podrás volver a suscribirte cuando quieras.</p>}

            {confirming ? (
              <div className={styles.confirm} role="group" aria-label="Confirmar cancelación">
                <p>{renews
                  ? "¿Cancelar la renovación? No habrá más cobros y conservarás el acceso hasta el final del periodo que ya has pagado."
                  : "¿Cancelar tu suscripción? Perderás el acceso al contenido de la membresía."}</p>
                <div className={styles.actions}>
                  <button className={styles.primary} onClick={() => void cancel()} disabled={cancelling} autoFocus>{cancelling ? "Cancelando…" : "Sí, cancelar"}</button>
                  <button className={styles.secondary} onClick={() => setConfirming(false)} disabled={cancelling}>Mantener mi plan</button>
                </div>
              </div>
            ) : (
              <div className={styles.actions}>
                {renews ? <>
                  <a href="https://www.paypal.com/myaccount/autopay/" target="_blank" rel="noopener noreferrer" className={styles.secondary}>Gestionar en PayPal <ArrowUpRight size={15} /></a>
                  <button className={styles.secondary} onClick={() => { setNotice(null); setConfirming(true); }}>Cancelar renovación</button>
                </> : !active ? <Link href="/suscripcion" className={styles.primary}>Ver planes</Link> : manual ? <p>Tu acceso lo gestiona el equipo. Contacta para solicitar cambios.</p> : null}
              </div>
            )}
          </section>
        )}

        {state === "ready" && <p className={styles.help}>Consulta las <Link href="/condiciones">condiciones de la membresía</Link>. {PAYPAL_ENABLED ? "Los pagos se procesan con Bizum o PayPal." : "Los pagos se realizan por Bizum; muy pronto también con PayPal y tarjeta."}</p>}
      </div>
    </main>
  );
}
