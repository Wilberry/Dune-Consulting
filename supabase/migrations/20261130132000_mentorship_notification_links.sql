create or replace function public.set_mentorship_notification_source()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  select j.kind, case when j.kind = 'cohort' then (j.payload->>'cohort_id')::uuid else j.entity_id end
  into new.entity_kind, new.entity_id
  from public.mentorship_delivery_jobs j where j.event_key = new.event_key;
  if new.entity_kind = 'announcement' then
    new.link := '/dashboard/programme/announcements#announcement-' || new.entity_id;
  end if;
  return new;
end;
$$;

update public.mentorship_notifications
set link = '/dashboard/programme/announcements#announcement-' || entity_id
where entity_kind = 'announcement' and entity_id is not null;
