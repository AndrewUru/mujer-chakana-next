/** Shared types and previews. The server validates and recomputes every change. Dates are inclusive UTC days. */
export type MembershipPlan = "gratuito" | "mensual" | "anual";
export interface Membership {
  user_id: string;
  tipo_plan: string;
  suscripcion_activa: boolean;
  fecha_expiracion: string | null;
  paypal_subscription_id: string | null;
  membership_version: number;
  membership_manual: boolean;
  membership_payment_method: string | null;
  paypal_status: string | null;
  paypal_checked_at: string | null;
}
export interface MembershipChange {
  userId: string; version: number; requestId: string;
  plan: MembershipPlan; active: boolean;
  expiry: string | null; unlimited: boolean; confirmUnlimited: boolean;
  months: number; reason: string;
  paymentMethod: "unknown" | "bizum"; paymentReference: string;
}
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const utcToday = () => new Date().toISOString().slice(0, 10);
export function validDay(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= "1900-01-01" && value <= "9998-12-31" && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
export function addCalendarMonths(day: string, months: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  const originalDay = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(originalDay, last));
  return date.toISOString().slice(0, 10);
}
export function parseMembershipChange(input: unknown): MembershipChange {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Solicitud no válida.");
  const b = input as Record<string, unknown>;
  const keys = ["userId", "version", "requestId", "plan", "active", "expiry", "unlimited", "confirmUnlimited", "months", "reason", "paymentMethod", "paymentReference"];
  if (Object.keys(b).some(k => !keys.includes(k)) || keys.some(k => !(k in b))) throw new Error("Campos no válidos.");
  if (typeof b.userId !== "string" || !UUID.test(b.userId) || typeof b.requestId !== "string" || !UUID.test(b.requestId) || !Number.isSafeInteger(b.version) || Number(b.version) < 0) throw new Error("Identificador o versión no válidos.");
  if (typeof b.plan !== "string" || !["gratuito", "mensual", "anual"].includes(b.plan) || typeof b.active !== "boolean" || typeof b.unlimited !== "boolean" || typeof b.confirmUnlimited !== "boolean") throw new Error("Plan o estado no válido.");
  if (b.expiry !== null && !validDay(b.expiry)) throw new Error("Fecha no válida.");
  if (![0, 1, 3, 6, 12].includes(Number(b.months)) || typeof b.months !== "number") throw new Error("Ampliación no válida.");
  if (typeof b.reason !== "string" || b.reason.trim().length < 5 || b.reason.trim().length > 1000) throw new Error("Indica un motivo de entre 5 y 1000 caracteres.");
  if (typeof b.paymentMethod !== "string" || !["unknown", "bizum"].includes(b.paymentMethod) || typeof b.paymentReference !== "string" || b.paymentReference.length > 200 || (b.paymentMethod === "bizum" && b.paymentReference.trim().length < 3)) throw new Error("Para Bizum indica una referencia verificada (sin datos bancarios).");
  if ((b.plan === "gratuito" && (b.active || b.unlimited || b.expiry || b.months)) || (b.unlimited && (!b.active || !b.confirmUnlimited || b.expiry || b.months)) || (b.months && b.expiry)) throw new Error("La combinación de plan, fecha y estado no es válida.");
  return { ...b, reason: b.reason.trim(), paymentReference: b.paymentReference.trim() } as unknown as MembershipChange;
}
export function resolveMembership(current: Membership, change: MembershipChange, day = utcToday()) {
  if (change.plan === "gratuito") return { tipo_plan: change.plan, suscripcion_activa: false, fecha_expiracion: null };
  let expiry = change.expiry;
  if (change.unlimited) expiry = null;
  else if (change.months) expiry = addCalendarMonths(current.fecha_expiracion && current.fecha_expiracion >= day ? current.fecha_expiracion : day, change.months);
  else if (!expiry) expiry = current.tipo_plan !== "gratuito" && current.fecha_expiracion ? current.fecha_expiracion : addCalendarMonths(day, change.plan === "anual" ? 12 : 1);
  if (change.active && expiry && expiry < day) throw new Error("Una membresía activa necesita una fecha vigente.");
  return { tipo_plan: change.plan, suscripcion_activa: change.active, fecha_expiracion: expiry };
}
export function membershipStatus(p: Pick<Membership, "fecha_expiracion" | "suscripcion_activa" | "tipo_plan">, day = utcToday()) {
  if (p.tipo_plan === "gratuito") return "gratuito";
  if (p.fecha_expiracion && p.fecha_expiracion < day) return "vencida";
  return p.suscripcion_activa ? "activa" : "inactiva";
}
export function billingAllowsManual(status: string | null) { return status === "CANCELLED" || status === "EXPIRED"; }
export function renewalLabel(p: Pick<Membership, "paypal_subscription_id" | "paypal_status" | "paypal_checked_at">) {
  if (!p.paypal_subscription_id) return "No aplica";
  if (!p.paypal_checked_at || !p.paypal_status) return "Sin verificar";
  if (p.paypal_status === "ACTIVE") return "Activa (última consulta)";
  if (billingAllowsManual(p.paypal_status)) return "Finalizada";
  return `${p.paypal_status} · revisar PayPal`;
}
