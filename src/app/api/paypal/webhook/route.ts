import { NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabaseAdmin";
import { getSubscription, isSubscriptionId, verifyWebhook } from "@/lib/paypal";
import { readMembership, syncBilling } from "@/lib/membershipServer";
import { billingAllowsManual, UUID } from "@/lib/membership";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const rawBody = await request.text();
  try {
    if (!(await verifyWebhook(request.headers, rawBody))) return NextResponse.json({ error: "Firma no válida." }, { status: 400 });
    const event = JSON.parse(rawBody) as { event_type?: string; resource?: { id?: string; billing_agreement_id?: string } };
    const id = event.event_type?.startsWith("BILLING.SUBSCRIPTION.") ? event.resource?.id : event.event_type === "PAYMENT.SALE.COMPLETED" ? event.resource?.billing_agreement_id : null;
    if (!isSubscriptionId(id)) return NextResponse.json({ ok: true, ignored: true });
    // Events can arrive out of order. Always read current PayPal state.
    const subscription = await getSubscription(id);
    if (!subscription) throw new Error("PayPal subscription unavailable");
    const admin = serviceClient();
    const { data: linked, error } = await admin.from("perfiles").select("user_id").eq("paypal_subscription_id", id).maybeSingle();
    if (error) throw error;
    const userId = linked?.user_id ?? subscription.custom_id;
    if (!userId || !UUID.test(userId)) return NextResponse.json({ ok: true, ignored: true });
    const profile = await readMembership(admin, userId);
    // Historical terminal subscriptions may continue sending retries after a new contract.
    if (profile.paypal_subscription_id && profile.paypal_subscription_id !== id && billingAllowsManual(subscription.status)) {
      return NextResponse.json({ ok: true, ignored: true });
    }
    await syncBilling(admin, profile, subscription);
    return NextResponse.json({ ok: true });
  } catch {
    console.error("PayPal webhook: no se pudo sincronizar la membresía.");
    return NextResponse.json({ error: "No se pudo procesar el aviso." }, { status: 500 });
  }
}
