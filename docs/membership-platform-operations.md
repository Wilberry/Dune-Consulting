# Membership platform operations

## Preview and Supabase

1. Use Node 22 and install with `npm ci`. Run `npm run verify`. Run `supabase test db` after applying migrations to a disposable Supabase environment. If the checkout has no local CLI configuration, run `supabase init` for that disposable setup.
2. Create a preview Supabase project with its own Auth, database and Storage. Configure `.env.example` values in Vercel Preview. Point `NEXT_PUBLIC_SITE_URL` at a stable HTTPS preview alias.
3. Link the checkout to the confirmed preview using `supabase link --project-ref <preview-ref>`. Review the migration history with `supabase migration list` and preview pending SQL with `supabase db push --dry-run` against that confirmed preview project. Apply with `supabase db push` after verifying the project reference. Apply migrations before making the new routes available. The cohort backfill groups legacy enrolments by trimmed cohort name, programme package and UTC dates. Original cohort fields are retained.
4. Set Supabase Auth Site URL to the environment site URL. Allow the exact auth callback URLs with `next=/dashboard`, `next=/dashboard/update-password` and the existing staff callback. Keep email confirmation enabled and configure SMTP for Auth verification and recovery. PKCE email links must be opened in the browser that started the request.
5. Verify the private `mentorship-resources` bucket and the service-role key. Upload a PDF from the programme admin page and verify that an assigned member can download it and a second member receives an unavailable response. The app signs authorized downloads for 30 seconds. Use a trusted HTTPS URL for larger files. Access policies of external sites govern forwarded URLs.
6. Run end-to-end tests on desktop and mobile with a verified member, an unassigned member, an editor and an administrator. Keep the preview test email addresses and Microsoft organiser separate from production accounts.
7. Set a Resend API key and `MENTORSHIP_FROM_EMAIL` on a verified sending domain. The platform uses transactional sends and a separate sender configuration from newsletter campaigns. Set `ENABLE_PREVIEW_EMAIL_DELIVERY=true` only on an isolated test preview where delivery is authorized.

## Microsoft Entra and Teams

### Delegated connection

1. Register a single-tenant web application in Microsoft Entra. Add the exact callback URI `https://<environment-host>/api/mentorship/teams/callback` under **Web** redirect URIs. Set `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID` and `MICROSOFT_CLIENT_SECRET` in the server environment.
2. Use Microsoft Graph delegated `Calendars.ReadWrite` for event management and `User.Read` for identifying the organiser. The authorization request includes `openid` and `offline_access`. Ask the tenant administrator to grant consent if required by policy.
3. Generate the saved-credentials key using `openssl rand -base64 32` and set `MENTORSHIP_CREDENTIAL_KEY`. In **Mentorship → Microsoft Teams**, choose **Connect Microsoft account** and select a test organiser with an Exchange Online mailbox and a Teams licence. The connection test checks the calendar's allowed online meeting providers.
4. Publish an online class assigned to a test cohort. Wait for a scheduler tick, inspect the Teams synchronization status, then verify the actual event in the organiser mailbox and join from an assigned member account. Reschedule and verify that the original event changes. Cancel and verify that the event disappears and member join is blocked.

### Application connection

1. Register a dedicated single-tenant Entra application. Grant the Microsoft Graph application `Calendars.ReadWrite` permission with administrator consent. Constrain app-only mailbox access to the test organiser through the tenant's Exchange Online application access configuration and verify the effective permissions with the tenant administrator.
2. In **Mentorship → Microsoft Teams**, submit the tenant ID, app ID, client secret and Exchange organiser's Entra object ID. The connection test reads that organiser's calendar and requires support for `teamsForBusiness`.
3. Run the same publish, join, reschedule and cancellation tests. Graph creates calendar events without invited attendees. Programme addressees get access through assigned classes and transactional reminders.

### Provider documentation

- [Microsoft identity platform authorization code flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow)
- [Microsoft identity platform client credentials flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-client-creds-grant-flow)
- [Create a Microsoft Graph event](https://learn.microsoft.com/en-us/graph/api/user-post-events)
- [Update a Microsoft Graph event](https://learn.microsoft.com/en-us/graph/api/event-update)
- [Delete a Microsoft Graph event](https://learn.microsoft.com/en-us/graph/api/event-delete)
- [Microsoft Graph calendar resource](https://learn.microsoft.com/en-us/graph/api/resources/calendar)
- [Exchange Online application RBAC](https://learn.microsoft.com/en-us/exchange/permissions-exo/application-rbac)
- [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys)
- [Supabase Cron](https://supabase.com/docs/guides/cron)

## Supabase Cron

Set a random bearer token of at least 32 characters in `MENTORSHIP_JOB_SECRET` on the app server. Store that same token in Supabase Vault as `mentorship_job_secret` and the exact job endpoint URL as `mentorship_job_url`. Use the Vault UI or another authorized secret store interface. Enable Supabase Cron and the `pg_net` extension on the intended environment.

Register the following once per environment. If the preview is protected, use an explicitly authorized automation access rule for this endpoint.

```sql
select cron.schedule(
  'mentorship-platform',
  '* * * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'mentorship_job_url'),
      headers := jsonb_build_object(
        'Authorization',
        'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'mentorship_job_secret'),
        'Content-Type',
        'application/json'
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $job$
);
```

Check Cron run history and the HTTP response in the project before relying on delivery. A successful tick returns meeting, notification and email counts. A response with `emailConfigured: false` means the server skipped email dispatch. Reminders default to 24 hours, one hour and 15 minutes and are recalculated when the class schedule changes. The worker checks class, assignment and membership immediately before sending and uses Resend idempotency keys within the provider's 24-hour retention window. Keep the scheduler active during app rollouts to avoid missed class windows.

## Deployment and rollback

- Confirm the deployment project and branch. Review existing content and asset audit failures and the acceptance report. Production migrations, environment updates, deployment and merges require explicit approval.
- Rehearse migration, invitation claim, recovery, assignment isolation, cancellation, reminder delivery and rotation in preview. Record actual Graph event and Resend acceptance in the implementation checklist.
- Take a database backup and confirm point-in-time recovery. Record the deployed commit and migration list. Securely back up Auth and private Storage data according to the environment's recovery procedure. A database snapshot does not capture external Graph changes.
- Apply additive migrations first, then release the application and enable the scheduler. Run a smoke test, verify unattended scheduler execution and inspect administrative synchronization status.
- If rollback is necessary, pause scheduling with `select cron.unschedule('mentorship-platform');`, record pending and running jobs and restore the previous app deploy. Leave additive data in place while investigating. Reconcile real calendar events in the organiser mailbox before retrying. A restore to an earlier database snapshot can erase later member changes and recreate uncertainty about deliveries.
- To resume, apply a forward fix where possible, validate migrations against a fresh preview clone and re-enable the scheduler. Avoid deleting outbox or event records to force a retry. Those records retain the provider IDs and delivery idempotency keys.

## Troubleshooting and rotation

- **Connection failure**. Recheck exact redirect URI, mailbox access, tenant policy, consent and Teams eligibility. If the delegated grant is revoked, reconnect using the same organiser. The app removes stored credentials on disconnect. Revoke consent or credentials in Entra separately if needed.
- **Queued meeting**. Check Cron and the job endpoint first. For a failed job, review the displayed sanitized error and resolve permission or configuration issues before retrying. Compare the admin schedule and calendar event if Graph returned an ambiguous create response. The app retains the create transaction ID across retries and binds existing events to the original organiser.
- **Failed reminder**. Check sender verification, preview email settings and Cron. Use the service-only delivery history to inspect state, attempts and the provider reference. The job payload and notifications use authenticated dashboard links. Avoid exporting recipient data or credentials to logs.
- **Application secret rotation**. Add a replacement Entra credential, test and save it for the same organiser in the app, verify a job and retire the previous credential. For delegated mode, update the Vercel server secret, redeploy the preview and test the existing grant. Reconnect if the grant no longer refreshes.
- **Encryption key rotation**. Pause the scheduler and resolve online meetings or keep their organiser available. Rotate the environment key and reconnect using the same organiser to replace the encrypted credential. Test the connection before re-enabling the scheduler. Existing event associations remain in the database.
- **Scheduler token rotation**. Pause the scheduler, replace the Vercel server variable and Vault secret, deploy, test an authorized request and resume Cron.
- **Private PDFs**. Retained historical files allow concurrent edits and rollback. Review unreferenced objects under the private bucket with the service account before approved cleanup.

## Local browser acceptance

Run the optional membership Playwright suite only against a disposable local Auth, PostgREST, PostgreSQL and Mailpit environment. The test refuses non-loopback provider URLs. Configure the normal Supabase public variables and local privileged key, then set `MEMBERSHIP_E2E_LOCAL=true`, `MEMBERSHIP_E2E_MAIL_URL`, `MEMBERSHIP_E2E_ADMIN_EMAIL`, `MEMBERSHIP_E2E_EDITOR_EMAIL` and `MEMBERSHIP_E2E_STAFF_PASSWORD` with test accounts. Seed the two staff roles through the local database. Confirm the Auth redirect allowlist includes the local signup and password-recovery callbacks, then run the membership suite.

```bash
npx playwright test tests/e2e/membership-platform.spec.ts
```

This suite creates test users and programme records in the disposable database. Mailpit validates local Auth mail. Resend and Microsoft Graph acceptance use separate provider test accounts.
