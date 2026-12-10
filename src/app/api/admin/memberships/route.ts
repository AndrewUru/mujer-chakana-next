import { NextResponse } from "next/server";
import { AdminAuthError, requireAdmin } from "@/lib/supabaseAdmin";
import { parseMembershipChange, resolveMembership, UUID } from "@/lib/membership";
import { inspectBilling, readMembership, rpcError } from "@/lib/membershipServer";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
function fail(error: unknown) {
  if (error instanceof AdminAuthError) return json({ error: error.message }, error.status);
  console.error("Membership operation failed:", error instanceof Error ? error.message : "database error");
  return json({ error: "No se pudo guardar o consultar la membresía. Comprueba que la migración esté instalada e inténtalo de nuevo." }, 500);
}
export async function GET(request: Request) {
  try {
    const { admin } = await requireAdmin(request);
    const url = new URL(request.url);
    const id = url.searchParams.get("id") ?? "";
    const offset = Number(url.searchParams.get("offset") ?? 0);
    if (!UUID.test(id) || !Number.isSafeInteger(offset) || offset < 0) return json({ error: "Consulta no válida." }, 400);
    const profile = await readMembership(admin, id);
    const [billing, history] = await Promise.all([
      inspectBilling(profile),
      admin.from("membership_audit").select("id,admin_id,operation,before_state,after_state,reason,created_at,request_payload").eq("user_id", id).order("created_at", { ascending: false }).order("id").range(offset, offset + 49),
    ]);
    if (history.error) throw history.error;
    return json({ profile, billing, history: history.data, hasMore: history.data.length === 50 });
  } catch (error) { return fail(error); }
}
export async function POST(request: Request) {
  try {
    const { admin, callerId } = await requireAdmin(request);
    const raw = await request.text();
    if (raw.length > 8000) return json({ error: "Solicitud demasiado grande." }, 413);
    let change;
    try { change = parseMembershipChange(JSON.parse(raw)); }
    catch (error) { return json({ error: error instanceof Error ? error.message : "Solicitud no válida." }, 400); }
    const profile = await readMembership(admin, change.userId);
    // Let the transactional function replay an already committed request, even after a lost response.
    const { data: previous, error: previousError } = await admin.from("membership_audit").select("request_id").eq("request_id", change.requestId).maybeSingle();
    if (previousError) throw previousError;
    let next = {};
    let billingStatus = null;
    if (!previous) {
      if (profile.membership_version !== change.version) throw new AdminAuthError("La membresía ha cambiado. Cierra y vuelve a abrir el gestor.", 409);
      const billing = await inspectBilling(profile);
      if (!billing.canEdit) throw new AdminAuthError("PayPal sigue vinculado y no consta como cancelado o vencido. Revisa la facturación antes de modificar el acceso.", 409);
      billingStatus = billing.status;
      try { next = resolveMembership(profile, change); }
      catch (error) { return json({ error: error instanceof Error ? error.message : "Cambio no válido." }, 400); }
    }
    const { data, error } = await admin.rpc("admin_change_membership", { p_admin: callerId, p_request: change, p_next: next, p_paypal_status: billingStatus });
    if (error) rpcError(error);
    return json({ profile: data });
  } catch (error) { return fail(error); }
}
