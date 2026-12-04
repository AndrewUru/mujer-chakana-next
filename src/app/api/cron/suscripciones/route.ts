import { NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabaseAdmin";
import { getSubscription, nextBillingDate } from "@/lib/paypal";
import { INACTIVE, today } from "@/lib/subscriptionAccess";

export const dynamic = "force-dynamic";

// Vercel Cron (vercel.json) la llama a diario con `Authorization: Bearer $CRON_SECRET`.
// Cierra los accesos cuyo periodo pagado ha terminado. Las cuentas sin
// fecha_expiracion (acceso concedido a mano) no se tocan.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Falta CRON_SECRET en el servidor." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  try {
    const admin = serviceClient();
    const { data: expired, error } = await admin
      .from("perfiles")
      .select("user_id, paypal_subscription_id")
      .eq("suscripcion_activa", true)
      .not("fecha_expiracion", "is", null)
      .lt("fecha_expiracion", today());
    if (error) throw error;

    let closed = 0, renewed = 0, failed = 0;
    for (const profile of expired ?? []) {
      try {
        // Con suscripción en PayPal, la fecha guardada puede ser de antes de la
        // última renovación: si PayPal la mantiene activa, solo se actualiza.
        const subscription = profile.paypal_subscription_id ? await getSubscription(profile.paypal_subscription_id) : null;
        const nextDate = subscription?.status === "ACTIVE" ? nextBillingDate(subscription) : null;
        const { error: updateError } = await admin
          .from("perfiles")
          .update(nextDate ? { fecha_expiracion: nextDate } : INACTIVE)
          .eq("user_id", profile.user_id);
        if (updateError) throw updateError;
        if (nextDate) renewed++; else closed++;
      } catch (cause) {
        // Si PayPal no responde, se reintenta mañana sin cortar el acceso.
        failed++;
        console.error("Cron suscripciones:", profile.user_id, cause);
      }
    }

    return NextResponse.json({ ok: true, checked: expired?.length ?? 0, closed, renewed, failed });
  } catch (error) {
    console.error("Cron suscripciones:", error);
    return NextResponse.json({ error: "No se pudo revisar las suscripciones." }, { status: 500 });
  }
}
