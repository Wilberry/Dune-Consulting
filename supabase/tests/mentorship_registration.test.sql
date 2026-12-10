begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select extensions.no_plan();

insert into public.mentorship_applications (name,email,phone,selected_package,status)
values ('Existing applicant', 'direct-registration@example.test', '+2348000000000', 'Elevation', 'accepted');

insert into auth.users (id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
values
  ('78000000-0000-4000-8000-000000000001','authenticated','authenticated','direct-registration@example.test',now(),
    '{"dune_mentorship_registration":"Foundation"}','{"full_name":"Ṣadé Adebọ́lá","phone":"+2348000000001"}'),
  ('78000000-0000-4000-8000-000000000002','authenticated','authenticated','other-registration@example.test',now(),
    '{"dune_mentorship_registration":"Momentum"}','{"full_name":"Other Member","phone":"+2348000000001"}'),
  ('78000000-0000-4000-8000-000000000003','authenticated','authenticated','registration-staff@example.test',now(),
    '{}','{"dune_mentorship_registration":"Elevation","full_name":"Administrator"}'),
  ('78000000-0000-4000-8000-000000000004','authenticated','authenticated','registration-editor@example.test',now(),
    '{}','{"full_name":"Editor"}');

-- GoTrue may save admin metadata separately from the initial account row.
insert into auth.users (id,aud,role,email,raw_user_meta_data)
values ('78000000-0000-4000-8000-000000000005','authenticated','authenticated','delayed-registration@example.test',
  '{"full_name":"Delayed Member","phone":"+2348000000001"}');
update auth.users set raw_app_meta_data = '{"dune_mentorship_registration":"Elevation"}'
where id='78000000-0000-4000-8000-000000000005';
select extensions.is((select count(*) from public.mentorship_enrolments
  where user_id='78000000-0000-4000-8000-000000000005'),0::bigint,'enrolment waits for both administrative metadata and Auth confirmation');
update auth.users set email_confirmed_at = now() where id='78000000-0000-4000-8000-000000000005';
update auth.users set raw_app_meta_data = raw_app_meta_data where id='78000000-0000-4000-8000-000000000005';
select extensions.is((select count(*) from public.mentorship_enrolments
  where user_id='78000000-0000-4000-8000-000000000005' and package='Elevation'),1::bigint,'GoTrue metadata update provisions the selected plan once');

update public.profiles set role = 'admin' where id = '78000000-0000-4000-8000-000000000003';
update public.profiles set role = 'editor' where id = '78000000-0000-4000-8000-000000000004';

select extensions.is((select count(*) from public.mentorship_applications
  where email='direct-registration@example.test' and linked_user_id is null),1::bigint,'prior application with matching email stays unlinked');
select extensions.is((select count(*) from public.mentorship_applications
  where linked_user_id='78000000-0000-4000-8000-000000000001' and registration_source='direct'),1::bigint,'direct registration creates its own application');
select extensions.is((select count(*) from public.mentorship_enrolments
  where user_id='78000000-0000-4000-8000-000000000003'),0::bigint,'ordinary user metadata cannot provision a membership');

create temporary table enrolment_refs as
select id,user_id from public.mentorship_enrolments
where user_id in ('78000000-0000-4000-8000-000000000001','78000000-0000-4000-8000-000000000002');
grant select on enrolment_refs to authenticated, anon;
create temporary table certificate_ref (id uuid);
grant select, insert on certificate_ref to authenticated, anon;

set local role authenticated;
select set_config('request.jwt.claim.sub','78000000-0000-4000-8000-000000000001',true);
select extensions.ok(public.has_active_mentorship_membership(),'direct registration is immediately active');
select extensions.is(public.upgrade_mentorship_plan((select id from enrolment_refs where user_id=auth.uid()),'Momentum'),'upgraded','member can upgrade their own plan');
select extensions.is(public.upgrade_mentorship_plan((select id from enrolment_refs where user_id=auth.uid()),'Momentum'),'unchanged','repeated upgrade is idempotent');
select extensions.is(public.upgrade_mentorship_plan((select id from enrolment_refs where user_id=auth.uid()),'Foundation'),'invalid','members cannot downgrade with the upgrade RPC');
select extensions.throws_ok($$select public.upgrade_mentorship_plan((select id from enrolment_refs where user_id<>auth.uid()),'Elevation')$$,'42501',null,'members cannot upgrade another account');
select extensions.throws_ok($$select public.issue_mentorship_certificate((select id from enrolment_refs where user_id=auth.uid()))$$,'42501',null,'members cannot issue certificates');

select set_config('request.jwt.claim.sub','78000000-0000-4000-8000-000000000004',true);
select extensions.throws_ok($$select public.upgrade_mentorship_plan((select id from enrolment_refs where user_id='78000000-0000-4000-8000-000000000001'),'Elevation')$$,'42501',null,'editors cannot perform staff upgrades');
select extensions.throws_ok($$select public.issue_mentorship_certificate((select id from enrolment_refs where user_id='78000000-0000-4000-8000-000000000001'))$$,'42501',null,'editors cannot issue certificates');

select set_config('request.jwt.claim.sub','78000000-0000-4000-8000-000000000003',true);
select extensions.is(public.upgrade_mentorship_plan((select id from enrolment_refs where user_id='78000000-0000-4000-8000-000000000001'),'Elevation'),'upgraded','administrator can grant an upgrade');
select extensions.throws_ok($$select public.issue_mentorship_certificate((select id from enrolment_refs where user_id='78000000-0000-4000-8000-000000000001'))$$,'23514',null,'administrator must record successful completion first');
select public.manage_mentorship_enrolment((select id from enrolment_refs where user_id='78000000-0000-4000-8000-000000000001'),'completed',null);
insert into certificate_ref select public.issue_mentorship_certificate((select id from enrolment_refs where user_id='78000000-0000-4000-8000-000000000001'));
select extensions.is(public.issue_mentorship_certificate((select id from enrolment_refs where user_id='78000000-0000-4000-8000-000000000001')),(select id from certificate_ref),'certificate issuance is idempotent');

select set_config('request.jwt.claim.sub','78000000-0000-4000-8000-000000000001',true);
select extensions.is((select count(id) from public.mentorship_certificates),1::bigint,'completed member sees their certificate');
select extensions.ok(not public.has_active_mentorship_membership(),'completed member does not regain active programme access');
select set_config('request.jwt.claim.sub','78000000-0000-4000-8000-000000000002',true);
select extensions.is((select count(id) from public.mentorship_certificates),0::bigint,'another member cannot read certificates');

reset role;
set local role anon;
select extensions.throws_ok($$select id from public.mentorship_certificates$$,'42501',null,'public role cannot enumerate certificate IDs');
select extensions.is((select recipient_name from public.verify_mentorship_certificate((select id from certificate_ref))),'Ṣadé Adebọ́lá','anyone with verification code can confirm the issued name');
select extensions.is((select package from public.verify_mentorship_certificate((select id from certificate_ref))),'Elevation','verification records the completion plan');
select extensions.is((select count(*) from public.verify_mentorship_certificate('78000000-0000-4000-8000-000000000000')),0::bigint,'unknown verification code returns no record');

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','78000000-0000-4000-8000-000000000003',true);
select extensions.ok(public.revoke_mentorship_certificate((select id from enrolment_refs where user_id='78000000-0000-4000-8000-000000000001')),'staff can invalidate an issued certificate');
reset role;
set local role anon;
select extensions.ok(not valid and recipient_name is null,'revoked certificates disclose no recipient name')
from public.verify_mentorship_certificate((select id from certificate_ref));
reset role;

select * from extensions.finish();
rollback;
