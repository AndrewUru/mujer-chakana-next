"use client";

import Image from "next/image";
import { loginHref } from "@/lib/accessRoutes";
import { useAccount } from "@/components/SessionGate";
import { HomeLink } from "@/components/AccountLink";
import Link from "next/link";
import { Headphones, BookOpen, Sparkles, CreditCard } from "lucide-react";
import styles from "./suscripcion.module.css";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import PayPalSubscriptionButton from "@/components/PayPalSubscriptionButton";
import BizumPayment from "@/components/BizumPayment";
import { PAYPAL_PLANS, PAYPAL_SDK_URL } from "@/lib/paypalPlans";
import { PAYPAL_ENABLED } from "@/lib/payments";

export default function SuscripcionPage() {
  const router = useRouter();
  const { status, user } = useAccount();
  const userId = user?.id;
  const email = user?.email ?? null;
  const [loading, setLoading] = useState(true);
  const [accountError, setAccountError] = useState(false);
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkFailed, setSdkFailed] = useState(false);
  // null: comprobando. Sin verificación en servidor no se ofrecen los botones de pago.
  const [paymentsReady, setPaymentsReady] = useState<boolean | null>(null);

  useEffect(() => {
    if (status === "checking") return;
    let active = true;
    const fetchUser = async () => {
      setLoading(true);
      setAccountError(false);
      setPaymentsReady(null);
      if (!user) {
        setLoading(false);
        return;
      }

      const { data: perfil, error: profileError } = await supabase
        .from("perfiles")
        .select("tipo_plan, suscripcion_activa, paypal_subscription_id, paypal_status")
        .eq("user_id", user.id)
        .single();

      if (!active) return;
      if (profileError || !perfil) { setAccountError(true); setLoading(false); return; }
      if (PAYPAL_ENABLED) {
        const { data: { session } } = await supabase.auth.getSession();
        const check = await fetch("/api/suscripcion/activar", { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } }).catch(() => null);
        const body = await check?.json().catch(() => null);
        if (!active) return;
        setPaymentsReady(Boolean(check?.ok && body?.configured && body?.eligible));
      }
      // Ya tiene acceso (también si canceló y aún le queda periodo): ver su estado.
      if (perfil.suscripcion_activa || (perfil.paypal_subscription_id && !["CANCELLED", "EXPIRED"].includes(perfil.paypal_status ?? ""))) {
        router.replace("/suscripcion/gestionar");
        return;
      }

      setLoading(false);
    };

    void fetchUser().catch(() => {
      if (active) { setAccountError(true); setLoading(false); }
    });
    return () => { active = false; };
  }, [router, status, user]);

  useEffect(() => {
    if (!PAYPAL_ENABLED || !userId || loading || !paymentsReady) return;
    // Si el script no carga (bloqueador, red, PayPal caído) se avisa en vez de
    // quedarse en "Cargando PayPal..." para siempre.
    const loadPayPalScript = () => new Promise<void>((resolve, reject) => {
      if (window.paypal) { resolve(); return; }
      document.getElementById("paypal-sdk")?.remove(); // un intento anterior fallido
      const script = document.createElement("script");
      script.src = PAYPAL_SDK_URL;
      script.id = "paypal-sdk";
      script.onload = () => (window.paypal ? resolve() : reject());
      script.onerror = () => { script.remove(); reject(); };
      document.body.appendChild(script);
    });

    loadPayPalScript().then(() => setSdkReady(true), () => setSdkFailed(true));
  }, [userId, loading, paymentsReady]);

  const payment = (plan: "mensual" | "anual", amount: string) => {
    if (loading) return <p className={styles.loading} role="status">Comprobando tu cuenta…</p>;
    if (accountError) return <p role="alert">No se pudo verificar tu membresía. Recarga antes de contratar.</p>;
    if (!userId) return <Link href={loginHref("/suscripcion")} className={styles.join}>Entrar para suscribirme</Link>;
    const bizum = <BizumPayment amount={amount} plan={plan} email={email} />;
    if (!PAYPAL_ENABLED) return bizum;
    return (
      <>
        {bizum}
        {sdkReady ? <PayPalSubscriptionButton planId={PAYPAL_PLANS[plan].id} userId={userId} /> : <p className={styles.loading} role="status">{paymentsReady === false ? "PayPal no está disponible en este momento." : sdkFailed ? "No se pudo cargar PayPal. Si usas un bloqueador de anuncios, desactívalo para esta página y recarga." : "Cargando PayPal..."}</p>}
      </>
    );
  };

  return (
    <main className={styles.page}>
      <Image src="/cielo-ui.webp" alt="" fill priority sizes="100vw" className={styles.backdrop} /><div className={styles.veil} aria-hidden="true" />
      <div className={styles.content}>
        <HomeLink className={styles.back} />
        <header className={styles.hero}><p className={styles.eyebrow}>Ginergética / Membresía</p><h1>Dale espacio<br /><em>a tu profundidad.</em></h1><p>Rituales, audios y recursos para acompañar cada vuelta. Elige cómo quieres continuar tu recorrido.</p></header>
        <div className={styles.benefits}><span><BookOpen size={20} /> Rituales en PDF</span><span><Headphones size={20} /> Audios diarios exclusivos</span><span><Sparkles size={20} /> Recursos desbloqueados</span></div>
          <div className={styles.plans}>
            <section className={styles.plan} aria-labelledby="monthly-title"><p className={styles.eyebrow}>Un mes a la vez</p><h2 id="monthly-title">A tu ritmo.</h2><p className={styles.price}>2,99 <span>€ / mes</span></p><p className={styles.description}>Una invitación mensual a observar, sentir y conectar contigo.</p><div className={styles.billing}>Suscripción mensual</div>{payment("mensual", "2,99")}</section>
            <section className={`${styles.plan} ${styles.annual}`} aria-labelledby="annual-title"><span className={styles.badge}>Tu recorrido completo</span><p className={styles.eyebrow}>Un año para ti</p><h2 id="annual-title">Vuelta tras vuelta.</h2><p className={styles.price}>29,99 <span>€ / año</span></p><p className={styles.description}>Un año de acceso para sostener tu práctica y explorar tus ciclos.</p><div className={styles.billing}>Suscripción anual</div>{payment("anual", "29,99")}</section>
          </div>
        {!PAYPAL_ENABLED && <p className={styles.soon}><CreditCard size={16} /> Muy pronto podrás pagar también con <strong>PayPal</strong> y con <strong>tarjeta</strong>.</p>}
        <p className={styles.note}>{PAYPAL_ENABLED ? "Cancela cuando quieras. Pagos con Bizum o PayPal." : "Pago con Bizum. Activamos tu membresía a mano en cuanto recibimos el pago."}</p>
      </div>
    </main>
  );
}
