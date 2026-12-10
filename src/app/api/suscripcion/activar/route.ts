import { NextResponse } from "next/server";
import { AdminAuthError, requireUser } from "@/lib/supabaseAdmin";
import { getSubscription, isPayPalConfigured, isSubscriptionId, PayPalError } from "@/lib/paypal";
import { planTypeFromId } from "@/lib/paypalPlans";

import { canStartCheckout, readMembership, syncBilling } from "@/lib/membershipServer";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// La página de suscripción lo consulta antes de mostrar los botones de pago:
// sin verificación en servidor no se debe poder pagar.
export async function GET(request: Request) {
  try {
    const { admin, user } = await requireUser(request);
    const profile = await readMembership(admin, user.id);
    return json({ configured: isPayPalConfigured(), eligible: await canStartCheckout(profile) });
  } catch (error) {
    if (error instanceof AdminAuthError) return json({ error: error.message }, error.status);
    return json({ error: "No se pudo verificar tu membresía." }, 503);
  }
}

// Activa la suscripción solo si PayPal confirma que existe, está en vigor,
// es de uno de nuestros planes y la creó esta misma usuaria.
export async function POST(request: Request) {
  try {
    const { admin, user } = await requireUser(request);
    const body = await request.json().catch(() => null);
    const subscriptionId: unknown = body?.subscriptionID;
    if (!isSubscriptionId(subscriptionId)) return json({ error: "Identificador de suscripción no válido." }, 400);

    const subscription = await getSubscription(subscriptionId);
    if (!subscription) return json({ error: "PayPal no reconoce esa suscripción." }, 400);

    const plan = planTypeFromId(subscription.plan_id);
    if (!plan) return json({ error: "La suscripción no corresponde a un plan de Ginergética." }, 400);
    if (subscription.custom_id !== user.id) return json({ error: "Esa suscripción pertenece a otra cuenta." }, 403);
    if (subscription.status !== "ACTIVE") {
      return json({ error: "PayPal todavía no ha confirmado el pago. Inténtalo de nuevo en unos minutos." }, 409);
    }

    let profile = await readMembership(admin, user.id);
    if (profile.paypal_subscription_id !== subscription.id) {
      if (!(await canStartCheckout(profile))) return json({ error: "Ya existe un acceso o una suscripción vigente. Revisa tu membresía antes de contratar." }, 409);
      if (profile.paypal_subscription_id) {
        const previous = await getSubscription(profile.paypal_subscription_id);
        if (!previous) return json({ error: "No se pudo verificar la suscripción anterior." }, 409);
        profile = await syncBilling(admin, profile, previous);
      }
    }
    await syncBilling(admin, profile, subscription, profile.paypal_subscription_id !== subscription.id);

    return json({ ok: true, plan });
  } catch (error) {
    if (error instanceof AdminAuthError || error instanceof PayPalError) return json({ error: error.message }, error.status);
    console.error("Activar suscripción:", error);
    return json({ error: "No se pudo activar la suscripción. Inténtalo de nuevo." }, 500);
  }
}
