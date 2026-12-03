-- Keep existing application/status reads available to inactive members.
-- Private programme policies must additionally require active membership.
create function public.has_active_mentorship_membership()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.mentorship_enrolments e
    join public.mentorship_applications a on a.id = e.application_id
    join auth.users u on u.id = e.user_id
    where e.user_id = auth.uid()
      and a.linked_user_id = auth.uid()
      and a.status = 'accepted'
      and e.status = 'active'
      and u.email_confirmed_at is not null
  );
$$;

alter function public.has_active_mentorship_membership() owner to postgres;
revoke all on function public.has_active_mentorship_membership() from public, anon, service_role;
grant execute on function public.has_active_mentorship_membership() to authenticated;
