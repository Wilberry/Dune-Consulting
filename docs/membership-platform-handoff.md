# Membership platform handoff

Resume from the existing [draft PR #10](https://github.com/Wilberry/Dune-Consulting/pull/10) on `feature/membership-mentorship-platform`. The verified application commit is `3931dc93dad30f0de1e68e5b8ce2939c9ae0d04b`. The [implementation checklist](membership-platform-implementation.md) records local acceptance and migration history. The [operations guide](membership-platform-operations.md) covers deployment and rollback.

## Deployment evidence

GitHub records deployment `8166099937` for that commit as a successful **Preview**. Requests to `/` and `/dashboard/login` on its deployment URL returned HTTP 302 to Vercel SSO. Application-level verification requires authorized preview access. GitHub returned no deployment under the **Staging** environment for this repository. The separate staging deployment mentioned in the handoff conversation still needs an identifiable deployment run and API base URL.

[GitHub deployment status](https://api.github.com/repos/Wilberry/Dune-Consulting/deployments/8166099937/statuses) · [Vercel preview](https://duneconsulting-8t4m4k1jl-victorynkwa94-5897s-projects.vercel.app)

## Resume in this order

1. Obtain the staging deployment run, API base URL and authorized access method from the staging owner. Confirm the deployed revision, then verify a documented health or public route and the expected authentication response from a protected route. Record the timestamp, HTTP status and sanitized result.
2. Identify the Flutter repository, branch, build instructions and API contract. This checkout is the Next.js and Supabase platform. Run the Flutter acceptance suite against the confirmed staging API using disposable accounts. Keep Flutter acceptance pending until the staging owner confirms deployment and endpoint verification.
3. In the authorized hosted preview environment, verify the deployed Supabase migrations, account verification and recovery, and private PDF download for an assigned member. Check denial for an unassigned member.
4. With consented Microsoft Entra and Resend test accounts, create, join, reschedule and cancel a real Teams class. Verify scheduled invocation, recipient isolation, reminder delivery and deduplication. Record provider results separately from the existing mocked tests.
5. Resolve the existing strict audit findings before production sign-off. Obtain explicit approval before production changes or merges.

Use the secret manager for credentials and keep the evidence free of tokens and personal data.
