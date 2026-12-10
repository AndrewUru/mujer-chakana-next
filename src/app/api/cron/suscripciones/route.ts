import { NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabaseAdmin";
import { getSubscription } from "@/lib/paypal";
import { MEMBERSHIP_COLUMNS, syncBilling } from "@/lib/membershipServer";
import { utcToday, type Membership } from "@/lib/membership";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Falta CRON_SECRET en el servidor." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  try {
    const admin = serviceClient();
    let cursor = "", checked = 0, closed = 0, renewed = 0, failed = 0;
    for (;;) {
      let query = admin.from("perfiles").select(MEMBERSHIP_COLUMNS).eq("suscripcion_activa", true).lt("fecha_expiracion", utcToday()).order("user_id").limit(200);
      if (cursor) query = query.gt("user_id", cursor);
      const { data, error } = await query;
      if (error) throw error;
      if (!data?.length) break;
      for (const profile of data as Membership[]) {
        checked++;
        try {
          if (profile.paypal_subscription_id && !profile.membership_manual) {
            const subscription = await getSubscription(profile.paypal_subscription_id);
            if (!subscription) throw new Error("PayPal no disponible");
            const updated = await syncBilling(admin, profile, subscription);
            if (updated.suscripcion_activa) renewed++; else closed++;
          } else {
            const { data: expired, error: expiryError } = await admin.rpc("expire_membership", { p_user: profile.user_id, p_version: profile.membership_version });
            if (expiryError) throw expiryError;
            if (expired) closed++;
          }
        } catch { failed++; }
      }
      cursor = data[data.length - 1].user_id;
    }
    return NextResponse.json({ ok: true, checked, closed, renewed, failed });
  } catch {
    return NextResponse.json({ error: "No se pudo revisar las suscripciones." }, { status: 500 });
  }
}
