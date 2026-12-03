-- Acceptance scopes are provisioned by a trusted operator before publishing
-- fixture classes. End a run by cancelling its jobs, then remove its scope.
create table public.mentorship_worker_test_classes (
  class_id uuid primary key references public.mentorship_classes(id) on delete cascade,
  run_id uuid not null,
  expires_at timestamptz not null
);
create table public.mentorship_worker_test_recipients (
  class_id uuid not null references public.mentorship_worker_test_classes(class_id) on delete cascade,
  enrolment_id uuid not null references public.mentorship_enrolments(id) on delete cascade,
  primary key (class_id, enrolment_id)
);
alter table public.mentorship_worker_test_classes enable row level security;
alter table public.mentorship_worker_test_recipients enable row level security;
revoke all on public.mentorship_worker_test_classes, public.mentorship_worker_test_recipients from public, anon, authenticated, service_role;
grant select on public.mentorship_worker_test_classes, public.mentorship_worker_test_recipients to service_role;

-- A reserved class stays excluded from normal processing after expiry.
create function public.mentorship_worker_class_allowed(target_class uuid, test_run uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select case when test_run is null then not exists (
    select 1 from public.mentorship_worker_test_classes x where x.class_id = target_class
  ) else exists (
    select 1 from public.mentorship_worker_test_classes x
    join public.mentorship_worker_test_recipients r on r.class_id = x.class_id
    where x.class_id = target_class and x.run_id = test_run and x.expires_at > now()
  ) end;
$$;
create function public.mentorship_worker_recipient_allowed(target_class uuid, target_enrolment uuid, test_run uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.mentorship_worker_class_allowed(target_class, test_run)
    and (test_run is null or exists (
      select 1 from public.mentorship_worker_test_recipients r
      where r.class_id = target_class and r.enrolment_id = target_enrolment
    ));
$$;
revoke all on function public.mentorship_worker_class_allowed(uuid, uuid),
  public.mentorship_worker_recipient_allowed(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.mentorship_worker_class_allowed(uuid, uuid),
  public.mentorship_worker_recipient_allowed(uuid, uuid, uuid) to service_role;


create function public.claim_mentorship_meeting_jobs(job_limit integer, test_run uuid)
returns setof public.mentorship_meetings
language sql security invoker set search_path = ''
as $$
  update public.mentorship_meetings
  set lease_until = now() + interval '4 minutes', lease_token = gen_random_uuid(),
      attempts = attempts + 1
  where class_id in (
    select class_id from public.mentorship_meetings
    where state in ('pending', 'failed') and retry_at <= now()
      and public.mentorship_worker_class_allowed(class_id, test_run)
      and (lease_until is null or lease_until <= now())
    order by retry_at
    limit least(greatest(job_limit, 1), 5)
    for update skip locked
  )
  returning *;
$$;

create function public.expand_mentorship_notification_jobs_internal(batch_size integer, test_run uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  job public.mentorship_delivery_jobs%rowtype;
  class public.mentorship_classes%rowtype;
  resource public.mentorship_resources%rowtype;
  announcement public.mentorship_announcements%rowtype;
  member public.mentorship_enrolments%rowtype;
  recipient record;
  cohort uuid;
  target_member uuid;
  target_class uuid;
  programme boolean;
  in_app boolean;
  email boolean;
  message text;
  body text;
  url text;
  processed integer := 0;
begin
  for job in
    select * from public.mentorship_delivery_jobs
    where state = 'pending' and kind <> 'email' and due_at <= now()
      and ((kind in ('class','reminder') and public.mentorship_worker_class_allowed(entity_id, test_run))
        or (kind not in ('class','reminder') and test_run is null))
    order by due_at limit least(greatest(batch_size, 1), 100) for update skip locked
  loop
    cohort := null;
    target_class := null;
    target_member := job.enrolment_id;
    programme := false;
    in_app := true;
    email := false;
    body := '';
    url := '/dashboard';

    if job.kind in ('class','reminder') then
      select * into class from public.mentorship_classes where id = job.entity_id;
      if not found or class.starts_at is distinct from (job.payload->>'starts_at')::timestamptz
        or (job.kind = 'class' and (class.status <> job.payload->>'status' or class.ends_at is distinct from (job.payload->>'ends_at')::timestamptz))
        or (job.kind = 'reminder' and (class.status not in ('published','rescheduled') or class.starts_at <= now())) then
        update public.mentorship_delivery_jobs set state = 'cancelled' where id = job.id;
        continue;
      end if;
      cohort := class.cohort_id;
      target_class := class.id;
      url := '/dashboard/programme/classes#class-' || class.id;
      message := case when job.kind = 'reminder' then 'Upcoming class'
        when class.status = 'cancelled' then 'Class cancelled'
        when class.status = 'rescheduled' then 'Class rescheduled' else 'New class published' end;
      body := class.title;
      if job.kind = 'reminder' then
        in_app := (job.payload->>'in_app')::boolean;
        email := (job.payload->>'email')::boolean;
      end if;
    elsif job.kind = 'resource' then
      select * into resource from public.mentorship_resources where id = job.entity_id;
      if not found or resource.archived_at is not null or resource.published_at is distinct from job.due_at then
        update public.mentorship_delivery_jobs set state = 'cancelled' where id = job.id;
        continue;
      end if;
      cohort := resource.cohort_id;
      target_member := resource.enrolment_id;
      message := 'New learning resource';
      body := resource.title;
      url := '/dashboard/programme/resources';
    elsif job.kind = 'announcement' then
      select * into announcement from public.mentorship_announcements where id = job.entity_id;
      if not found or announcement.archived_at is not null or announcement.published_at is distinct from job.due_at then
        update public.mentorship_delivery_jobs set state = 'cancelled' where id = job.id;
        continue;
      end if;
      cohort := announcement.cohort_id;
      programme := cohort is null;
      message := 'New announcement';
      body := announcement.title;
      url := '/dashboard/programme/announcements';
    elsif job.kind = 'cohort' then
      select * into member from public.mentorship_enrolments where id = job.entity_id;
      if not found or member.cohort_id is distinct from (job.payload->>'cohort_id')::uuid then
        update public.mentorship_delivery_jobs set state = 'cancelled' where id = job.id;
        continue;
      end if;
      select name into body from public.mentorship_cohorts where id = member.cohort_id;
      message := 'Cohort assignment updated';
    else
      message := 'Your membership is active';
    end if;

    if in_app then
      insert into public.mentorship_notifications (enrolment_id,event_key,title,detail,link)
      select r.enrolment_id,job.event_key,message,coalesce(body,''),url
      from public.mentorship_delivery_recipients(cohort,target_member,target_class,programme) r
      where public.mentorship_worker_recipient_allowed(target_class,r.enrolment_id,test_run)
      on conflict (enrolment_id,event_key) do nothing;
    end if;
    if email then
      for recipient in select r.* from public.mentorship_delivery_recipients(cohort,target_member,target_class,programme) r
        where public.mentorship_worker_recipient_allowed(target_class,r.enrolment_id,test_run)
      loop
        insert into public.mentorship_delivery_jobs (event_key,kind,entity_id,enrolment_id,due_at,payload)
        values (job.event_key || ':email:' || recipient.enrolment_id,'email',job.entity_id,recipient.enrolment_id,now(),
          jsonb_build_object('starts_at',class.starts_at,'title',class.title,'timezone',class.timezone,'link',url))
        on conflict (event_key) do nothing;
      end loop;
    end if;
    update public.mentorship_delivery_jobs set state = 'done' where id = job.id;
    processed := processed + 1;
  end loop;
  return processed;
end;
$$;

revoke all on function public.expand_mentorship_notification_jobs_internal(integer,uuid) from public, anon, authenticated, service_role;

create function public.expand_mentorship_notification_jobs(batch_size integer, test_run uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
begin
  with blocked as (
    select j.id, c.starts_at, c.ends_at, j.kind
    from public.mentorship_delivery_jobs j
    join public.mentorship_classes c on c.id = j.entity_id
    where j.state = 'pending' and j.due_at <= now()
      and j.kind in ('class','reminder')
      and public.mentorship_worker_class_allowed(j.entity_id, test_run)
      and c.status in ('published','rescheduled') and c.online
      and c.starts_at = (j.payload->>'starts_at')::timestamptz
      and not exists (
        select 1 from public.mentorship_meetings m
        where m.class_id = c.id and m.state = 'ready' and m.join_url is not null
      )
    for update of j skip locked
  )
  update public.mentorship_delivery_jobs j
  set due_at = now() + interval '30 seconds',
      state = case when (blocked.kind = 'reminder' and blocked.starts_at <= now())
        or blocked.ends_at <= now() then 'cancelled' else 'pending' end
  from blocked where j.id = blocked.id;
  return public.expand_mentorship_notification_jobs_internal(batch_size,test_run);
end;
$$;

create function public.claim_mentorship_email_jobs(batch_size integer, test_run uuid)
returns setof public.mentorship_delivery_jobs
language sql security invoker set search_path = ''
as $$
  update public.mentorship_delivery_jobs
  set state = 'running', attempts = attempts + 1,
      lease_until = now() + interval '4 minutes', lease_token = gen_random_uuid()
  where id in (
    select id from public.mentorship_delivery_jobs
    where kind = 'email' and due_at <= now()
      and public.mentorship_worker_recipient_allowed(entity_id,enrolment_id,test_run)
      and (
      state = 'pending' or (state = 'running' and lease_until <= now())
    ) order by due_at limit least(greatest(batch_size, 1), 25) for update skip locked
  )
  returning *;
$$;

create function public.mentorship_email_recipient(job_id uuid, lease uuid, test_run uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select r.member_email
  from public.mentorship_delivery_jobs j
  join public.mentorship_classes c on c.id = j.entity_id
  cross join lateral public.mentorship_delivery_recipients(c.cohort_id,j.enrolment_id,c.id,false) r
  where j.id = job_id and j.lease_token = lease and j.state = 'running'
    and public.mentorship_worker_recipient_allowed(j.entity_id,j.enrolment_id,test_run)
    and c.status in ('published','rescheduled') and c.reminder_email
    and c.starts_at > now() and c.starts_at = (j.payload->>'starts_at')::timestamptz
    and j.created_at > now() - interval '23 hours';
$$;

revoke all on function public.claim_mentorship_meeting_jobs(integer, uuid) from public, anon, authenticated;
grant execute on function public.claim_mentorship_meeting_jobs(integer, uuid) to service_role;
create or replace function public.claim_mentorship_meeting_jobs(job_limit integer)
returns setof public.mentorship_meetings language sql security invoker set search_path = ''
as $$ select * from public.claim_mentorship_meeting_jobs(job_limit,null::uuid) $$;

revoke all on function public.expand_mentorship_notification_jobs(integer, uuid) from public, anon, authenticated;
grant execute on function public.expand_mentorship_notification_jobs(integer, uuid) to service_role;
create or replace function public.expand_mentorship_notification_jobs(batch_size integer)
returns integer language sql security invoker set search_path = ''
as $$ select public.expand_mentorship_notification_jobs(batch_size,null::uuid) $$;

revoke all on function public.claim_mentorship_email_jobs(integer, uuid) from public, anon, authenticated;
grant execute on function public.claim_mentorship_email_jobs(integer, uuid) to service_role;
create or replace function public.claim_mentorship_email_jobs(batch_size integer)
returns setof public.mentorship_delivery_jobs language sql security invoker set search_path = ''
as $$ select * from public.claim_mentorship_email_jobs(batch_size,null::uuid) $$;

revoke all on function public.mentorship_email_recipient(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.mentorship_email_recipient(uuid, uuid, uuid) to service_role;
create or replace function public.mentorship_email_recipient(job_id uuid, lease uuid)
returns text language sql security invoker set search_path = ''
as $$ select public.mentorship_email_recipient(job_id,lease,null::uuid) $$;

create function public.bind_mentorship_meeting_job(target uuid, lease uuid, organiser uuid, test_run uuid)
returns boolean language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.mentorship_worker_class_allowed(target, test_run) then return false; end if;
  return public.bind_mentorship_meeting_job(target,lease,organiser);
end;
$$;
revoke all on function public.bind_mentorship_meeting_job(uuid,uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.bind_mentorship_meeting_job(uuid,uuid,uuid,uuid) to service_role;
