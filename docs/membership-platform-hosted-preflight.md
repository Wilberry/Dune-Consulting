# Membership hosted preflight

## Shared target and preview

Both Vercel deployments point to Supabase project `lipurkjvkpknwhdqioas`. Preserve the three existing Auth users, three profiles, two mentorship applications and two testimonial photos. Use distinct test accounts and record fixture IDs for cleanup.

On 3 December 2026, Vercel recorded `NEXT_PUBLIC_SITE_URL` targeting Preview only on `feature/membership-mentorship-platform`. The origin is `https://duneconsulting-git-feature-4e7041-victorynkwa94-5897s-projects.vercel.app`. Vercel applies the setting on the next Preview deployment. The required shared Supabase Auth redirect allowlist additions are the following paths on that origin. Keep the existing Auth Site URL and other deployment callbacks.

- `/auth/callback?next=/dashboard`
- `/auth/callback?next=/dashboard/update-password`
- `/auth/callback`

Register the same origin with `/api/mentorship/teams/callback` as a Web redirect URI in the intended Entra registration. Use delegated `Calendars.ReadWrite` and `User.Read` alongside `openid` and `offline_access`. Confirm Teams eligibility, mailbox owner consent and calendar ownership before connecting. Keep Entra credentials and the saved-credentials encryption key in server-only Preview configuration. Confirm the existing verified Resend sender and controlled recipients. No Resend install or sender configuration was visible in the connected Vercel project metadata. Keep preview external delivery disabled pending scope verification.

## Migration and recovery gates

The live ledger contained 14 baseline versions and no remote-only versions. Against the branch tree, exactly ten migrations from `20261130120000` through `20261130133000` were absent. Supabase CLI 3.5.0 reported that the project direct endpoint requires IPv6 unavailable in Codex Cloud. Use the existing **Session pooler** from the Supabase Connect panel with an approved database identity. The later test-scope and portfolio media migrations bring the candidate total to twelve. After confirming the target, use `supabase migration list --remote=<approved-pooler-url>` and `supabase db push --remote=<approved-pooler-url> --dry-run`. Use an approved credential handoff and keep database passwords out of logs, command history and the repository. An operator can execute the dry run and return its sanitized output if credentials cannot be provisioned to Codex.

The connected database integration does not expose physical backup inventory. The CLI's `supabase backups list --remote=lipurkjvkpknwhdqioas` also requires independent management authentication. Confirm a current provider backup or PITR recovery point and retention in the Dashboard or with an authorized CLI identity. The October evidence in the [recovery runbook](supabase-recovery-runbook.md) remains historical.

If a usable provider recovery point is unavailable, use the following existing-infrastructure fallback after approval.

1. Approve the existing restricted backup destination, encryption recipient, retention and recovery operator. Use a PostgreSQL 17 client, a protected connection profile and a consistent source snapshot. Encrypt the archive before leaving the approved execution environment. Include application data, the migration ledger and managed Auth recovery coverage for the existing users and profile relationships. Validate support for restoring existing Auth identities and sign-in with Supabase's managed-schema procedure. An application-only export or a limited Auth sidecar is insufficient by itself.
2. Separately copy the two existing objects from the `testimonial-photos` bucket via the authenticated Storage API to the same approved encrypted destination. Record object paths, content types, sizes and checksums in a protected manifest. Preserve bucket settings and policies. Database recovery covers object metadata. Files must also be recoverable.
3. Validate archive readability and all checksums. Use an approved disposable local restore with a compatible managed-schema harness where possible. Check the three Auth/profile relationships, two applications, and both objects. Record limitations of the restore exercise before approval. Leave the shared project untouched during rehearsal.
4. Compare the dry run to the twelve candidate migrations, verify recovery evidence, and approve the exact write command separately. Prefer a forward fix if an incident leaves the data sound. A shared-project restore needs separate downtime and data-loss approval.

## Provider configuration

- In Supabase Dashboard, open the existing project and choose **Connect → Session pooler**. Provision an approved database identity through the secret store for the CLI. To inspect recovery, use **Database → Backups** and record the available recovery timestamp and retention. The connected tools could not authenticate the CLI or read the backup inventory.
- In Supabase **Authentication → URL Configuration**, append the three exact Preview URLs above while retaining the existing Site URL and every existing allowlist entry. The connected tooling does not expose an Auth settings update operation. Use an authorized Dashboard operator or approved Supabase Management API access to read, merge and verify the allowlist.
- In the intended Microsoft Entra tenant, confirm or create a Web app registration and enter the exact preview redirect URI. Under **API permissions**, add the delegated Graph scopes above and grant consent if required by tenant policy. The intended organiser then signs in through **Mentorship → Microsoft Teams**. Bind the tenant ID, client ID, server-only client secret and encryption key in branch Preview. Obtain consent before changing the shared organiser connection.
- In Resend **Domains**, reuse an existing verified Dune sending domain or add an approved sending subdomain. Publish the exact DKIM TXT and SPF TXT/MX records shown for that domain with the DNS owner, then wait for Resend verification. Use a domain-restricted sending key and set `RESEND_API_KEY` and `MENTORSHIP_FROM_EMAIL` in Preview. Approve the recipient inboxes separately. Keep `ENABLE_PREVIEW_EMAIL_DELIVERY` off until the scoped run is ready.

## Test-only worker execution

The meeting claim, notification expansion and email claim are all project-wide. Preview email being disabled does not prevent notification expansion or meeting claims. A class name or fixture label is insufficient to isolate any of the three worker operations.

The branch implements an explicit test-run allowlist in migration `20261203120000_mentorship_worker_test_scope.sql`. It is the eleventh candidate migration and needs the same approval as the original ten. Preview execution requires server-set `MENTORSHIP_PREVIEW_JOB_RUN_ID` and the existing worker bearer secret. Only a trusted operator should attach fixture class and recipient IDs to a run. Use a separate server-configured Preview execution path with service-only RPCs that filter before locking or writing. The scope must cover meeting claims, notification expansion and generated child jobs, email claims and the final recipient check. Fail closed on missing, expired or empty scope. Exclude active acceptance jobs from the normal claim path while the run is open. Preserve leases, idempotency, RLS and organiser ownership. The mixed-queue SQL regression exercises scoped claims, fanout, email recipient checks, normal worker exclusion, and expiry. Keep fixtures reserved until their jobs and meetings have been reconciled and removed.

A controlled empty-queue window is sufficient only when unrelated work cannot enter while the tests run. Verify both conditions before triggering the first job. Keep unattended Cron and external email off until a safe scope is established and approved.
