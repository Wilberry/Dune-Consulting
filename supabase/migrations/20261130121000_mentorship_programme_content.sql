create table public.mentorship_cohorts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 160),
  description text not null default '',
  package text not null check (package in ('Foundation', 'Momentum', 'Elevation')),
  starts_on date,
  ends_on date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  unique nulls not distinct (name, package, starts_on, ends_on)
);

alter table public.mentorship_enrolments
  add column cohort_id uuid references public.mentorship_cohorts(id);

insert into public.mentorship_cohorts (name, package, starts_on, ends_on)
select distinct btrim(cohort_name), package, (cohort_start_date at time zone 'UTC')::date,
  case when cohort_end_date < cohort_start_date then null else (cohort_end_date at time zone 'UTC')::date end
from public.mentorship_enrolments
where package is not null and length(btrim(cohort_name)) between 1 and 160
on conflict do nothing;

update public.mentorship_enrolments e
set cohort_id = c.id
from public.mentorship_cohorts c
where c.name = btrim(e.cohort_name) and c.package = e.package
  and c.starts_on is not distinct from (e.cohort_start_date at time zone 'UTC')::date
  and c.ends_on is not distinct from
    (case when e.cohort_end_date < e.cohort_start_date then null else (e.cohort_end_date at time zone 'UTC')::date end);

create index mentorship_enrolments_cohort_idx on public.mentorship_enrolments (cohort_id);

create table public.mentorship_classes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  description text not null default '',
  facilitator text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  timezone text not null,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'rescheduled', 'cancelled', 'archived')),
  cohort_id uuid references public.mentorship_cohorts(id),
  created_at timestamptz not null default now()
);

create table public.mentorship_class_assignments (
  class_id uuid not null references public.mentorship_classes(id) on delete cascade,
  enrolment_id uuid not null references public.mentorship_enrolments(id) on delete cascade,
  primary key (class_id, enrolment_id)
);
create index mentorship_class_assignments_enrolment_idx
  on public.mentorship_class_assignments (enrolment_id, class_id);
create index mentorship_classes_schedule_idx on public.mentorship_classes (starts_at);
create index mentorship_classes_cohort_idx on public.mentorship_classes (cohort_id);

create table public.mentorship_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  description text not null default '',
  category text not null,
  external_url text not null check (external_url like 'https://%'),
  published_at timestamptz,
  archived_at timestamptz,
  cohort_id uuid references public.mentorship_cohorts(id),
  enrolment_id uuid references public.mentorship_enrolments(id),
  check (num_nonnulls(cohort_id, enrolment_id) = 1)
);

create table public.mentorship_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  body text not null,
  published_at timestamptz,
  archived_at timestamptz,
  cohort_id uuid references public.mentorship_cohorts(id)
);

-- Test the audience and active status on the same enrolment.
create function public.is_mentorship_audience(target_cohort uuid, target_enrolment uuid)
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select public.has_active_mentorship_membership() and exists (
    select 1
    from public.mentorship_enrolments e
    join public.mentorship_applications a on a.id = e.application_id
    where e.user_id = auth.uid()
      and a.linked_user_id = auth.uid() and a.status = 'accepted' and e.status = 'active'
      and (e.id = target_enrolment or e.cohort_id = target_cohort)
  );
$$;
revoke all on function public.is_mentorship_audience(uuid, uuid) from public, anon, service_role;
grant execute on function public.is_mentorship_audience(uuid, uuid) to authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'mentorship_cohorts', 'mentorship_classes', 'mentorship_class_assignments',
    'mentorship_resources', 'mentorship_announcements'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
    execute format(
      'create policy administer on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
      table_name
    );
  end loop;
end;
$$;

create policy member_cohort on public.mentorship_cohorts for select to authenticated
using (public.is_mentorship_audience(id, null));

create policy member_assignments on public.mentorship_class_assignments for select to authenticated
using (public.is_mentorship_audience(null, enrolment_id));

create policy member_classes on public.mentorship_classes for select to authenticated
using (
  status in ('published', 'rescheduled', 'cancelled')
  and (public.is_mentorship_audience(cohort_id, null) or exists (
    select 1 from public.mentorship_class_assignments a
    where a.class_id = mentorship_classes.id
      and public.is_mentorship_audience(null, a.enrolment_id)
  ))
);

create policy member_resources on public.mentorship_resources for select to authenticated
using (
  published_at <= now() and archived_at is null
  and public.is_mentorship_audience(cohort_id, enrolment_id)
);

create policy member_announcements on public.mentorship_announcements for select to authenticated
using (
  published_at <= now() and archived_at is null
  and case when cohort_id is null then public.has_active_mentorship_membership()
    else public.is_mentorship_audience(cohort_id, null) end
);

create table public.mentorship_audit (
  id bigint generated always as identity primary key,
  actor_id uuid,
  entity text not null,
  entity_id uuid not null,
  operation text not null,
  changed_at timestamptz not null default now(),
  before_state jsonb,
  after_state jsonb
);

alter table public.mentorship_audit enable row level security;
revoke all on public.mentorship_audit from public, anon, authenticated;
grant select on public.mentorship_audit to authenticated;
create policy admin_audit on public.mentorship_audit for select to authenticated
using (public.is_admin());
create index mentorship_audit_entity_idx on public.mentorship_audit (entity_id, changed_at desc);

create function public.audit_mentorship_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.mentorship_audit
    (actor_id, entity, entity_id, operation, before_state, after_state)
  values
    (auth.uid(), tg_table_name, coalesce(new.id, old.id), tg_op,
     case when tg_op <> 'INSERT' then to_jsonb(old) end,
     case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end;
$$;
revoke all on function public.audit_mentorship_change() from public, anon, authenticated, service_role;

create trigger audit_cohorts after insert or update or delete on public.mentorship_cohorts
for each row execute function public.audit_mentorship_change();
create trigger audit_classes after insert or update or delete on public.mentorship_classes
for each row execute function public.audit_mentorship_change();
create trigger audit_resources after insert or update or delete on public.mentorship_resources
for each row execute function public.audit_mentorship_change();
create trigger audit_announcements after insert or update or delete on public.mentorship_announcements
for each row execute function public.audit_mentorship_change();
create trigger audit_enrolments after insert or update or delete on public.mentorship_enrolments
for each row execute function public.audit_mentorship_change();

create function public.manage_mentorship_enrolment(target_id uuid, new_status text, new_cohort_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  enrolment public.mentorship_enrolments%rowtype;
begin
  if auth.uid() is null or not public.is_admin() then
    raise insufficient_privilege;
  end if;
  select * into strict enrolment from public.mentorship_enrolments
  where id = target_id for update;
  if new_status is null or new_status not in ('pending', 'active', 'paused', 'completed', 'withdrawn')
    or (enrolment.status in ('completed', 'withdrawn') and new_status <> enrolment.status)
    or (new_status = 'active' and not exists (
      select 1 from public.mentorship_applications a
      join auth.users u on u.id = a.linked_user_id
      where a.id = enrolment.application_id and a.linked_user_id = enrolment.user_id
        and a.status = 'accepted' and u.email_confirmed_at is not null
    )) then
    raise check_violation using message = 'Invalid enrolment status transition.';
  end if;
  if new_cohort_id is not null and new_cohort_id is distinct from enrolment.cohort_id
    and not exists (
      select 1 from public.mentorship_cohorts c
      where c.id = new_cohort_id and c.package = enrolment.package and c.archived_at is null
    ) then
    raise check_violation using message = 'Cohort must be active and match the member package.';
  end if;
  update public.mentorship_enrolments
  set status = new_status, cohort_id = new_cohort_id
  where id = target_id;
end;
$$;
revoke all on function public.manage_mentorship_enrolment(uuid, text, uuid) from public, anon, service_role;
grant execute on function public.manage_mentorship_enrolment(uuid, text, uuid) to authenticated;

-- Lifecycle mutations go through the validated admin RPC and the invitation claim function.
revoke insert, update, delete on public.mentorship_enrolments from authenticated;

create function public.revoke_mentorship_invitation(target_application uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise insufficient_privilege;
  end if;
  perform 1 from public.mentorship_applications
  where id = target_application for update;

  update public.mentorship_claim_invitations
  set expires_at = clock_timestamp()
  where application_id = target_application
    and claimed_at is null and expires_at > clock_timestamp();
  if not found then return false; end if;

  insert into public.mentorship_audit (actor_id, entity, entity_id, operation)
  values (auth.uid(), 'mentorship_claim_invitations', target_application, 'REVOKE');
  return true;
end;
$$;
revoke all on function public.revoke_mentorship_invitation(uuid) from public, anon, service_role;
grant execute on function public.revoke_mentorship_invitation(uuid) to authenticated;
