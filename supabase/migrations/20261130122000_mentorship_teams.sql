create table public.mentorship_meeting_connection (
  id boolean primary key default true check (id),
  mode text not null check (mode in ('delegated', 'application')),
  organiser_id uuid not null,
  organiser_label text not null,
  encrypted_credentials text not null,
  connected_at timestamptz not null default now()
);
alter table public.mentorship_meeting_connection enable row level security;
revoke all on public.mentorship_meeting_connection from public, anon, authenticated;
grant select, insert, update, delete on public.mentorship_meeting_connection to service_role;

alter table public.mentorship_classes add column online boolean not null default false;

create table public.mentorship_meetings (
  class_id uuid primary key references public.mentorship_classes(id) on delete restrict,
  transaction_id uuid not null default gen_random_uuid() unique,
  provider_event_id text,
  organiser_id uuid,
  join_url text,
  revision bigint not null default 1,
  state text not null default 'pending' check (state in ('pending', 'ready', 'failed', 'closed')),
  attempts integer not null default 0,
  retry_at timestamptz not null default now(),
  lease_until timestamptz,
  lease_token uuid,
  error_code text
);

alter table public.mentorship_meetings enable row level security;
revoke all on public.mentorship_meetings from public, anon, authenticated;
grant select, insert, update, delete on public.mentorship_meetings to service_role;
grant select (class_id, state, attempts, error_code) on public.mentorship_meetings to authenticated;
create policy meeting_admin_status on public.mentorship_meetings for select to authenticated
using (public.is_admin());
create index mentorship_meetings_retry on public.mentorship_meetings (retry_at)
where state in ('pending', 'failed');

create function public.queue_mentorship_meeting()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (new.online, new.status, new.title, new.description, new.starts_at, new.ends_at)
    is not distinct from (old.online, old.status, old.title, old.description, old.starts_at, old.ends_at) then
    return null;
  end if;

  if new.online and new.status in ('published', 'rescheduled')
    or exists (select 1 from public.mentorship_meetings where class_id = new.id) then
    insert into public.mentorship_meetings (class_id) values (new.id)
    on conflict (class_id) do update
    set revision = public.mentorship_meetings.revision + 1, state = 'pending',
        attempts = 0, retry_at = now(), error_code = null;
  end if;
  return null;
end;
$$;
revoke all on function public.queue_mentorship_meeting() from public, anon, authenticated, service_role;

create trigger queue_mentorship_meeting after insert or update on public.mentorship_classes
for each row execute function public.queue_mentorship_meeting();

create function public.claim_mentorship_meeting_jobs(job_limit integer)
returns setof public.mentorship_meetings
language sql security invoker set search_path = ''
as $$
  update public.mentorship_meetings
  set lease_until = now() + interval '4 minutes', lease_token = gen_random_uuid(),
      attempts = attempts + 1
  where class_id in (
    select class_id from public.mentorship_meetings
    where state in ('pending', 'failed') and retry_at <= now()
      and (lease_until is null or lease_until <= now())
    order by retry_at
    limit least(greatest(job_limit, 1), 5)
    for update skip locked
  )
  returning *;
$$;
revoke all on function public.claim_mentorship_meeting_jobs(integer) from public, anon, authenticated;
grant execute on function public.claim_mentorship_meeting_jobs(integer) to service_role;

create function public.mentorship_join_url(target_class uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select m.join_url
  from public.mentorship_meetings m
  join public.mentorship_classes c on c.id = m.class_id
  where m.class_id = target_class and m.state = 'ready' and c.online
    and c.status in ('published', 'rescheduled') and c.ends_at > now()
    and (
      public.is_mentorship_audience(c.cohort_id, null)
      or exists (
        select 1 from public.mentorship_class_assignments a
        where a.class_id = c.id
          and public.is_mentorship_audience(null, a.enrolment_id)
      )
    );
$$;
revoke all on function public.mentorship_join_url(uuid) from public, anon, service_role;
grant execute on function public.mentorship_join_url(uuid) to authenticated;

create function public.store_mentorship_meeting_connection(
  connection_mode text, organiser uuid, label text, credentials text
) returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(73918263);
  if exists (
    select 1 from public.mentorship_meetings
    where organiser_id <> organiser and state <> 'closed'
  ) then
    raise check_violation using message = 'Close existing meetings before switching organisers.';
  end if;
  insert into public.mentorship_meeting_connection
    (id, mode, organiser_id, organiser_label, encrypted_credentials)
  values (true, connection_mode, organiser, label, credentials)
  on conflict (id) do update set mode = excluded.mode, organiser_id = excluded.organiser_id,
    organiser_label = excluded.organiser_label, encrypted_credentials = excluded.encrypted_credentials,
    connected_at = now();
  update public.mentorship_meetings set retry_at = now() where state = 'failed';
end;
$$;
revoke all on function public.store_mentorship_meeting_connection(text,uuid,text,text) from public, anon, authenticated;
grant execute on function public.store_mentorship_meeting_connection(text,uuid,text,text) to service_role;

create function public.disconnect_mentorship_meeting_connection()
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(73918263);
  if exists (
    select 1 from public.mentorship_meetings m
    join public.mentorship_classes c on c.id = m.class_id
    where m.organiser_id is not null and m.state <> 'closed'
      and (m.state <> 'ready' or c.ends_at > now())
  ) then
    raise check_violation using message = 'Close active meetings before disconnecting.';
  end if;
  delete from public.mentorship_meeting_connection;
end;
$$;
revoke all on function public.disconnect_mentorship_meeting_connection() from public, anon, authenticated;
grant execute on function public.disconnect_mentorship_meeting_connection() to service_role;

create function public.bind_mentorship_meeting_job(target uuid, lease uuid, organiser uuid)
returns boolean
language plpgsql security invoker set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(73918263);
  if not exists (select 1 from public.mentorship_meeting_connection where organiser_id = organiser) then
    return false;
  end if;
  update public.mentorship_meetings set organiser_id = organiser
  where class_id = target and lease_token = lease and (organiser_id is null or organiser_id = organiser);
  return found;
end;
$$;
revoke all on function public.bind_mentorship_meeting_job(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.bind_mentorship_meeting_job(uuid,uuid,uuid) to service_role;

grant select on public.mentorship_classes to service_role;
