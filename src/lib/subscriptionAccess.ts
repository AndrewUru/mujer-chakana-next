// Hasta cuándo dura el acceso de una suscripción. Solo servidor.
//
// Estados de perfiles que maneja la app:
//   suscripcion_activa + paypal_subscription_id      → se renueva; fecha_expiracion = próximo cobro.
//   suscripcion_activa + fecha_expiracion, sin id     → cancelada; acceso hasta fecha_expiracion.
//   suscripcion_activa sin fecha ni id                → acceso concedido a mano (testers, admins).
// La tarea diaria /api/cron/suscripciones cierra los accesos vencidos.
import "server-only";
import type { PayPalSubscription } from "@/lib/paypal";
import type { PlanType } from "@/lib/paypalPlans";

export const INACTIVE = { suscripcion_activa: false, tipo_plan: "gratuito", fecha_expiracion: null, paypal_subscription_id: null };

/** Fecha de hoy (YYYY-MM-DD) en UTC, el mismo formato que fecha_expiracion. */
export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function addPeriod(isoDate: string, plan: PlanType): string | null {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;
  const day = date.getUTCDate();
  if (plan === "anual") date.setUTCFullYear(date.getUTCFullYear() + 1);
  else date.setUTCMonth(date.getUTCMonth() + 1);
  // 31 de enero + 1 mes desborda a marzo: se queda en el último día de febrero.
  if (date.getUTCDate() !== day) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

/**
 * Último día pagado de una suscripción: el próximo cobro si PayPal lo indica o,
 * si ya no habrá más cobros, el último pago más un periodo. También tiene en
 * cuenta la fecha que ya teníamos guardada. null si no se puede saber.
 */
export function paidUntil(subscription: PayPalSubscription, plan: PlanType | null, stored?: string | null): string | null {
  const candidates = [
    subscription.billing_info?.next_billing_time?.slice(0, 10),
    plan && subscription.billing_info?.last_payment?.time ? addPeriod(subscription.billing_info.last_payment.time, plan) : null,
    stored,
  ].filter((value): value is string => Boolean(value));
  return candidates.length ? candidates.sort().at(-1)! : null;
}
