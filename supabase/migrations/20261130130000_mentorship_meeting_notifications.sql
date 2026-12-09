-- A published online class can appear in the member calendar while Microsoft
-- provisions the event. Its publication notice and reminders wait for a join URL.
alter function public.expand_mentorship_notification_jobs(integer)
  rename to expand_mentorship_notification_jobs_internal;
revoke all on function public.expand_mentorship_notification_jobs_internal(integer)
  from public, anon, authenticated, service_role;

create function public.expand_mentorship_notification_jobs(batch_size integer)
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
  return public.expand_mentorship_notification_jobs_internal(batch_size);
end;
$$;
revoke all on function public.expand_mentorship_notification_jobs(integer) from public, anon, authenticated;
grant execute on function public.expand_mentorship_notification_jobs(integer) to service_role;
