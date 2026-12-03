# Membership hosted preflight

## Shared target and preview

Both Vercel deployments point to Supabase project `lipurkjvkpknwhdqioas`. Preserve the three existing Auth users, three profiles, two mentorship applications and two testimonial photos. Use distinct test accounts and record fixture IDs for cleanup.

On 3 December 2026, Vercel recorded `NEXT_PUBLIC_SITE_URL` targeting Preview only on `feature/membership-mentorship-platform`. The origin is `https://duneconsulting-git-feature-4e7041-victorynkwa94-5897s-projects.vercel.app`. Vercel applies the setting on the next Preview deployment. The required shared Supabase Auth redirect allowlist additions are the following paths on that origin. Keep the existing Auth Site URL and other deployment callbacks.

- `/auth/callback?next=/dashboard`
- `/auth/callback?next=/dashboard/update-password`
- `/auth/callback`

Register the same origin with `/api/mentorship/teams/callback` as a Web redirect URI in the intended Entra registration. Use delegated `Calendars.ReadWrite` and `User.Read` alongside `openid` and `offline_access`. Confirm Teams eligibility, mailbox owner consent and calendar ownership before connecting. Keep Entra credentials and the saved-credentials encryption key in server-only Preview configuration. Confirm the existing verified Resend sender and controlled recipients. No Resend install or sender configuration was visible in the connected Vercel project metadata. Keep preview external delivery disabled pending scope verification.

## Migration and recovery gates

The live ledger contained 14 baseline versions and no remote-only versions. Against the branch tree, exactly ten migrations from `20261130120000` through `20261130133000` were absent. Supabase CLI 3.5.0 reported that the project direct endpoint requires IPv6 unavailable in Codex Cloud. Use the existing **Session pooler** from the Supabase Connect panel with an approved database identity. After confirming the target, use `supabase migration list --remote=<approved-pooler-url>` and `supabase db push --remote=<approved-pooler-url> --dry-run`. Use an approved credential handoff and keep database passwords out of logs, command history and the repository. An operator can execute the dry run and return its sanitized output if credentials cannot be provisioned to Codex.

The connected database integration does not expose physical backup inventory. The CLI's `supabase backups list --remote=lipurkjvkpknwhdqioas` also requires independent management authentication. Confirm a current provider backup or PITR recovery point and retention in the Dashboard or with an authorized CLI identity. The October evidence in the [recovery runbook](supabase-recovery-runbook.md) remains historical.

If a usable provider recovery point is unavailable, use the following existing-infrastructure fallback after approval.

1. Approve the existing restricted backup destination, encryption recipient, retention and recovery operator. Use a PostgreSQL 17 client, a protected connection profile and a consistent source snapshot. Encrypt the archive before leaving the approved execution environment. Include application data, the migration ledger and managed Auth recovery coverage for the existing users and profile relationships. Validate support for restoring existing Auth identities and sign-in with Supabase's managed-schema procedure. An application-only export or a limited Auth sidecar is insufficient by itself.
2. Separately copy the two existing objects from the `testimonial-photos` bucket via the authenticated Storage API to the same approved encrypted destination. Record object paths, content types, sizes and checksums in a protected manifest. Preserve bucket settings and policies. Database recovery covers object metadata. Files must also be recoverable.
3. Validate archive readability and all checksums. Use an approved disposable local restore with a compatible managed-schema harness where possible. Check the three Auth/profile relationships, two applications, and both objects. Record limitations of the restore exercise before approval. Leave the shared project untouched during rehearsal.
4. Compare the dry run to the ten candidate migrations, verify recovery evidence, and approve the exact write command separately. Prefer a forward fix if an incident leaves the data sound. A shared-project restore needs separate downtime and data-loss approval.

## Test-only worker design

The meeting claim, notification expansion and email claim are all project-wide. Preview email being disabled does not prevent notification expansion or meeting claims. A class name or fixture label is insufficient to isolate any of the three worker operations.

If unrelated work can become eligible during acceptance, use an explicit test-run allowlist in the same database. Only a trusted operator should attach fixture class and recipient IDs to a run. Use a separate server-configured Preview execution path with service-only RPCs that filter before locking or writing. The scope must cover meeting claims, notification expansion and generated child jobs, email claims and the final recipient check. Fail closed on missing, expired or empty scope. Exclude active acceptance jobs from the normal claim path while the run is open. Preserve leases, idempotency, RLS and organiser ownership. If this implementation becomes necessary, verify that mixed business and fixture queues cannot cross either worker boundary before enabling delivery.

A controlled empty-queue window is sufficient only when unrelated work cannot enter while the tests run. Verify both conditions before triggering the first job. Keep unattended Cron and external email off until a safe scope is established and approved.
