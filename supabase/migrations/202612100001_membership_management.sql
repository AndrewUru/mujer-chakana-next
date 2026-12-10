begin;

alter table public.perfiles
  add column membership_version integer not null default 0,
  add column membership_manual boolean not null default false,
  add column membership_payment_method text check (membership_payment_method in ('bizum','paypal')),
  add column paypal_status text,
  add column paypal_checked_at timestamptz;

-- Historical payment methods and manual grants cannot be inferred safely.
create table public.membership_audit (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  user_id uuid not null,
  admin_id uuid not null,
  operation text not null,
  before_state jsonb not null,
  after_state jsonb not null,
  reason text not null check (length(trim(reason)) between 5 and 1000),
  request_payload jsonb not null,
  created_at timestamptz not null default clock_timestamp()
);
create index membership_audit_user_time on public.membership_audit(user_id, created_at desc);
alter table public.membership_audit enable row level security;
revoke all on public.membership_audit from public, anon, authenticated;
grant select on public.membership_audit to authenticated;
create policy membership_audit_admin_read on public.membership_audit for select to authenticated using ((select public.shop_is_admin()));
grant select, insert on public.membership_audit to service_role;

create function public.membership_snapshot(p public.perfiles) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('user_id', p.user_id, 'tipo_plan', p.tipo_plan,
    'suscripcion_activa', p.suscripcion_activa, 'fecha_expiracion', p.fecha_expiracion,
    'paypal_subscription_id', p.paypal_subscription_id, 'membership_version', p.membership_version,
    'membership_manual', p.membership_manual, 'membership_payment_method', p.membership_payment_method,
    'paypal_status', p.paypal_status, 'paypal_checked_at', p.paypal_checked_at);
$$;

-- Even an admin browser must use the audited server flow. Personal fields remain editable.
create or replace function public.perfiles_protect_billing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    if TG_OP = 'INSERT' then
      new.suscripcion_activa := false; new.tipo_plan := 'gratuito';
      new.fecha_expiracion := null; new.paypal_subscription_id := null;
      new.membership_version := 0; new.membership_manual := false;
      new.membership_payment_method := null; new.paypal_status := null; new.paypal_checked_at := null;
    elsif public.membership_snapshot(new) is distinct from public.membership_snapshot(old) then
      raise exception 'La membresía solo puede cambiarse desde el servidor.' using errcode = '42501';
    end if;
  end if;
  if TG_OP = 'UPDATE' and public.membership_snapshot(new) is distinct from public.membership_snapshot(old) then
    new.membership_version := old.membership_version + 1;
  end if;
  return new;
end $$;

create function public.admin_change_membership(p_admin uuid, p_request jsonb, p_next jsonb, p_paypal_status text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  p public.perfiles; a public.membership_audit; before_data jsonb; after_data jsonb;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Forbidden' using errcode = '42501'; end if;
  perform 1 from public.perfiles where user_id = p_admin and rol = 'admin' for share;
  if not found then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into p from public.perfiles where user_id = (p_request->>'userId')::uuid for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  select * into a from public.membership_audit where request_id = (p_request->>'requestId')::uuid;
  if found then
    if a.admin_id <> p_admin or a.user_id <> p.user_id or a.request_payload <> p_request then
      raise exception 'Idempotency conflict' using errcode = '40001';
    end if;
    return public.membership_snapshot(p);
  end if;
  if p.membership_version <> (p_request->>'version')::integer then raise exception 'Membership changed; reload' using errcode = '40001'; end if;
  if p.paypal_subscription_id is not null and coalesce(p_paypal_status, '') not in ('CANCELLED','EXPIRED') then
    raise exception 'PayPal billing must be ended and verified first' using errcode = '40001';
  end if;
  if length(trim(p_request->>'reason')) not between 5 and 1000
     or coalesce(p_next->>'tipo_plan', '') not in ('gratuito','mensual','anual')
     or (p_next->>'suscripcion_activa') is null then raise exception 'Invalid membership'; end if;
  if (p_next->>'tipo_plan' = 'gratuito' and ((p_next->>'suscripcion_activa')::boolean or p_next->>'fecha_expiracion' is not null))
     or ((p_next->>'suscripcion_activa')::boolean and p_next->>'fecha_expiracion' is null and not coalesce((p_request->>'confirmUnlimited')::boolean, false))
     or ((p_next->>'suscripcion_activa')::boolean and (p_next->>'fecha_expiracion')::date < (now() at time zone 'UTC')::date)
  then raise exception 'Inconsistent membership'; end if;
  before_data := public.membership_snapshot(p);
  update public.perfiles set
    tipo_plan = p_next->>'tipo_plan', suscripcion_activa = (p_next->>'suscripcion_activa')::boolean,
    fecha_expiracion = (p_next->>'fecha_expiracion')::date, membership_manual = true,
    membership_payment_method = case when p_request->>'paymentMethod' = 'bizum' then 'bizum' else membership_payment_method end,
    paypal_status = case when paypal_subscription_id is not null then p_paypal_status else paypal_status end,
    paypal_checked_at = case when paypal_subscription_id is not null then clock_timestamp() else paypal_checked_at end
    where user_id = p.user_id returning * into p;
  after_data := public.membership_snapshot(p);
  insert into public.membership_audit(request_id,user_id,admin_id,operation,before_state,after_state,reason,request_payload)
    values ((p_request->>'requestId')::uuid,p.user_id,p_admin,
      case when (p_request->>'months')::integer > 0 then 'extend' when (p_request->>'unlimited')::boolean then 'unlimited' else 'edit' end,
      before_data,after_data,trim(p_request->>'reason'),p_request);
  return after_data;
end $$;

-- Every PayPal writer uses the same row lock and optimistic version. Remote facts never erase manual access.
create function public.sync_paypal_membership(p_user uuid, p_version integer, p_id text, p_status text, p_plan text, p_expiry date, p_claim boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare p public.perfiles; terminal boolean; live boolean;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into p from public.perfiles where user_id = p_user for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  if p.membership_version <> p_version then raise exception 'Membership changed; retry' using errcode = '40001'; end if;
  if p_id is null or p_id !~ '^I-[A-Z0-9]{6,40}$' or coalesce(p_plan,'') not in ('mensual','anual') or coalesce(p_status,'') not in ('ACTIVE','APPROVED','APPROVAL_PENDING','SUSPENDED','CANCELLED','EXPIRED') then raise exception 'Invalid PayPal state'; end if;
  -- A different commercial subscription must never replace a linked one automatically.
  if p.paypal_subscription_id is not null and p.paypal_subscription_id <> p_id
     and not (p_claim and not p.suscripcion_activa and coalesce(p.paypal_status,'') in ('CANCELLED','EXPIRED'))
  then raise exception 'Different subscription already linked' using errcode = '40001'; end if;
  if p.paypal_subscription_id is null and (p.suscripcion_activa or (p.membership_manual and not p_claim)) then raise exception 'Access already granted; reconcile billing' using errcode = '40001'; end if;
  if p_claim and p.membership_manual and p.suscripcion_activa then raise exception 'Manual access still active' using errcode = '40001'; end if;
  terminal := p_status in ('CANCELLED','EXPIRED');
  -- A late activation response must not resurrect a terminal commercial state.
  if p.paypal_subscription_id = p_id and p.paypal_status in ('CANCELLED','EXPIRED') and not terminal then raise exception 'Terminal PayPal state' using errcode = '40001'; end if;
  live := p_status = 'ACTIVE' or (p_status = 'CANCELLED' and p_expiry >= (now() at time zone 'UTC')::date);
  update public.perfiles set paypal_subscription_id = p_id, paypal_status = p_status,
    paypal_checked_at = clock_timestamp(),
    membership_manual = membership_manual and not p_claim,
    membership_payment_method = case when membership_manual and not p_claim then membership_payment_method else 'paypal' end,
    tipo_plan = case when membership_manual and not p_claim then tipo_plan else p_plan end,
    suscripcion_activa = case when membership_manual and not p_claim then suscripcion_activa else coalesce(live,false) end,
    fecha_expiracion = case when membership_manual and not p_claim then fecha_expiracion else p_expiry end
    where user_id = p_user returning * into p;
  return public.membership_snapshot(p);
end $$;

create function public.expire_membership(p_user uuid, p_version integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare affected integer;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Forbidden' using errcode = '42501'; end if;
  update public.perfiles set suscripcion_activa = false
    where user_id = p_user and membership_version = p_version and suscripcion_activa
    and fecha_expiracion < (now() at time zone 'UTC')::date
    and (membership_manual or paypal_subscription_id is null or paypal_status in ('CANCELLED','EXPIRED'));
  get diagnostics affected = row_count;
  return affected = 1;
end $$;

revoke all on function public.membership_snapshot(public.perfiles) from public, anon, authenticated;
revoke all on function public.admin_change_membership(uuid,jsonb,jsonb,text) from public, anon, authenticated;
revoke all on function public.sync_paypal_membership(uuid,integer,text,text,text,date,boolean) from public, anon, authenticated;
revoke all on function public.expire_membership(uuid,integer) from public, anon, authenticated;
grant execute on function public.admin_change_membership(uuid,jsonb,jsonb,text), public.sync_paypal_membership(uuid,integer,text,text,text,date,boolean), public.expire_membership(uuid,integer) to service_role;
commit;
