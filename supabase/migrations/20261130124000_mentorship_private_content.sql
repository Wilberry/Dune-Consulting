alter table public.mentorship_notifications
  add column entity_id uuid,
  add column entity_kind text;

drop policy member_notification_read on public.mentorship_notifications;
drop policy member_notification_mark_read on public.mentorship_notifications;

create function public.can_read_mentorship_notification(target_enrolment uuid, source_id uuid, source_kind text)
returns boolean
language sql stable security invoker set search_path = ''
as $$
  select public.is_mentorship_audience(null, target_enrolment)
    and case source_kind
      when 'class' then exists (
        select 1 from public.mentorship_classes c where c.id = source_id
          and c.status in ('published','rescheduled','cancelled')
          and (public.is_mentorship_audience(c.cohort_id, null) or exists (
            select 1 from public.mentorship_class_assignments a
            where a.class_id = c.id and a.enrolment_id = target_enrolment
          ))
      )
      when 'reminder' then exists (
        select 1 from public.mentorship_classes c where c.id = source_id
          and c.status in ('published','rescheduled')
          and (public.is_mentorship_audience(c.cohort_id, null) or exists (
            select 1 from public.mentorship_class_assignments a
            where a.class_id = c.id and a.enrolment_id = target_enrolment
          ))
      )
      when 'resource' then exists (
        select 1 from public.mentorship_resources r where r.id = source_id
          and r.archived_at is null and r.published_at <= now()
          and public.is_mentorship_audience(r.cohort_id,r.enrolment_id)
      )
      when 'announcement' then exists (
        select 1 from public.mentorship_announcements a where a.id = source_id
          and a.archived_at is null and a.published_at <= now()
          and (a.cohort_id is null or public.is_mentorship_audience(a.cohort_id,null))
      )
      when 'cohort' then public.is_mentorship_audience(source_id,null)
      when 'activation' then true
      else false
    end;
$$;
revoke all on function public.can_read_mentorship_notification(uuid,uuid,text) from public, anon, service_role;
grant execute on function public.can_read_mentorship_notification(uuid,uuid,text) to authenticated;
create policy member_notification_read on public.mentorship_notifications for select to authenticated
using (public.can_read_mentorship_notification(enrolment_id, entity_id, entity_kind));
create policy member_notification_mark_read on public.mentorship_notifications for update to authenticated
using (public.can_read_mentorship_notification(enrolment_id, entity_id, entity_kind))
with check (public.can_read_mentorship_notification(enrolment_id, entity_id, entity_kind));

create function public.set_mentorship_notification_source()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  select j.kind, case when j.kind = 'cohort' then (j.payload->>'cohort_id')::uuid else j.entity_id end
  into new.entity_kind, new.entity_id
  from public.mentorship_delivery_jobs j where j.event_key = new.event_key;
  return new;
end;
$$;
revoke all on function public.set_mentorship_notification_source() from public, anon, authenticated, service_role;
create trigger mentorship_notification_source before insert on public.mentorship_notifications
for each row execute function public.set_mentorship_notification_source();

update public.mentorship_notifications n
set entity_kind = j.kind,
    entity_id = case when j.kind = 'cohort' then (j.payload->>'cohort_id')::uuid else j.entity_id end
from public.mentorship_delivery_jobs j where j.event_key = n.event_key;

alter table public.mentorship_resources alter column external_url drop not null;
alter table public.mentorship_resources add column object_path text unique
  check (object_path ~ '^[a-f0-9-]{36}\.pdf$');
alter table public.mentorship_resources add constraint mentorship_resource_location
check (num_nonnulls(external_url, object_path) = 1);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('mentorship-resources','mentorship-resources',false,768000,array['application/pdf'])
on conflict (id) do nothing;

create function public.mentorship_resource_object(target_resource uuid)
returns text
language sql stable security invoker set search_path = ''
as $$
  select r.object_path from public.mentorship_resources r
  where r.id = target_resource and r.archived_at is null and r.published_at <= now()
    and public.is_mentorship_audience(r.cohort_id,r.enrolment_id);
$$;
revoke all on function public.mentorship_resource_object(uuid) from public, anon, service_role;
grant execute on function public.mentorship_resource_object(uuid) to authenticated;

create table public.mentorship_class_notes (
  class_id uuid primary key references public.mentorship_classes(id) on delete cascade,
  notes text not null check (length(notes) <= 20000)
);
alter table public.mentorship_class_notes enable row level security;
revoke all on public.mentorship_class_notes from public, anon, authenticated;
grant select, insert, update on public.mentorship_class_notes to authenticated;
create policy admin_class_notes on public.mentorship_class_notes for all to authenticated
using (public.is_admin()) with check (public.is_admin());

create function public.retry_mentorship_meeting(target_class uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_admin() then raise insufficient_privilege; end if;
  update public.mentorship_meetings
  set retry_at = now(), state = 'pending', error_code = null
  where class_id = target_class and state = 'failed'
    and (lease_until is null or lease_until <= now());
  return found;
end;
$$;
revoke all on function public.retry_mentorship_meeting(uuid) from public, anon, service_role;
grant execute on function public.retry_mentorship_meeting(uuid) to authenticated;

create table public.mentorship_sensitive_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('claim', 'oauth')),
  window_started timestamptz not null,
  attempts integer not null,
  primary key (user_id, purpose)
);
alter table public.mentorship_sensitive_attempts enable row level security;
revoke all on public.mentorship_sensitive_attempts from public, anon, authenticated;

create function public.reserve_mentorship_attempt(action_kind text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  attempt_count integer;
  now_at timestamptz := clock_timestamp();
begin
  if caller is null or action_kind not in ('claim', 'oauth')
    or (action_kind = 'oauth' and not public.is_admin()) then
    return false;
  end if;
  insert into public.mentorship_sensitive_attempts (user_id,purpose,window_started,attempts)
  values (caller,action_kind,now_at,1)
  on conflict (user_id,purpose) do update set
    attempts = case when public.mentorship_sensitive_attempts.window_started <= now_at - interval '15 minutes'
      then 1 else least(public.mentorship_sensitive_attempts.attempts + 1, 11) end,
    window_started = case when public.mentorship_sensitive_attempts.window_started <= now_at - interval '15 minutes'
      then now_at else public.mentorship_sensitive_attempts.window_started end
  returning attempts into attempt_count;
  return attempt_count <= 10;
end;
$$;
revoke all on function public.reserve_mentorship_attempt(text) from public, anon, service_role;
grant execute on function public.reserve_mentorship_attempt(text) to authenticated;

alter function public.claim_mentorship_with_code(text) rename to claim_mentorship_with_code_internal;
revoke all on function public.claim_mentorship_with_code_internal(text) from public, anon, authenticated, service_role;
create function public.claim_mentorship_with_code(p_token_hash text)
returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.reserve_mentorship_attempt('claim') then return 'invalid'; end if;
  return public.claim_mentorship_with_code_internal(p_token_hash);
end;
$$;
revoke all on function public.claim_mentorship_with_code(text) from public, anon, service_role;
grant execute on function public.claim_mentorship_with_code(text) to authenticated;

create function public.normalize_mentorship_class()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.timezone !~ '^[A-Za-z][A-Za-z0-9_+/-]*$'
    or not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise check_violation using message = 'Invalid class timezone.';
  end if;
  if tg_op = 'UPDATE' and old.status in ('published', 'rescheduled') and new.status = 'published'
    and (old.starts_at, old.ends_at) is distinct from (new.starts_at, new.ends_at) then
    new.status := 'rescheduled';
  end if;
  return new;
end;
$$;
revoke all on function public.normalize_mentorship_class() from public, anon, authenticated, service_role;
create trigger normalize_mentorship_class before insert or update on public.mentorship_classes
for each row execute function public.normalize_mentorship_class();

create table public.mentorship_programme_settings (
  id boolean primary key default true check (id),
  timezone text not null default 'Africa/Lagos' check (timezone ~ '^[A-Za-z][A-Za-z0-9_+/-]*$')
);
insert into public.mentorship_programme_settings default values;
alter table public.mentorship_programme_settings enable row level security;
revoke all on public.mentorship_programme_settings from public, anon, authenticated;
grant select, update (timezone) on public.mentorship_programme_settings to authenticated;
create policy programme_settings_read on public.mentorship_programme_settings for select to authenticated
using (public.is_admin() or public.has_active_mentorship_membership());
create policy programme_settings_admin on public.mentorship_programme_settings for update to authenticated
using (public.is_admin()) with check (public.is_admin());

create function public.audit_mentorship_administration()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'mentorship_claim_invitations' then
    if tg_op = 'INSERT' or old.token_hash is distinct from new.token_hash then
      insert into public.mentorship_audit (actor_id,entity,entity_id,operation)
      values (auth.uid(),tg_table_name,new.application_id,case when tg_op = 'INSERT' then 'ISSUE' else 'REISSUE' end);
    end if;
  elsif tg_table_name = 'mentorship_applications' then
    if old.status is distinct from new.status then
      insert into public.mentorship_audit (actor_id,entity,entity_id,operation,before_state,after_state)
      values (auth.uid(),tg_table_name,new.id,'UPDATE',jsonb_build_object('status',old.status),
        jsonb_build_object('status',new.status));
    end if;
  else
    insert into public.mentorship_audit (actor_id,entity,entity_id,operation,before_state,after_state)
    values (auth.uid(),tg_table_name,coalesce(new.class_id,old.class_id),tg_op,
      case when tg_op <> 'INSERT' then to_jsonb(old) end,
      case when tg_op <> 'DELETE' then to_jsonb(new) end);
  end if;
  return null;
end;
$$;
revoke all on function public.audit_mentorship_administration() from public, anon, authenticated, service_role;

create trigger audit_mentorship_invitation after insert or update of token_hash on public.mentorship_claim_invitations
for each row execute function public.audit_mentorship_administration();
create trigger audit_mentorship_application after update of status on public.mentorship_applications
for each row execute function public.audit_mentorship_administration();
create trigger audit_mentorship_class_assignment after insert or delete on public.mentorship_class_assignments
for each row execute function public.audit_mentorship_administration();
