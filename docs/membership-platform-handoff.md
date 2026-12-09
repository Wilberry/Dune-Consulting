# Membership platform handoff

Resume from the existing [draft PR #10](https://github.com/Wilberry/Dune-Consulting/pull/10) on `feature/membership-mentorship-platform`. The verified application commit is `3931dc93dad30f0de1e68e5b8ce2939c9ae0d04b`. The [implementation checklist](membership-platform-implementation.md) records local acceptance and migration history. The [operations guide](membership-platform-operations.md) covers deployment and rollback.

## Deployment evidence

GitHub records deployment `8166099937` for that commit as a successful **Preview**. Requests to `/` and `/dashboard/login` on its deployment URL returned HTTP 302 to Vercel SSO. Application-level verification requires authorized preview access. GitHub returned no deployment under the **Staging** environment for this repository.

[GitHub deployment status](https://api.github.com/repos/Wilberry/Dune-Consulting/deployments/8166099937/statuses) · [Vercel preview](https://duneconsulting-8t4m4k1jl-victorynkwa94-5897s-projects.vercel.app)

## Resume in this order

1. Obtain authorized access to the Dune Consulting preview and confirm the deployed revision before running application-level checks.
2. In the authorized hosted preview environment, verify the deployed Supabase migrations, account verification and recovery, and private PDF download for an assigned member. Check denial for an unassigned member.
3. With consented Microsoft Entra and Resend test accounts, create, join, reschedule and cancel a real Teams class. Verify scheduled invocation, recipient isolation, reminder delivery and deduplication. Record provider results separately from the existing mocked tests.
4. Resolve the existing strict audit findings before production sign-off. Obtain explicit approval before production changes or merges.

Use the secret manager for credentials and keep the evidence free of tokens and personal data.
