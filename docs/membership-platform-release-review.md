# Membership platform release review

The review started at `a08e649` on `feature/membership-mentorship-platform`, which contains the previously verified application revision `3931dc93dad3`. The existing [draft PR #10](https://github.com/Wilberry/Dune-Consulting/pull/10) remains the release vehicle.

## Review findings and changes

| Area                | Finding and correction                                                                                                                                                                                                                                                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dependency security | The initial runtime audit flagged one critical and five high-severity package findings. Upgraded Next.js and its ESLint config to 16.4.6, Sharp to 0.35.5, Zod to 4.6.6, Lighthouse CI to 0.16.1 and affected transitive dependencies. The full npm audit reports zero vulnerabilities. Use Node 22.19 or newer in the Node 22 line for the updated Lighthouse toolchain. |
| Teams cancellation  | If recovery found a provider event and deletion failed, the next run could call Graph creation again to rediscover the event. The worker now persists the recovered ID under its lease before deletion. A simulated failed deletion verifies that the retry targets the same event.                                                                                       |
| Scheduled execution | One rejected worker could return the scheduled HTTP response while the other worker was still processing leases. The shared batch waits for both workers to settle and preserves the existing HTTP failure response. A regression test holds the notification worker open while the meeting worker fails.                                                                 |
| Private Storage     | The 750 KB application limit reflected the default request body limit. Migration `20261130133000_mentorship_pdf_capacity.sql` raises the private PDF limit to 3 MiB, with a 4 MiB Server Action envelope for multipart overhead. pgTAP verifies that the bucket stays private and PDF-only.                                                                               |
| Images              | Removed six obsolete manifest placeholders that had no site references. Matched six dimension or aspect findings to the native encodings of images already approved in the repository. Compressed the existing CFG Africa image to WebP and retained a redirect from its old URL. No new image or project claims were introduced.                                         |

One active Teams organiser remains the operating model. Meeting rows retain the organiser that owns the Graph event, so replacing the connection can require reconciliation of existing meetings. The 30-second signed download window remains in place because it limits reuse after suspension or reassignment. The application authorizes each new download request.

## Content and asset approval

The asset audit moved from 36 to 23 blockers. The remaining entries are five editorial cover images and 18 project-gallery photographs across six projects. Supply the authorized files and captions, or record an explicit business decision to omit those image slots.

- Editorial covers are `public/images/insights/article-01.jpg` through `article-05.jpg`.
- The galleries require images 1 through 3 under `public/images/projects/` for `jameson-distillery-on-tour`, `moonshot-by-techcabal`, `afc-staff-retreat`, `aproko-nation-fiesta`, `martell-davido-launch` and `zedcrest-launchpad`.

The audit also reports 11 inventory warnings for existing partner logos and the favicon.

Ten content audit blockers remain. They require these inputs.

| Count | Required input                                                                                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------ |
| 4     | Confirm the canonical site URL, public telephone, public email, and official social-profile links.                       |
| 3     | Configure the approved Resend contact sender and destination, newsletter sender and segment, and webhook signing secret. |
| 1     | Bind the server-only Supabase key for the form-abuse RPC in the intended deployment environment.                         |
| 1     | Resolve the outstanding image approvals and files above.                                                                 |
| 1     | Approve final Privacy Policy and Terms copy.                                                                             |

## Hosted acceptance prerequisites

GitHub and Vercel record a successful non-production **Preview** for code revision `1150781`. The observed preview redirected to Vercel SSO before application routes could be tested. Hosted configuration, data inventory and provider authorization are pending. Reuse the existing Dune Consulting Supabase and Vercel projects.

1. **Preview access**. Confirm the existing feature-branch Preview alias and grant authorized SSO or automation access. Use distinct preview environment variables.
2. **Supabase**. Confirm the existing project reference and provide read-only access to inspect data, migration history and dependent deployments. Approve the reviewed migration set and test-fixture setup separately. Bind its `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and server-only `SUPABASE_SECRET_KEY` through the secret manager. Enable Auth confirmation, configure test SMTP and callback allowlists, and use a disposable administrator, editor, assigned member and unassigned member. Verify migration history, signed download and authorization using the hosted Auth and Storage APIs.
3. **Microsoft Entra**. Authorize the intended Dune Consulting Teams organiser with an Exchange mailbox. Register the exact preview callback and configure `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` and `MENTORSHIP_CREDENTIAL_KEY`. Obtain delegated consent for `Calendars.ReadWrite` and `User.Read` and allow offline access. For app-only acceptance, authorize the application grant and scope it to the test organiser mailbox. Verify one provider event across retries, the join URL, time changes, cancellation and successful work after token refresh.
4. **Resend**. Reuse the existing verified sender where appropriate and configure approved test recipients, `RESEND_API_KEY`, `MENTORSHIP_FROM_EMAIL` and preview-only `ENABLE_PREVIEW_EMAIL_DELIVERY=true`. Deliver to approved test inboxes and compare provider delivery IDs across repeated invocations.
5. **Unattended scheduling**. Authorize Supabase Cron, pg_net and Vault for the confirmed shared project after checking pending jobs, existing workers and organiser ownership. Bind a matching `MENTORSHIP_JOB_SECRET` and job URL. If the preview requires Vercel protection bypass for automation, store its authorized value in Vault and have Cron set the `x-vercel-protection-bypass` request header alongside the application bearer token. Observe repeated unattended runs, an actual due reminder and cancellation of obsolete reminders.

GitHub Actions remains unavailable due to the billing lock. The repository owner authorized [Codex-executed verification](membership-platform-codex-verification.md) as release evidence while Actions is unavailable. Existing workflows and branch protection remain in place.

Follow the [operations guide](membership-platform-operations.md) for setup and rollback. Use the secret manager for credentials. Record sanitized test evidence in the PR before requesting production approval.

## Verification evidence

- The patched Next.js production build, formatting and type checking passed. Lint reported zero errors and six existing warnings.
- All 80 unit tests passed. Full and runtime npm dependency audits reported zero vulnerabilities after the upgrades.
- All 99 pgTAP assertions passed in a disposable PostgreSQL database using Supabase-compatible roles and schema fixtures. A separate seeded upgrade rehearsal preserved the accepted application and active legacy enrolment and assigned its structured cohort.
- Playwright passed 28 public smoke tests and 22 accessibility tests. Two navigation cases were skipped by design on the opposite device type.
- The initial membership rerun exposed a test assumption about Next.js action redirects. Next.js 16.4 returns a successful response with redirect metadata for fetch-based actions. The test now checks that metadata and accepts either successful response form.
- After the test correction, all four membership scenarios passed on desktop and mobile against local GoTrue, PostgREST and Mailpit.
- The checked-in visual references failed all 15 comparisons on both the review build and the pre-review revision rendered with the updated toolchain. Every corresponding pair of actual screenshots had the same dimensions.
- Regenerated visual references from the pre-review source revision after making the capture wait for page content, fonts and images and pause moving media. All 15 comparisons passed against the reviewed application with these references.
- Lighthouse identified a footer shift while the public loading placeholder was visible. Reserving a full viewport during loading reduced measured desktop layout shift to zero on all four audited routes. All desktop Lighthouse thresholds passed, with performance scores from 0.91 to 1.00.
- Disabling link prefetch in public navigation and serving partner logos at their rendered sizes preserved all 15 visual checks and the 50 passing public smoke and accessibility checks. The updated desktop run met every threshold with zero layout shift on four routes.
- Removed entrance animation from the initial mobile viewport and resized the existing favicon from 770 KB to 37 KB at 256 × 256 pixels. The initial passing mobile Lighthouse run met every threshold, with performance scores of 0.86 on the homepage, 0.94 on contact, 0.91 on event safety, and 0.93 on portfolio. Mobile layout shift measured zero on all four routes. The post-animation mobile Playwright rerun passed 25 checks with one desktop-only skip.
- Local database coverage includes verified active-membership enforcement, role separation, assigned-content isolation, restricted meeting and download lookups, and notification delivery deduplication. Provider request and retry tests used deterministic responses. They provide no hosted delivery or live Teams evidence.

## Release decision

Keep PR #10 in draft. Complete the hosted rehearsal and resolve the strict launch blockers before requesting approval to merge into the production-triggering branch. The review changed no production settings or data and applied no hosted migrations.
