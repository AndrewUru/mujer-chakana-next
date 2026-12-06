"use client";

import { useState } from "react";
import { Check, Copy, Smartphone } from "lucide-react";
import { BIZUM_PHONE, BIZUM_PHONE_DIGITS } from "@/lib/payments";
import styles from "@/app/suscripcion/suscripcion.module.css";

export default function BizumPayment({ amount, plan, email }: { amount: string; plan: string; email: string | null }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"phone" | "concept" | null>(null);
  const concept = `Ginergética ${plan}${email ? ` ${email}` : ""}`;

  const copy = async (text: string, what: "phone" | "concept") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(current => (current === what ? null : current)), 2000);
    } catch {
      // Sin permiso de portapapeles el dato sigue visible para copiarlo a mano.
    }
  };

  if (!open) {
    return (
      <button type="button" className={styles.bizum} onClick={() => setOpen(true)}>
        <Smartphone size={18} /> Pagar con Bizum
      </button>
    );
  }

  return (
    <div className={styles.bizumPanel}>
      <p className={styles.bizumTitle}><Smartphone size={18} /> Pago con Bizum</p>
      <ol>
        <li>Abre la app de tu banco y elige <strong>Bizum → Enviar dinero</strong>.</li>
        <li>
          Envía <strong>{amount} €</strong> a este número:
          <span className={styles.bizumField}>
            <strong>{BIZUM_PHONE}</strong>
            <button type="button" onClick={() => copy(BIZUM_PHONE_DIGITS, "phone")} aria-label="Copiar número de Bizum">
              {copied === "phone" ? <Check size={15} /> : <Copy size={15} />}
            </button>
          </span>
        </li>
        <li>
          Escribe este concepto para que podamos identificar tu cuenta:
          <span className={styles.bizumField}>
            <strong>{concept}</strong>
            <button type="button" onClick={() => copy(concept, "concept")} aria-label="Copiar concepto">
              {copied === "concept" ? <Check size={15} /> : <Copy size={15} />}
            </button>
          </span>
        </li>
      </ol>
      <p className={styles.bizumHelp}>Activaremos la membresía en esta cuenta en cuanto recibamos el pago.</p>
      <span className={styles.srOnly} role="status">{copied ? "Copiado" : ""}</span>
    </div>
  );
}
