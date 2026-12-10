import { NextResponse } from "next/server";
import { AdminAuthError, requireUser } from "@/lib/supabaseAdmin";
import { cancelSubscription, getSubscription, PayPalError } from "@/lib/paypal";
import { readMembership, syncBilling } from "@/lib/membershipServer";
import { billingAllowsManual } from "@/lib/membership";
import { paidUntil } from "@/lib/subscriptionAccess";
import { planTypeFromId } from "@/lib/paypalPlans";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
// Separate, explicitly confirmed user flow. Administrative editing never calls it.
export async function POST(request: Request) {
  try {
    const { admin, user } = await requireUser(request);
    const body = await request.json().catch(() => null);
    if (body?.confirm !== true) return json({ error: "Confirma la cancelación de la renovación." }, 400);
    const profile = await readMembership(admin, user.id);
    if (!profile.paypal_subscription_id) return json({ error: "Esta membresía la gestiona el equipo. Contacta para modificarla." }, 409);
    const subscription = await getSubscription(profile.paypal_subscription_id);
    if (!subscription) return json({ error: "No se pudo verificar la facturación en PayPal." }, 409);
    const accessUntil = paidUntil(subscription, planTypeFromId(subscription.plan_id), profile.membership_manual ? null : profile.fecha_expiracion);
    if (!billingAllowsManual(subscription.status)) await cancelSubscription(subscription.id, "Cancelada explícitamente por la usuaria desde Ginergética");
    const verified = await getSubscription(subscription.id);
    if (!verified || !billingAllowsManual(verified.status)) return json({ error: "PayPal aún no confirma la cancelación. Vuelve a consultar tu membresía." }, 409);
    const latest = await readMembership(admin, user.id);
    const storedUntil = [latest.fecha_expiracion, accessUntil].filter((date): date is string => Boolean(date)).sort().at(-1) ?? null;
    const profileAfter = await syncBilling(admin, { ...latest, fecha_expiracion: latest.membership_manual ? latest.fecha_expiracion : storedUntil }, verified);
    return json({ ok: true, cancelledInPayPal: true, accessUntil: profileAfter.fecha_expiracion, profile: profileAfter });
  } catch (error) {
    if (error instanceof AdminAuthError || error instanceof PayPalError) return json({ error: error.message }, error.status);
    return json({ error: "No se pudo sincronizar la cancelación. Consulta tu estado antes de reintentar." }, 500);
  }
}
