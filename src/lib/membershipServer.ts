import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AdminAuthError } from "@/lib/supabaseAdmin";
import type { Membership } from "@/lib/membership";
import { billingAllowsManual } from "@/lib/membership";
import { getSubscription, type PayPalSubscription } from "@/lib/paypal";
import { planTypeFromId } from "@/lib/paypalPlans";
import { paidUntil } from "@/lib/subscriptionAccess";

export const MEMBERSHIP_COLUMNS = "user_id,tipo_plan,suscripcion_activa,fecha_expiracion,paypal_subscription_id,membership_version,membership_manual,membership_payment_method,paypal_status,paypal_checked_at";
export async function readMembership(admin: SupabaseClient, userId: string): Promise<Membership> {
  const { data, error } = await admin.from("perfiles").select(MEMBERSHIP_COLUMNS).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!data) throw new AdminAuthError("No encontramos el perfil.", 404);
  return data as Membership;
}
export function rpcError(error: { code?: string }) {
  if (error.code === "40001" || error.code === "23505") throw new AdminAuthError("La membresía o su facturación ha cambiado. Cierra y vuelve a abrir el gestor antes de continuar.", 409);
  if (error.code === "42501") throw new AdminAuthError("No tienes permisos de administración.", 403);
  if (error.code === "P0002") throw new AdminAuthError("No encontramos el perfil.", 404);
  throw error;
}
export async function inspectBilling(profile: Membership) {
  if (!profile.paypal_subscription_id) return { status: null, checkedAt: null, canEdit: true };
  try {
    const subscription = await getSubscription(profile.paypal_subscription_id);
    const status = subscription?.status ?? null;
    return { status, checkedAt: new Date().toISOString(), canEdit: billingAllowsManual(status) };
  } catch {
    return { status: null, checkedAt: null, canEdit: false };
  }
}
export async function syncBilling(admin: SupabaseClient, profile: Membership, subscription: PayPalSubscription, claim = false) {
  const plan = planTypeFromId(subscription.plan_id);
  if (!plan) throw new AdminAuthError("Plan de PayPal desconocido.", 409);
  if (subscription.custom_id && subscription.custom_id !== profile.user_id) throw new AdminAuthError("La suscripción pertenece a otra cuenta.", 403);
  const { data, error } = await admin.rpc("sync_paypal_membership", {
    p_user: profile.user_id, p_version: profile.membership_version, p_id: subscription.id,
    p_status: subscription.status, p_plan: plan, p_claim: claim,
    p_expiry: paidUntil(subscription, plan, profile.membership_manual ? null : profile.fecha_expiracion),
  });
  if (error) rpcError(error);
  return data as Membership;
}

export async function canStartCheckout(profile: Membership) {
  if (profile.suscripcion_activa) return false;
  if (!profile.paypal_subscription_id) return true;
  return (await inspectBilling(profile)).canEdit;
}
