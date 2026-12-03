# Development release sequence

The owner accepts the local media evidence of 85 unit tests, 117 pgTAP assertions, and six real Storage browser cases. Hosted media publication is deferred. The owner will upload approved photographs through the admin dashboard. Keep the published asset audit actionable as that content arrives.

Microsoft organiser connection is an administrator task after deployment. Register the production Web callback at `<production-origin>/api/mentorship/teams/callback` in the intended Entra application. Configure the tenant ID, client ID, client secret and server-side encryption key as described in the [operations guide](membership-platform-operations.md). The organiser signs in from the dashboard and grants the necessary delegated permissions. Live consent and a connected organiser are deferred release items. Maintain existing disconnect and organiser ownership checks.

Resend setup and external delivery are deferred. Its credentials are optional at application startup. In-app notifications are processed independently of the sender configuration. Retain worker bearer authorization and preview fixture scope. Hosted media isolation is no longer needed for this release. The owner waived backup and recovery configuration for this development release.

## Ordered execution

1. Keep using Supabase project `lipurkjvkpknwhdqioas`. Preserve all existing business records and Storage objects. Append the exact member activation, member recovery and staff recovery callbacks for the effective production origin and the stable membership preview alias to Auth's redirect allowlist. Preserve the existing Site URL and valid allowlist entries.
2. From the exact PR revision, connect through the project's existing Session pooler and run `supabase db push --remote=<approved-pooler-connection> --dry-run`. Confirm against the live ledger that the plan contains the ten `20261130` migrations and `20261203120000` and `20261203130000` only. The owner authorized execution of that set after the dry run succeeds. Stop if the planned set differs. The connector ledger comparison does not execute a CLI dry run.
3. Apply the verified set before merging the application. Recheck all 26 migration versions, expected tables, grants, RLS, private buckets, and preserved counts. Verify the resulting membership database through authorized checks.
4. Review merge requirements and mark PR #10 ready when the gates pass. Merge respecting repository rules. Git integration should trigger the existing Vercel Production deployment. Confirm deployed source SHA and production hostname, then check the public website, Admin sign-in and protected admin routes, member authentication and dashboard.
5. Keep PR #6 outside the merge set. Its branch conflicts with main and proposes a second implementation of package persistence, enrolment, claim and dashboard foundations already present on main and extended by PR #10. Applying its obsolete migrations would duplicate tables already in the shared ledger. Leave the draft available as historical context.

GitHub Actions billing remains outside acceptance. Current release evidence and operational details are in the [hosted preflight](membership-platform-hosted-preflight.md) and [media acceptance report](membership-platform-media-acceptance.md).
