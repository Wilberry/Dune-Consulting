grant select (id, kind, entity_id, state, attempts, last_error, due_at) on public.mentorship_delivery_jobs to authenticated;
create policy mentor_admin_delivery_status on public.mentorship_delivery_jobs for select to authenticated
using (public.is_admin());

create function public.mentorship_joinable_class_ids(class_ids uuid[])
returns setof uuid
language sql stable security invoker set search_path = ''
as $$
  select distinct class_id
  from unnest(class_ids) as candidates(class_id)
  where public.mentorship_join_url(class_id) is not null;
$$;
revoke all on function public.mentorship_joinable_class_ids(uuid[]) from public, anon, service_role;
grant execute on function public.mentorship_joinable_class_ids(uuid[]) to authenticated;
