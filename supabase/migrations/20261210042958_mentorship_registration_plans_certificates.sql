-- Existing applications and previous invitations remain intact.
alter table public.mentorship_applications
  add column registration_source text not null default 'application'
  check (registration_source in ('application', 'direct'));

create function public.provision_direct_mentorship_registration()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  plan text := new.raw_app_meta_data ->> 'dune_mentorship_registration';
  member_name text := new.raw_user_meta_data ->> 'full_name';
  phone_number text := new.raw_user_meta_data ->> 'phone';
  application_id uuid;
begin
  -- Only a server-side Auth admin can set app metadata. Ordinary signup and
  -- user metadata updates never enter this branch.
  -- GoTrue can persist confirmation and app metadata in a subsequent
  -- update inside its account-creation transaction.
  if plan is null or new.email_confirmed_at is null then return new; end if;
  if exists (select 1 from public.mentorship_enrolments e where e.user_id = new.id) then
    return new;
  end if;
  if plan not in ('Foundation', 'Momentum', 'Elevation')
    or new.email is null
    or member_name is null or length(btrim(member_name)) not between 2 and 120
    or phone_number is null or length(btrim(phone_number)) not between 7 and 32 then
    raise check_violation using message = 'Invalid direct mentorship registration.';
  end if;

  insert into public.mentorship_applications
    (name, email, phone, status, selected_package, linked_user_id, linked_at, registration_source)
  values (btrim(member_name), lower(new.email), btrim(phone_number), 'accepted',
    plan, new.id, now(), 'direct')
  returning id into application_id;

  insert into public.mentorship_enrolments (application_id, user_id, package, status)
  values (application_id, new.id, plan, 'active');
  return new;
end;
$$;
revoke all on function public.provision_direct_mentorship_registration() from public, anon, authenticated, service_role;

create trigger on_direct_mentorship_registration
after insert or update of raw_app_meta_data, email_confirmed_at on auth.users
for each row execute function public.provision_direct_mentorship_registration();

-- The application preserves the originally selected package. Only a privileged
-- workflow may change the current package, and it cannot change ownership.
create or replace function public.enforce_mentorship_enrolment_source()
returns trigger language plpgsql set search_path = '' as $$
declare
  source_package text;
begin
  select a.selected_package into source_package
  from public.mentorship_applications a
  where a.id = new.application_id and a.linked_user_id = new.user_id
    and a.status = 'accepted';
  if not found then
    raise check_violation using message = 'Enrolment requires an accepted linked application.';
  end if;
  if new.package is not distinct from source_package then return new; end if;
  if tg_op = 'UPDATE' and current_user = 'postgres'
    and new.application_id = old.application_id and new.user_id = old.user_id then
    return new;
  end if;
  raise check_violation using message = 'Enrolment must match its accepted linked application.';
end;
$$;

create function public.upgrade_mentorship_plan(target_enrolment uuid, target_plan text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  current_membership public.mentorship_enrolments%rowtype;
  plans text[] := array['Foundation', 'Momentum', 'Elevation'];
begin
  if actor is null then raise insufficient_privilege; end if;
  select e.* into current_membership from public.mentorship_enrolments e
  where e.id = target_enrolment and (e.user_id = actor or public.is_admin())
  for update;
  if not found then raise insufficient_privilege; end if;
  if current_membership.status <> 'active'
    or not exists (
      select 1 from public.mentorship_applications a
      where a.id = current_membership.application_id and a.status = 'accepted'
        and a.linked_user_id = current_membership.user_id
    ) then
    return 'unavailable';
  end if;
  if current_membership.user_id = actor and not public.has_active_mentorship_membership() then
    raise insufficient_privilege;
  end if;
  if array_position(plans, target_plan) is null then return 'invalid'; end if;
  if current_membership.package = target_plan then return 'unchanged'; end if;
  if array_position(plans, target_plan) <= coalesce(array_position(plans, current_membership.package), 0) then
    return 'invalid';
  end if;

  -- Preserve existing class access. Staff can assign a new-plan cohort using
  -- the existing package-aware cohort assignment workflow.
  update public.mentorship_enrolments set package = target_plan
  where id = current_membership.id;
  return 'upgraded';
end;
$$;
alter function public.upgrade_mentorship_plan(uuid, text) owner to postgres;
revoke all on function public.upgrade_mentorship_plan(uuid, text) from public, anon, service_role;
grant execute on function public.upgrade_mentorship_plan(uuid, text) to authenticated;

create table public.mentorship_certificates (
  id uuid primary key default gen_random_uuid(),
  enrolment_id uuid not null references public.mentorship_enrolments(id) on delete cascade,
  recipient_name text not null check (length(btrim(recipient_name)) between 2 and 120),
  package text not null check (package in ('Foundation', 'Momentum', 'Elevation')),
  issued_at timestamptz not null default now(),
  issued_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null
);
create unique index mentorship_certificate_active_idx
on public.mentorship_certificates(enrolment_id) where revoked_at is null;
alter table public.mentorship_certificates enable row level security;
revoke all on table public.mentorship_certificates from public, anon, authenticated;
grant select (id, enrolment_id, recipient_name, package, issued_at, revoked_at)
on public.mentorship_certificates to authenticated;

create policy certificate_visibility on public.mentorship_certificates for select to authenticated using (
  public.is_admin() or (
    revoked_at is null and exists (
      select 1 from public.mentorship_enrolments e
      where e.id = enrolment_id and e.user_id = auth.uid() and e.status = 'completed'
    )
  )
);

create trigger audit_certificates after insert or update or delete on public.mentorship_certificates
for each row execute function public.audit_mentorship_change();

create function public.issue_mentorship_certificate(target_enrolment uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  membership public.mentorship_enrolments%rowtype;
  holder text;
  certificate_id uuid;
begin
  if auth.uid() is null or not public.is_admin() then raise insufficient_privilege; end if;
  select * into strict membership from public.mentorship_enrolments
    where id = target_enrolment for update;
  if membership.status <> 'completed' or membership.package is null then
    raise check_violation using message = 'Only a completed programme can receive a certificate.';
  end if;
  select btrim(a.name) into strict holder from public.mentorship_applications a
    where a.id = membership.application_id and a.linked_user_id = membership.user_id
      and a.status = 'accepted';

  insert into public.mentorship_certificates (enrolment_id, recipient_name, package, issued_by)
  values (membership.id, holder, membership.package, auth.uid())
  on conflict (enrolment_id) where revoked_at is null do nothing
  returning id into certificate_id;
  if certificate_id is null then
    select id into certificate_id from public.mentorship_certificates
    where enrolment_id = membership.id and revoked_at is null;
  end if;
  return certificate_id;
end;
$$;
revoke all on function public.issue_mentorship_certificate(uuid) from public, anon, service_role;
grant execute on function public.issue_mentorship_certificate(uuid) to authenticated;

create function public.revoke_mentorship_certificate(target_enrolment uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_admin() then raise insufficient_privilege; end if;
  perform 1 from public.mentorship_enrolments where id = target_enrolment for update;
  update public.mentorship_certificates set revoked_at = now(), revoked_by = auth.uid()
  where enrolment_id = target_enrolment and revoked_at is null;
  return found;
end;
$$;
revoke all on function public.revoke_mentorship_certificate(uuid) from public, anon, service_role;
grant execute on function public.revoke_mentorship_certificate(uuid) to authenticated;

-- Public verification can look up only a randomly generated certificate ID
-- and exposes no account, application, email or download information.
create function public.verify_mentorship_certificate(code uuid)
returns table (recipient_name text, package text, issued_at timestamptz, valid boolean)
language sql stable security definer set search_path = '' as $$
  select case when c.revoked_at is null then c.recipient_name end,
         case when c.revoked_at is null then c.package end,
         case when c.revoked_at is null then c.issued_at end,
         c.revoked_at is null
  from public.mentorship_certificates c
  where c.id = code;
$$;
revoke all on function public.verify_mentorship_certificate(uuid) from public, service_role;
grant execute on function public.verify_mentorship_certificate(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
