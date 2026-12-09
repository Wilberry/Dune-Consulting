begin;
create extension if not exists pgtap with schema extensions;
select extensions.no_plan();
select extensions.is((select file_size_limit::bigint from storage.buckets where id = 'mentorship-resources' and not public), 3145728::bigint, 'larger PDF upload bucket remains private');
select extensions.is((select allowed_mime_types from storage.buckets where id = 'mentorship-resources'), array['application/pdf']::text[], 'the resource bucket only accepts PDFs');

insert into auth.users (id, aud, role, email, email_confirmed_at)
values
  ('41000000-0000-4000-8000-000000000001','authenticated','authenticated','student@example.test',now()),
  ('41000000-0000-4000-8000-000000000002','authenticated','authenticated','unassigned@example.test',now()),
  ('41000000-0000-4000-8000-000000000003','authenticated','authenticated','staff@example.test',now());

update public.profiles set role = 'admin' where id = '41000000-0000-4000-8000-000000000003';

insert into public.mentorship_applications (id, name, email, phone, selected_package, status, linked_user_id)
select id,'Test Member',email,'+2348000000000','Foundation','accepted',id
from auth.users where id in ('41000000-0000-4000-8000-000000000001','41000000-0000-4000-8000-000000000002');

insert into public.mentorship_cohorts (id,name,package)
values ('42000000-0000-4000-8000-000000000001','Field Safety','Foundation');

insert into public.mentorship_enrolments (id,application_id,user_id,package,status,cohort_id)
values
  ('43000000-0000-4000-8000-000000000001','41000000-0000-4000-8000-000000000001','41000000-0000-4000-8000-000000000001','Foundation','active','42000000-0000-4000-8000-000000000001'),
  ('43000000-0000-4000-8000-000000000002','41000000-0000-4000-8000-000000000002','41000000-0000-4000-8000-000000000002','Foundation','active',null);

insert into public.mentorship_classes (id,title,facilitator,starts_at,ends_at,timezone,status,cohort_id,online)
values ('44000000-0000-4000-8000-000000000001','Incident Review','Programme Team',now()+interval '2 days',
  now()+interval '2 days 1 hour','Africa/Lagos','published','42000000-0000-4000-8000-000000000001',true);

insert into public.mentorship_resources (id,title,category,object_path,published_at,cohort_id)
values ('45000000-0000-4000-8000-000000000001','Class workbook','Workbook','45000000-0000-4000-8000-000000000002.pdf',now(),
  '42000000-0000-4000-8000-000000000001');

insert into public.mentorship_announcements (title,body,published_at,cohort_id)
values ('Schedule available','Check your class calendar.',now(),'42000000-0000-4000-8000-000000000001');

select extensions.is((select count(*) from public.mentorship_delivery_jobs where kind='reminder'),3::bigint,'publication queues three default reminders');
select extensions.is((select count(*) from public.mentorship_meetings where state='pending'),1::bigint,'online publication queues a Teams event');
set local role service_role;
select public.expand_mentorship_notification_jobs(30);
select extensions.is((select count(*) from public.mentorship_delivery_jobs where kind='class' and state='pending'),
  1::bigint,'online class notification waits for the Teams meeting');
reset role;

update public.mentorship_meetings set state='ready', provider_event_id='fixture-id',
  join_url='https://teams.microsoft.com/l/meetup-join/fixture'
where class_id='44000000-0000-4000-8000-000000000001';

update public.mentorship_delivery_jobs set due_at = now() where kind='class';
update public.mentorship_delivery_jobs set due_at = now()
where id=(select id from public.mentorship_delivery_jobs where kind='reminder' order by due_at limit 1);

set local role service_role;
select public.expand_mentorship_notification_jobs(30);
select extensions.is(public.expand_mentorship_notification_jobs(30),0,'a second fanout processes no duplicate notifications');
select extensions.is((select count(*) from public.mentorship_delivery_jobs where kind='email'),1::bigint,'only the assigned member is queued for reminder email');
select extensions.is((select count(*) from public.claim_mentorship_email_jobs(5)),1::bigint,'email worker leases the due reminder');
select extensions.is((select count(*) from public.claim_mentorship_email_jobs(5)),0::bigint,'a second worker cannot lease the same reminder');
select extensions.is((select public.mentorship_email_recipient(id,lease_token) from public.mentorship_delivery_jobs where kind='email'),
  'student@example.test','email dispatch revalidates the recipient');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','41000000-0000-4000-8000-000000000001',true);
select extensions.ok(public.mentorship_join_url('44000000-0000-4000-8000-000000000001') is not null,'cohort member can request the Teams join URL');
select extensions.is(public.mentorship_resource_object('45000000-0000-4000-8000-000000000001'),
  '45000000-0000-4000-8000-000000000002.pdf','assigned member can identify the signed-download object');
select extensions.is((select count(*) from public.mentorship_notifications where title='Upcoming class'),1::bigint,'member sees one in-app reminder');
update public.mentorship_notifications set read_at=now() where title='Upcoming class';
select extensions.is((select count(*) from public.mentorship_notifications where title='Upcoming class' and read_at is not null),1::bigint,'member read state persists');
select extensions.throws_ok($$select encrypted_credentials from public.mentorship_meeting_connection$$,'42501',null,'browser roles cannot read provider credentials');

select set_config('request.jwt.claim.sub','41000000-0000-4000-8000-000000000002',true);
select extensions.ok(public.mentorship_join_url('44000000-0000-4000-8000-000000000001') is null,'unassigned member cannot request a Teams join URL');
select extensions.ok(public.mentorship_resource_object('45000000-0000-4000-8000-000000000001') is null,'unassigned member cannot request a private resource object');
select extensions.is((select count(*) from public.mentorship_announcements),0::bigint,'unassigned member cannot read a cohort announcement');
select extensions.is((select count(*) from public.mentorship_notifications where title='Upcoming class'),0::bigint,'members cannot read each other’s reminder');

select set_config('request.jwt.claim.sub','41000000-0000-4000-8000-000000000003',true);
update public.mentorship_classes set starts_at=starts_at+interval '1 hour',ends_at=ends_at+interval '1 hour',status='rescheduled'
where id='44000000-0000-4000-8000-000000000001';
reset role;
select extensions.is((select count(*) from public.mentorship_delivery_jobs where kind='email' and state='cancelled'),1::bigint,'rescheduling cancels previously leased email');
select extensions.is((select count(*) from public.mentorship_delivery_jobs where kind='reminder' and state='pending'),3::bigint,'rescheduling replaces pending reminders');
select extensions.is((select provider_event_id from public.mentorship_meetings),'fixture-id','reschedule retains the same provider event');
select extensions.is((select state from public.mentorship_meetings),'pending','reschedule queues synchronization');

update public.mentorship_classes set status='cancelled' where id='44000000-0000-4000-8000-000000000001';
select extensions.is((select count(*) from public.mentorship_delivery_jobs where kind='reminder' and state='pending'),0::bigint,'cancellation clears obsolete reminders');
set local role authenticated;
select set_config('request.jwt.claim.sub','41000000-0000-4000-8000-000000000001',true);
select extensions.ok(public.mentorship_join_url('44000000-0000-4000-8000-000000000001') is null,'cancelled class hides the join URL immediately');


reset role;
insert into public.mentorship_classes (id,title,facilitator,starts_at,ends_at,timezone,status,cohort_id,online)
values
 ('44000000-0000-4000-8000-000000000002','Test fixture','Programme Team',now()+interval '2 hours',now()+interval '3 hours','Africa/Lagos','published','42000000-0000-4000-8000-000000000001',true),
 ('44000000-0000-4000-8000-000000000003','Business class','Programme Team',now()+interval '2 hours',now()+interval '3 hours','Africa/Lagos','published','42000000-0000-4000-8000-000000000001',true);
insert into public.mentorship_worker_test_classes values
 ('44000000-0000-4000-8000-000000000002','46000000-0000-4000-8000-000000000001',now()+interval '1 hour');
insert into public.mentorship_worker_test_recipients values
 ('44000000-0000-4000-8000-000000000002','43000000-0000-4000-8000-000000000001');
set local role authenticated;
select extensions.throws_ok($$select * from public.claim_mentorship_meeting_jobs(5,'46000000-0000-4000-8000-000000000001')$$,'42501',null,'member cannot claim fixture jobs');
reset role;
set local role service_role;
select extensions.is((select array_agg(class_id) from public.claim_mentorship_meeting_jobs(5,'46000000-0000-4000-8000-000000000001') j),array['44000000-0000-4000-8000-000000000002'::uuid],'scoped worker leases only its fixture class');
select extensions.is((select count(*) from public.claim_mentorship_meeting_jobs(5,'46000000-0000-4000-8000-000000000099')),0::bigint,'unknown scope cannot lease jobs');
select extensions.ok(not exists (select 1 from public.claim_mentorship_meeting_jobs(5) j where class_id='44000000-0000-4000-8000-000000000002'),'normal worker excludes reservations');
reset role;
update public.mentorship_meetings set state='ready',join_url='https://example.test/meeting'
where class_id in ('44000000-0000-4000-8000-000000000002','44000000-0000-4000-8000-000000000003');
update public.mentorship_delivery_jobs set due_at=now()
where kind='reminder' and entity_id in ('44000000-0000-4000-8000-000000000002','44000000-0000-4000-8000-000000000003');
set local role service_role;
select public.expand_mentorship_notification_jobs(30,'46000000-0000-4000-8000-000000000001');
select extensions.is((select count(*) from public.mentorship_delivery_jobs where entity_id='44000000-0000-4000-8000-000000000003' and state <> 'pending'),0::bigint,'scoped fanout leaves business jobs untouched');
select extensions.ok(exists (select 1 from public.mentorship_delivery_jobs where entity_id='44000000-0000-4000-8000-000000000002' and kind='email'),'scoped fanout creates a fixture email');
select extensions.is((select count(*) from public.claim_mentorship_email_jobs(25,'46000000-0000-4000-8000-000000000099')),0::bigint,'unknown scope cannot claim emails');
select extensions.ok((select count(*) from public.claim_mentorship_email_jobs(25,'46000000-0000-4000-8000-000000000001')) > 0,'scoped worker leases fixture emails');
select extensions.ok(exists (select 1 from public.mentorship_delivery_jobs j where j.entity_id='44000000-0000-4000-8000-000000000002' and j.kind='email' and public.mentorship_email_recipient(j.id,j.lease_token,'46000000-0000-4000-8000-000000000001')='student@example.test'),'scoped dispatch revalidates its allowed recipient');
select extensions.ok(not exists (select 1 from public.mentorship_delivery_jobs j where j.entity_id='44000000-0000-4000-8000-000000000002' and j.kind='email' and public.mentorship_email_recipient(j.id,j.lease_token) is not null),'normal dispatch cannot use a fixture lease');
reset role;
update public.mentorship_worker_test_classes set expires_at=now()-interval '1 minute';
set local role service_role;
select extensions.ok(not public.mentorship_worker_class_allowed('44000000-0000-4000-8000-000000000002','46000000-0000-4000-8000-000000000001'),'expired scope cannot act');
select extensions.ok(not public.mentorship_worker_class_allowed('44000000-0000-4000-8000-000000000002',null),'expired scope stays excluded from business claims');

select * from extensions.finish();
rollback;
