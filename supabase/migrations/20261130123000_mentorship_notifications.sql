alter table public.mentorship_classes
  add column reminder_minutes integer[] not null default array[1440,60,15]
    check (cardinality(reminder_minutes) <= 10 and reminder_minutes <@ array[10080, 2880, 1440, 720, 360, 180, 120, 60, 30, 15, 5]),
  add column reminder_email boolean not null default true,
  add column reminder_in_app boolean not null default true;

create table public.mentorship_notifications (
  id uuid primary key default gen_random_uuid(),
  enrolment_id uuid not null references public.mentorship_enrolments(id) on delete cascade,
  event_key text not null,
  title text not null,
  detail text not null default '',
  link text not null default '/dashboard' check (link like '/dashboard%'),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (enrolment_id, event_key)
);
create index mentorship_notification_feed_idx on public.mentorship_notifications (enrolment_id, created_at desc);
create index mentorship_notification_unread_idx on public.mentorship_notifications (enrolment_id) where read_at is null;

alter table public.mentorship_notifications enable row level security;
revoke all on public.mentorship_notifications from public, anon, authenticated;
grant select on public.mentorship_notifications to authenticated;
grant update (read_at) on public.mentorship_notifications to authenticated;
create policy member_notification_read on public.mentorship_notifications for select to authenticated
using (public.is_mentorship_audience(null, enrolment_id));
create policy member_notification_mark_read on public.mentorship_notifications for update to authenticated
using (public.is_mentorship_audience(null, enrolment_id))
with check (public.is_mentorship_audience(null, enrolment_id));

create table public.mentorship_delivery_jobs (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  kind text not null check (kind in ('reminder', 'class', 'resource', 'announcement', 'activation', 'cohort', 'email')),
  entity_id uuid not null,
  enrolment_id uuid references public.mentorship_enrolments(id) on delete cascade,
  due_at timestamptz not null,
  state text not null default 'pending' check (state in ('pending','running','done','cancelled','failed')),
  attempts integer not null default 0,
  lease_token uuid,
  lease_until timestamptz,
  last_error text,
  provider_id text,
  payload jsonb,
  created_at timestamptz not null default now()
);
create index mentorship_delivery_due_idx on public.mentorship_delivery_jobs (due_at)
  where state in ('pending','running');
create index mentorship_delivery_entity_idx on public.mentorship_delivery_jobs (entity_id);
alter table public.mentorship_delivery_jobs enable row level security;
revoke all on public.mentorship_delivery_jobs from public, anon, authenticated;
grant select, insert, update, delete on public.mentorship_delivery_jobs to service_role;

create function public.enqueue_mentorship_notifications()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  key_suffix text := gen_random_uuid()::text;
  offset_minutes integer;
  event_kind text;
begin
  if tg_table_name = 'mentorship_classes' then
    if tg_op = 'UPDATE'
      and (old.status,old.starts_at,old.ends_at,old.reminder_minutes,old.reminder_email,old.reminder_in_app)
        is not distinct from (new.status,new.starts_at,new.ends_at,new.reminder_minutes,new.reminder_email,new.reminder_in_app) then
      return null;
    end if;
    update public.mentorship_delivery_jobs set state = 'cancelled'
    where entity_id = new.id and kind in ('reminder','email') and state in ('pending','running');

    if new.status in ('published','rescheduled','cancelled')
      and (tg_op = 'INSERT' or (old.status,old.starts_at,old.ends_at) is distinct from (new.status,new.starts_at,new.ends_at)) then
      insert into public.mentorship_delivery_jobs (event_key,kind,entity_id,due_at,payload)
      values ('class:' || key_suffix,'class',new.id,now(),jsonb_build_object('status',new.status,'starts_at',new.starts_at,'ends_at',new.ends_at));
    end if;
    if new.status in ('published','rescheduled') and (new.reminder_email or new.reminder_in_app) then
      foreach offset_minutes in array new.reminder_minutes loop
        if new.starts_at - make_interval(mins => offset_minutes) >= now() then
          insert into public.mentorship_delivery_jobs (event_key,kind,entity_id,due_at,payload)
          values ('reminder:' || key_suffix || ':' || offset_minutes,'reminder',new.id,
            new.starts_at - make_interval(mins => offset_minutes),
            jsonb_build_object('starts_at',new.starts_at,'email',new.reminder_email,'in_app',new.reminder_in_app))
          on conflict (event_key) do nothing;
        end if;
      end loop;
    end if;
  elsif tg_table_name = 'mentorship_enrolments' then
    if new.status = 'active' and (tg_op = 'INSERT' or old.status <> 'active') then
      insert into public.mentorship_delivery_jobs (event_key,kind,entity_id,enrolment_id,due_at)
      values ('activation:' || key_suffix,'activation',new.id,new.id,now());
    end if;
    if new.cohort_id is not null and (tg_op = 'INSERT' or old.cohort_id is distinct from new.cohort_id) then
      insert into public.mentorship_delivery_jobs (event_key,kind,entity_id,enrolment_id,due_at,payload)
      values ('cohort:' || key_suffix,'cohort',new.id,new.id,now(),jsonb_build_object('cohort_id',new.cohort_id));
    end if;
  else
    event_kind := case tg_table_name when 'mentorship_resources' then 'resource' else 'announcement' end;
    if tg_op = 'UPDATE' and (old.published_at,old.archived_at) is not distinct from (new.published_at,new.archived_at) then
      return null;
    end if;
    update public.mentorship_delivery_jobs set state = 'cancelled'
    where entity_id = new.id and kind = event_kind and state in ('pending','running');
    if new.published_at is not null and new.archived_at is null then
      insert into public.mentorship_delivery_jobs (event_key,kind,entity_id,due_at)
      values (event_kind || ':' || key_suffix,event_kind,new.id,new.published_at);
    end if;
  end if;
  return null;
end;
$$;
revoke all on function public.enqueue_mentorship_notifications() from public, anon, authenticated, service_role;

create trigger queue_class_notifications after insert or update on public.mentorship_classes
for each row execute function public.enqueue_mentorship_notifications();
create trigger queue_resource_notifications after insert or update on public.mentorship_resources
for each row execute function public.enqueue_mentorship_notifications();
create trigger queue_announcement_notifications after insert or update on public.mentorship_announcements
for each row execute function public.enqueue_mentorship_notifications();
create trigger queue_enrolment_notifications after insert or update on public.mentorship_enrolments
for each row execute function public.enqueue_mentorship_notifications();

create function public.mentorship_delivery_recipients(
  target_cohort uuid, target_enrolment uuid, target_class uuid, programme_wide boolean
)
returns table (enrolment_id uuid, member_email text)
language sql stable security invoker set search_path = ''
as $$
  select e.id, u.email::text
  from public.mentorship_enrolments e
  join public.mentorship_applications a on a.id = e.application_id and a.linked_user_id = e.user_id
  join auth.users u on u.id = e.user_id
  where a.status = 'accepted' and e.status = 'active' and u.email_confirmed_at is not null
    and (target_enrolment is null or e.id = target_enrolment)
    and (
      programme_wide or e.cohort_id = target_cohort or (target_enrolment is not null and target_class is null)
      or exists (
        select 1 from public.mentorship_class_assignments ca
        where ca.class_id = target_class and ca.enrolment_id = e.id
      )
    );
$$;
revoke all on function public.mentorship_delivery_recipients(uuid,uuid,uuid,boolean) from public, anon, authenticated, service_role;

create function public.expand_mentorship_notification_jobs(batch_size integer)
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
      on conflict (enrolment_id,event_key) do nothing;
    end if;
    if email then
      for recipient in select * from public.mentorship_delivery_recipients(cohort,target_member,target_class,programme)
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
revoke all on function public.expand_mentorship_notification_jobs(integer) from public, anon, authenticated;
grant execute on function public.expand_mentorship_notification_jobs(integer) to service_role;

create function public.claim_mentorship_email_jobs(batch_size integer)
returns setof public.mentorship_delivery_jobs
language sql security invoker set search_path = ''
as $$
  update public.mentorship_delivery_jobs
  set state = 'running', attempts = attempts + 1,
      lease_until = now() + interval '4 minutes', lease_token = gen_random_uuid()
  where id in (
    select id from public.mentorship_delivery_jobs
    where kind = 'email' and due_at <= now() and (
      state = 'pending' or (state = 'running' and lease_until <= now())
    ) order by due_at limit least(greatest(batch_size, 1), 25) for update skip locked
  )
  returning *;
$$;
revoke all on function public.claim_mentorship_email_jobs(integer) from public, anon, authenticated;
grant execute on function public.claim_mentorship_email_jobs(integer) to service_role;

create function public.mentorship_email_recipient(job_id uuid, lease uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select r.member_email
  from public.mentorship_delivery_jobs j
  join public.mentorship_classes c on c.id = j.entity_id
  cross join lateral public.mentorship_delivery_recipients(c.cohort_id,j.enrolment_id,c.id,false) r
  where j.id = job_id and j.lease_token = lease and j.state = 'running'
    and c.status in ('published','rescheduled') and c.reminder_email
    and c.starts_at > now() and c.starts_at = (j.payload->>'starts_at')::timestamptz
    and j.created_at > now() - interval '23 hours';
$$;
revoke all on function public.mentorship_email_recipient(uuid,uuid) from public, anon, authenticated;
grant execute on function public.mentorship_email_recipient(uuid,uuid) to service_role;
