create or replace function public.revoke_mentorship_invitation(target_application uuid)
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

  -- A claim in an older transaction must still see a definitively expired code.
  update public.mentorship_claim_invitations
  set expires_at = '-infinity'::timestamptz
  where application_id = target_application
    and claimed_at is null and expires_at > clock_timestamp();
  if not found then return false; end if;

  insert into public.mentorship_audit (actor_id, entity, entity_id, operation)
  values (auth.uid(), 'mentorship_claim_invitations', target_application, 'REVOKE');
  return true;
end;
$$;
