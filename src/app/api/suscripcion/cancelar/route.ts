import { NextResponse } from "next/server";
import { AdminAuthError, requireUser } from "@/lib/supabaseAdmin";
import { cancelSubscription, getSubscription, PayPalError } from "@/lib/paypal";
import { planTypeFromId } from "@/lib/paypalPlans";
import { INACTIVE, paidUntil, today } from "@/lib/subscriptionAccess";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// Cancela la renovación en PayPal. El acceso se mantiene hasta el final del
// periodo ya pagado; la tarea diaria /api/cron/suscripciones lo cierra después.
export async function POST(request: Request) {
  try {
    const { admin, user } = await requireUser(request);
    const { data: profile, error: profileError } = await admin
      .from("perfiles")
      .select("paypal_subscription_id, fecha_expiracion")
      .eq("user_id", user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return json({ error: "No encontramos tu perfil." }, 404);

    const subscriptionId = profile.paypal_subscription_id as string | null;
    let accessUntil: string | null = null;
    if (subscriptionId) {
      // Se consulta antes de cancelar: después PayPal ya no indica el próximo cobro.
      const subscription = await getSubscription(subscriptionId);
      if (subscription) accessUntil = paidUntil(subscription, planTypeFromId(subscription.plan_id), profile.fecha_expiracion);
      await cancelSubscription(subscriptionId, "Cancelada por la usuaria desde Ginergética");
    }

    const keepsAccess = Boolean(accessUntil && accessUntil >= today());
    const { error } = await admin
      .from("perfiles")
      .update(keepsAccess ? { paypal_subscription_id: null, fecha_expiracion: accessUntil } : INACTIVE)
      .eq("user_id", user.id);
    if (error) throw error;

    return json({ ok: true, cancelledInPayPal: Boolean(subscriptionId), accessUntil: keepsAccess ? accessUntil : null });
  } catch (error) {
    if (error instanceof AdminAuthError || error instanceof PayPalError) return json({ error: error.message }, error.status);
    console.error("Cancelar suscripción:", error);
    return json({ error: "No se pudo cancelar la suscripción. Inténtalo de nuevo." }, 500);
  }
}
