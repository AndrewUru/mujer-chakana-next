"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { membershipStatus, resolveMembership, utcToday, type Membership, type MembershipChange, type MembershipPlan } from "@/lib/membership";

export async function membershipRequest(path: string, init?: RequestInit) {
  const { data: { session } } = await supabase.auth.getSession();
  const response = await fetch(path, { ...init, headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "No se pudo completar la operación.");
  return body;
}
interface Audit {
  id: string; admin_id: string; operation: string; reason: string; created_at: string;
  before_state: Membership; after_state: Membership; request_payload: MembershipChange;
}
interface Detail { profile: Membership; billing: { status: string | null; checkedAt: string | null; canEdit: boolean }; history: Audit[]; hasMore: boolean }
const describe = (p: Pick<Membership, "tipo_plan" | "suscripcion_activa" | "fecha_expiracion">) => `${p.tipo_plan} · ${membershipStatus(p)} · ${p.fecha_expiracion ?? (p.suscripcion_activa ? "sin vencimiento" : "sin fecha")}`;

export default function MembershipEditor({ user, onClose, onSaved }: { user: { user_id: string; display_name: string; email: string }; onClose: () => void; onSaved: (profile: Membership) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [form, setForm] = useState<MembershipChange | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [review, setReview] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  useEffect(() => {
    const node = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    node?.showModal();
    let cancelled = false;
    membershipRequest(`/api/admin/memberships?id=${user.user_id}`).then((data: Detail) => {
      if (cancelled) return;
      const p = data.profile;
      setDetail(data);
      setForm({ userId: p.user_id, version: p.membership_version, requestId: crypto.randomUUID(), plan: (["mensual", "anual"].includes(p.tipo_plan) ? p.tipo_plan : "gratuito") as MembershipPlan, active: p.suscripcion_activa && p.tipo_plan !== "gratuito", expiry: p.fecha_expiracion, unlimited: p.suscripcion_activa && !p.fecha_expiracion && p.tipo_plan !== "gratuito", confirmUnlimited: false, months: 0, reason: "", paymentMethod: "unknown", paymentReference: "" });
    }).catch(e => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; node?.close(); previous?.focus(); };
  }, [user.user_id]);
  function change(patch: Partial<MembershipChange>) {
    setForm(prev => prev ? { ...prev, ...patch, requestId: crypto.randomUUID() } : prev);
    setReview(false);
    setError("");
  }
  let preview: ReturnType<typeof resolveMembership> | null = null;
  let previewError = "";
  if (detail && form) {
    try { preview = resolveMembership(detail.profile, form); }
    catch (e) { previewError = e instanceof Error ? e.message : "Cambio no válido"; }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current || !form || !detail?.billing.canEdit || !preview) return;
    if (!review) { setReview(true); return; }
    busy.current = true; setSaving(true); setError("");
    try {
      const result = await membershipRequest("/api/admin/memberships", { method: "POST", body: JSON.stringify(form) });
      onSaved(result.profile); onClose();
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo guardar."); }
    finally { busy.current = false; setSaving(false); }
  }
  async function moreHistory() {
    if (!detail || historyLoading) return;
    setHistoryLoading(true);
    try {
      const data: Detail = await membershipRequest(`/api/admin/memberships?id=${user.user_id}&offset=${detail.history.length}`);
      setDetail(prev => prev ? { ...prev, history: [...prev.history, ...data.history], hasMore: data.hasMore } : prev);
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo cargar el historial."); }
    finally { setHistoryLoading(false); }
  }
  function keepFocus(event: React.KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')).filter(node => node.getClientRects().length > 0);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
  return <dialog ref={dialog} className="membership-dialog" aria-labelledby="membership-title" onKeyDown={keepFocus} onCancel={e => { e.preventDefault(); if (!busy.current) onClose(); }}>
    <header className="admin-panel-heading"><div><p className="admin-eyebrow">Comunidad / Acceso Premium</p><h2 id="membership-title">Gestionar membresía</h2><p>{user.display_name || user.email}</p></div><button autoFocus className="admin-button" disabled={saving} onClick={onClose} aria-label="Cerrar gestor de membresía">Cerrar</button></header>
    {error && <p className="admin-notice error" role="alert">{error}</p>}
    {!form || !detail ? !error && <p role="status">Consultando membresía y facturación…</p> : <>
      <p className="membership-current">Actual: <strong>{describe(detail.profile)}</strong></p>
      {detail.profile.paypal_subscription_id && <div className="admin-notice" role="status"><strong>Suscripción vinculada a PayPal: {detail.billing.status ?? "no verificable"}.</strong><p>{detail.billing.canEdit ? "La facturación ha finalizado. El identificador se conservará al modificar el acceso." : "Edición bloqueada. La usuaria debe gestionar y confirmar por separado la cancelación en su página de membresía o en PayPal. Después, vuelve a abrir este gestor."}</p><small>{detail.billing.checkedAt ? `Consultado: ${new Date(detail.billing.checkedAt).toLocaleString("es-ES")}` : "No se ha podido comprobar el estado real."} Guardar aquí nunca cobra ni cancela renovaciones.</small></div>}
      <form onSubmit={save}>
        <fieldset disabled={saving || !detail.billing.canEdit} className="membership-fields">
          <div className="admin-fields">
            <label>Plan<select value={form.plan} onChange={e => {
              const plan = e.target.value as MembershipPlan;
              change(plan === "gratuito" ? { plan, active: false, expiry: null, unlimited: false, months: 0, confirmUnlimited: false } : { plan, active: true, expiry: form.plan === "gratuito" ? null : form.expiry, unlimited: form.plan === "gratuito" ? false : form.unlimited });
            }}><option value="gratuito">Gratuito</option><option value="mensual">Mensual · 2,99 €/mes</option><option value="anual">Anual · 29,99 €/año</option></select></label>
            <label>Estado<select value={form.active ? "active" : "inactive"} disabled={form.plan === "gratuito"} onChange={e => change({ active: e.target.value === "active", unlimited: false, confirmUnlimited: false })}><option value="active">Activa</option><option value="inactive">Inactiva</option></select></label>
            <label>Vencimiento (día UTC incluido)<input type="date" min={form.active ? utcToday() : undefined} max="9998-12-31" value={form.expiry ?? ""} disabled={form.plan === "gratuito" || form.unlimited} onChange={e => change({ expiry: e.target.value || null, months: 0 })} /><small>Vacío: conserva la fecha existente; para un alta, concede un mes o un año natural según el plan.</small></label>
            <div><p>Ampliar o regalar un periodo</p><div className="membership-quick">{[1, 3, 6, 12].map(months => <button key={months} type="button" className="admin-button" aria-pressed={form.months === months} disabled={form.plan === "gratuito"} onClick={() => change({ months, expiry: null, unlimited: false, confirmUnlimited: false, active: true })}>+{months} {months === 1 ? "mes" : "meses"}</button>)}</div><small>Desde el vencimiento vigente; si ha vencido, desde hoy.</small></div>
            <label className="wide membership-check"><input type="checkbox" checked={form.unlimited} disabled={form.plan === "gratuito" || !form.active} onChange={e => change({ unlimited: e.target.checked, expiry: null, months: 0, confirmUnlimited: false })} />Conceder Premium sin vencimiento</label>
            {form.unlimited && <label className="wide membership-check"><input required type="checkbox" checked={form.confirmUnlimited} onChange={e => change({ confirmUnlimited: e.target.checked })} />Confirmo expresamente el acceso Premium sin fecha de fin.</label>}
            <label>Pago verificado para esta operación<select value={form.paymentMethod} onChange={e => change({ paymentMethod: e.target.value as "unknown" | "bizum", paymentReference: "" })}><option value="unknown">Sin registrar un pago</option><option value="bizum">Bizum comprobado por la administradora</option></select></label>
            {form.paymentMethod === "bizum" && <label>Referencia del justificante<input required minLength={3} maxLength={200} value={form.paymentReference} onChange={e => change({ paymentReference: e.target.value })} /><small>Referencia interna; no incluyas datos bancarios.</small></label>}
            <label className="wide">Motivo de la modificación<textarea required minLength={5} maxLength={1000} rows={3} placeholder="Por ejemplo: regalo de tres meses o ampliación por Bizum verificado." value={form.reason} onChange={e => change({ reason: e.target.value })} /></label>
          </div>
          {previewError && <p role="alert" className="admin-notice error">{previewError}</p>}
          {preview && <section className="membership-summary" aria-label="Resumen de los cambios" aria-live="polite"><h3>{review ? "Confirma los cambios" : "Vista previa"}</h3><p>Antes: {describe(detail.profile)}</p><p>Después: <strong>{describe(preview)}</strong></p><p>Origen: gestión administrativa. {form.paymentMethod === "bizum" ? "Bizum declarado y documentado por la administradora." : "Esta modificación no registra un pago recibido."}</p>{review && <p>Motivo: {form.reason}</p>}</section>}
          <div className="admin-card-actions"><button className="admin-button primary" type="submit" disabled={!preview || saving}>{saving ? "Guardando…" : review ? "Confirmar y guardar" : "Revisar cambios"}</button>{review && <button className="admin-button" type="button" onClick={() => setReview(false)}>Volver a editar</button>}</div>
        </fieldset>
        <button className="admin-button" type="button" disabled={saving} onClick={onClose}>Cancelar</button>
      </form>
      <section className="membership-history" aria-labelledby="membership-history-title"><h3 id="membership-history-title">Historial de modificaciones</h3>{!detail.history.length && <p>Todavía no hay operaciones registradas en este gestor.</p>}{detail.history.map(entry => <article key={entry.id}><p><strong>{new Date(entry.created_at).toLocaleString("es-ES")}</strong> · {entry.operation === "extend" ? "Ampliación" : entry.operation === "unlimited" ? "Sin vencimiento" : "Modificación"}</p><p>{entry.reason}</p><small>Antes: {describe(entry.before_state)}<br />Después: {describe(entry.after_state)}<br />Administradora: {entry.admin_id}</small>{entry.request_payload.paymentMethod === "bizum" && <p>Bizum · referencia: {entry.request_payload.paymentReference}</p>}</article>)}{detail.hasMore && <button className="admin-button" disabled={historyLoading} onClick={() => void moreHistory()}>{historyLoading ? "Cargando…" : "Ver anteriores"}</button>}</section>
    </>}
  </dialog>;
}
