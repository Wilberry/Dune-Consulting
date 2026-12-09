-- Run only against a disposable local Supabase database after ALL migrations.
-- Synthetic users/data are rolled back even when assertions succeed.
begin;

create extension if not exists pgtap with schema extensions;
select extensions.no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'alice@example.test', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'bob@example.test', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'unverified@example.test', '', null, '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('10000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'pending@example.test', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('10000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'declined@example.test', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('10000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'admin@example.test', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('10000000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 'editor@example.test', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

update public.profiles set role = 'admin'
where id = '10000000-0000-4000-8000-000000000006';
update public.profiles set role = 'editor'
where id = '10000000-0000-4000-8000-000000000007';

insert into public.mentorship_applications (
  id, name, email, phone, selected_package, status,
  reason_for_applying, career_goals
) values
  ('20000000-0000-4000-8000-000000000001', 'Alice Applicant', ' ALICE@example.test ', '+234000000001', 'Momentum', 'accepted', 'A sufficiently detailed reason for this test application.', 'A sufficiently detailed career goal for this test application.'),
  ('20000000-0000-4000-8000-000000000002', 'Pending Applicant', 'pending@example.test', '+234000000002', 'Foundation', 'reviewing', 'A sufficiently detailed reason for this test application.', 'A sufficiently detailed career goal for this test application.'),
  ('20000000-0000-4000-8000-000000000003', 'Declined Applicant', 'declined@example.test', '+234000000003', 'Elevation', 'declined', 'A sufficiently detailed reason for this test application.', 'A sufficiently detailed career goal for this test application.'),
  ('20000000-0000-4000-8000-000000000004', 'Unverified Applicant', 'unverified@example.test', '+234000000004', 'Foundation', 'accepted', 'A sufficiently detailed reason for this test application.', 'A sufficiently detailed career goal for this test application.'),
  ('20000000-0000-4000-8000-000000000005', 'Old Applicant', 'historical@example.test', '+234000000005', null, 'accepted', 'A sufficiently detailed reason for this test application.', 'A sufficiently detailed career goal for this test application.'),
  ('20000000-0000-4000-8000-000000000006', 'Bob Applicant', 'bob@example.test', '+234000000006', 'Elevation', 'accepted', 'A sufficiently detailed reason for this test application.', 'A sufficiently detailed career goal for this test application.');

insert into public.mentorship_claim_invitations (
  application_id, token_hash, expires_at, created_by
) values
  ('20000000-0000-4000-8000-000000000001', 'ef16ea81c9eb6c9cf9afbc1802d00822e5dd935026732df84a156dd43a0bc7c4', now() + interval '48 hours', '10000000-0000-4000-8000-000000000006'),
  ('20000000-0000-4000-8000-000000000002', 'fd110488da7ca4eddf198c420e4d40ed2708a55fcdd4f4209e0d09b3e05ccb2d', now() + interval '48 hours', '10000000-0000-4000-8000-000000000006'),
  ('20000000-0000-4000-8000-000000000003', 'eb99566c3fc03382cba604213a8c175d0cce588dfab9723be45e9940baa84a2e', now() + interval '48 hours', '10000000-0000-4000-8000-000000000006'),
  ('20000000-0000-4000-8000-000000000004', 'da6ebd33002941d839c6a18f764e61488302b938512b217e7ce208570c06eb3e', now() + interval '48 hours', '10000000-0000-4000-8000-000000000006'),
  ('20000000-0000-4000-8000-000000000006', 'c3ea0f6ab4c0247b784d8c975b3e9801dd8bd03e3892f2021e6187f535fa7b3c', now() - interval '1 minute', '10000000-0000-4000-8000-000000000006');

select extensions.ok(
  not has_function_privilege('authenticated', 'public.claim_my_mentorship_application()', 'EXECUTE'),
  'email-only claiming is revoked'
);
select extensions.ok(
  has_function_privilege('authenticated', 'public.claim_mentorship_with_code(text)', 'EXECUTE'),
  'only the new token RPC is available to signed-in users'
);
select extensions.ok(
  not has_function_privilege('anon', 'public.claim_mentorship_with_code(text)', 'EXECUTE'),
  'anonymous clients cannot invoke invitation claims'
);
select extensions.ok(
  not has_table_privilege('authenticated', 'public.mentorship_claim_invitations', 'SELECT'),
  'invitation hashes are private even for signed-in users'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);

select extensions.is(
  public.claim_mentorship_with_code('ef16ea81c9eb6c9cf9afbc1802d00822e5dd935026732df84a156dd43a0bc7c4'),
  'invalid',
  'another signed-in user cannot steal Alice invitation'
);
select extensions.is(
  public.claim_mentorship_with_code('c3ea0f6ab4c0247b784d8c975b3e9801dd8bd03e3892f2021e6187f535fa7b3c'),
  'invalid',
  'expired invitation cannot link a user'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select extensions.is(
  public.claim_mentorship_with_code('da6ebd33002941d839c6a18f764e61488302b938512b217e7ce208570c06eb3e'),
  'invalid',
  'unverified account cannot claim its invitation'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select extensions.is(
  public.claim_mentorship_with_code('fd110488da7ca4eddf198c420e4d40ed2708a55fcdd4f4209e0d09b3e05ccb2d'),
  'invalid',
  'pending applicant cannot claim'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000005', true);
select extensions.is(
  public.claim_mentorship_with_code('eb99566c3fc03382cba604213a8c175d0cce588dfab9723be45e9940baa84a2e'),
  'invalid',
  'rejected applicant cannot claim'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select extensions.is(
  public.claim_mentorship_with_code('ef16ea81c9eb6c9cf9afbc1802d00822e5dd935026732df84a156dd43a0bc7c4'),
  'claimed',
  'accepted verified user with private token links successfully'
);
select extensions.is(
  public.claim_mentorship_with_code('ef16ea81c9eb6c9cf9afbc1802d00822e5dd935026732df84a156dd43a0bc7c4'),
  'already_claimed',
  'same account retry is idempotent'
);
select extensions.is(
  (select count(*) from public.mentorship_enrolments where user_id = auth.uid()),
  1::bigint,
  'claim creates exactly one enrolment'
);
select extensions.is(
  (select package from public.mentorship_enrolments where user_id = auth.uid()),
  'Momentum',
  'package comes from the reviewed application'
);
select extensions.is(
  (select count(*) from public.mentorship_applications where linked_user_id = auth.uid()),
  1::bigint,
  'mentee can read own linked application'
);
select extensions.throws_ok(
  $$select count(*) from public.mentorship_claim_invitations$$,
  '42501',
  'permission denied for table mentorship_claim_invitations',
  'no authenticated user can read invitation hashes'
);
select extensions.throws_ok(
  $$update public.mentorship_enrolments set status = 'completed' where user_id = auth.uid()$$,
  '42501', null,
  'authenticated clients cannot bypass the lifecycle mutation function'
);
select extensions.is(
  (select status from public.mentorship_enrolments where user_id = auth.uid()),
  'active',
  'mentee cannot self-certify progress'
);
select extensions.lives_ok(
  $$update public.profiles set role = 'admin' where id = auth.uid()$$,
  'mentee staff privilege change is filtered by RLS'
);
select extensions.is(
  (select role from public.profiles where id = auth.uid()),
  null::text,
  'mentee remains unprivileged'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select extensions.is(
  (select count(*) from public.mentorship_enrolments where user_id = '10000000-0000-4000-8000-000000000001'),
  0::bigint,
  'Bob cannot read Alice enrolment'
);
select extensions.is(
  public.claim_mentorship_with_code('ef16ea81c9eb6c9cf9afbc1802d00822e5dd935026732df84a156dd43a0bc7c4'),
  'invalid',
  'consumed invitation is not transferable'
);

reset role;
select extensions.is(
  (select linked_user_id from public.mentorship_applications
   where id = '20000000-0000-4000-8000-000000000001'),
  '10000000-0000-4000-8000-000000000001'::uuid,
  'application owner is immutable Supabase Auth UUID'
);
select extensions.ok(
  has_function_privilege('authenticated', 'public.can_manage_articles()', 'EXECUTE'),
  'pre-existing admin/editor role helper remains granted'
);
select extensions.ok(
  not has_table_privilege('authenticated', 'public.mentorship_claim_invitations', 'UPDATE'),
  'even editors cannot update invitation digests through the browser'
);
select extensions.ok(
  not has_function_privilege('anon', 'public.update_mentee_display_name(text)', 'EXECUTE'),
  'anonymous clients cannot call mentee profile updates'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select extensions.lives_ok(
  $$select public.update_mentee_display_name('Alice Updated')$$,
  'approved mentees can change their own display name'
);
select extensions.is(
  (select full_name from public.profiles where id = auth.uid()),
  'Alice Updated',
  'display-name update affects only the signed-in profile'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select extensions.throws_ok(
  $$select public.update_mentee_display_name('Not Enrolled')$$,
  'P0001',
  'Invalid profile update',
  'unlinked account cannot edit a mentee profile'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000007', true);
select extensions.lives_ok(
  $$update public.mentorship_applications set status = 'accepted' where id = '20000000-0000-4000-8000-000000000002'$$,
  'editor status update is RLS filtered'
);
reset role;
select extensions.is(
  (select status from public.mentorship_applications where id = '20000000-0000-4000-8000-000000000002'),
  'reviewing',
  'editors cannot approve applicants'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000006', true);
select extensions.lives_ok(
  $$update public.mentorship_applications set status = 'accepted' where id = '20000000-0000-4000-8000-000000000002'$$,
  'admin can review applicants'
);
select extensions.is(
  (select status from public.mentorship_applications where id = '20000000-0000-4000-8000-000000000002'),
  'accepted',
  'admin review persisted under RLS'
);
reset role;
update public.mentorship_applications
set status='declined'
where id='20000000-0000-4000-8000-000000000004';
reset role;
select extensions.ok(
  (select expires_at <= now()
   from public.mentorship_claim_invitations
   where application_id = '20000000-0000-4000-8000-000000000004'),
  'withdrawn application invitation is immediately invalidated'
);
update public.mentorship_applications
set status='accepted'
where id='20000000-0000-4000-8000-000000000004';
select extensions.ok(
  (select expires_at <= now()
   from public.mentorship_claim_invitations
   where application_id = '20000000-0000-4000-8000-000000000004'),
  'reapproving an application does not resurrect an old invitation'
);
select extensions.ok(
  not has_function_privilege('anon', 'public.issue_mentorship_invitation(uuid,text)', 'EXECUTE'),
  'anonymous clients cannot issue invitations'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000007', true);
select extensions.is(
  public.issue_mentorship_invitation(
    '20000000-0000-4000-8000-000000000006',
    '8198f05c28f5d6dceee8b285e682d8d022f271a16286f048160b0683af45da2f'
  ),
  false,
  'editors cannot issue staff-only invitation codes'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select extensions.is(
  public.issue_mentorship_invitation(
    '20000000-0000-4000-8000-000000000006',
    '8198f05c28f5d6dceee8b285e682d8d022f271a16286f048160b0683af45da2f'
  ),
  false,
  'unprivileged mentees cannot generate their own invite'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000006', true);
select extensions.is(
  public.issue_mentorship_invitation(
    '20000000-0000-4000-8000-000000000006',
    '8198f05c28f5d6dceee8b285e682d8d022f271a16286f048160b0683af45da2f'
  ),
  true,
  'administrator can issue a code for an accepted unlinked application'
);
select extensions.is(
  public.issue_mentorship_invitation(
    '20000000-0000-4000-8000-000000000006',
    '7f26c9a909713af307392a0be523e2b4493d33c9a983d8bb2ef5adef5b2f9450'
  ),
  true,
  'new admin invitation supersedes earlier unclaimed invitation'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select extensions.is(
  public.claim_mentorship_with_code(
    '8198f05c28f5d6dceee8b285e682d8d022f271a16286f048160b0683af45da2f'
  ),
  'invalid',
  'superseded invite cannot be redeemed'
);
select extensions.is(
  public.claim_mentorship_with_code(
    '7f26c9a909713af307392a0be523e2b4493d33c9a983d8bb2ef5adef5b2f9450'
  ),
  'claimed',
  'issued invite can be redeemed by the approved verified applicant'
);
select extensions.is(
  (select package from public.mentorship_enrolments where user_id = auth.uid()),
  'Elevation',
  'new invitation links the correct package and applicant'
);
reset role;
insert into public.mentorship_classes
  (id, title, facilitator, starts_at, ends_at, timezone, status)
values
  ('30000000-0000-4000-8000-000000000001', 'Alice class', 'Facilitator', now(), now() + interval '1 hour', 'Africa/Lagos', 'published'),
  ('30000000-0000-4000-8000-000000000002', 'Alice draft', 'Facilitator', now(), now() + interval '1 hour', 'Africa/Lagos', 'draft');

insert into public.mentorship_class_assignments (class_id, enrolment_id)
select c.id, e.id from public.mentorship_classes c
cross join public.mentorship_enrolments e
where e.user_id = '10000000-0000-4000-8000-000000000001';

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select extensions.is((select count(*) from public.mentorship_classes), 0::bigint, 'unassigned active member sees no classes');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select extensions.is((select count(*) from public.mentorship_classes), 1::bigint, 'assigned active member sees only their published class');
select extensions.is((select count(*) from public.mentorship_audit), 0::bigint, 'members cannot read administrative history');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000007', true);
select extensions.throws_ok(
  $$select public.manage_mentorship_enrolment('20000000-0000-4000-8000-000000000001', 'paused', null)$$,
  '42501', null, 'editors cannot manage enrolments'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000006', true);
select extensions.lives_ok(
  $$select public.manage_mentorship_enrolment(
    (select id from public.mentorship_enrolments where user_id = '10000000-0000-4000-8000-000000000001'),
    'paused', null
  )$$,
  'administrator can pause membership'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select extensions.is((select count(*) from public.mentorship_classes), 0::bigint, 'suspension immediately removes class access');

reset role;
insert into auth.users (id,email,email_confirmed_at)
values ('10000000-0000-4000-8000-000000000008','revoked@example.test',now());
insert into public.mentorship_applications (id,name,email,phone,selected_package,status)
values ('20000000-0000-4000-8000-000000000008','Revoked Applicant','revoked@example.test','+2348000000000','Foundation','accepted');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
select extensions.ok(public.issue_mentorship_invitation(
  '20000000-0000-4000-8000-000000000008',repeat('a',64)), 'administrator can issue an invitation for the revocation scenario');
select extensions.ok(public.revoke_mentorship_invitation(
  '20000000-0000-4000-8000-000000000008'), 'administrator can revoke an outstanding invitation');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000008',true);
select extensions.is(public.claim_mentorship_with_code(repeat('a',64)),'invalid',
  'a verified accepted applicant cannot redeem a revoked invitation');
select extensions.is((select count(*) from public.mentorship_enrolments where user_id=auth.uid()),0::bigint,
  'revocation leaves the applicant unlinked');

select * from extensions.finish();
rollback;
