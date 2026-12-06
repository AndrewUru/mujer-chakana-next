// PayPal está integrado pero oculto hasta que se active: definir
// NEXT_PUBLIC_PAYPAL_ENABLED=true y redesplegar para volver a mostrarlo.
export const PAYPAL_ENABLED = process.env.NEXT_PUBLIC_PAYPAL_ENABLED === "true";

// Bizum: pago manual, la suscripción se activa desde el panel de administración.
export const BIZUM_PHONE = "+34 647 88 06 71";
export const BIZUM_PHONE_DIGITS = "647880671";
