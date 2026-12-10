# Membership and mentorship implementation

[PR #10](https://github.com/Wilberry/Dune-Consulting/pull/10) on `feature/membership-mentorship-platform` is the implementation branch. The baseline `main` was `2a26a0232ad1c359609284a36830a088b8624515`, and the starting feature head was `2593ff36a2d447b5f77fb1aa98fc40c9e7619ed8`. Vercel reported a successful baseline preview. Production changes and merging require explicit approval.

The [independent release review](membership-platform-release-review.md) records subsequent fixes, current test evidence, and the outstanding hosted acceptance requirements.

The [Codex verification record](membership-platform-codex-verification.md) lists the commands, exit codes, and exact tested revision used as release evidence during the GitHub Actions outage.

The [admin media acceptance record](membership-platform-media-acceptance.md) tracks the upload fixes, asset scope and remaining browser evidence.

Portfolio covers and galleries now have a private Storage and draft-to-publication workflow. Migration `20261203130000_portfolio_media.sql` is the twelfth pending shared migration and remains approval-gated.

The [development release sequence](membership-platform-release-sequence.md) records the owner-approved release gates and deployment order.

## Stage checklist

| Stage                | Implementation and verification                                                                                                                                                                                                                                                                                                      | Remaining work                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Discovery         | Reviewed the existing PR, commits, App Router, Auth, invitation claims, PostgreSQL RLS, Resend and quality workflow. Installed the lockfile. Baseline formatting, lint, types, 72 unit tests and build passed. Existing browser and audit results are below.                                                                         | Confirm production infrastructure only through authorized access.                                                                                   |
| 2. Member experience | `app/dashboard`, `components/mentee` and `lib/mentorship` provide the status and invitation flow, authentication, recovery, programme overview, classes, resources, announcements, notifications and profile. The shared membership predicate and RLS enforce verified, linked and active access.                                    | Verify the same flows against the target Supabase Auth settings and configured SMTP in preview.                                                     |
| 3. Administration    | `app/admin/(dashboard)/mentorship` contains the member directory, invitation issue and revoke actions, enrolment lifecycle, cohort assignment, programme-content editor, meeting and reminder status, and admin audit history. Issuing a replacement invitation supersedes the previous code.                                        | Verify controlled invitation delivery and signed downloads in the target preview.                                                                   |
| 4. Calendars         | `components/mentee/programme-calendar.tsx` is shared by the admin month/week/day calendar and member month/week/agenda calendar. Class timestamps are stored as UTC instants with the original IANA timezone. Staff can filter classes, start a class from a date and open class details.                                            | Verify the target deployment's configured timezone and any programme-specific calendar date conventions.                                            |
| 5. Microsoft Teams   | `lib/mentorship/meetings`, `app/api/mentorship/teams` and the admin settings handle consent, PKCE, organiser validation, encrypted tokens, refresh, client credentials, disconnect and recovery. A durable worker uses Graph calendar events and protects join URLs. Deterministic tests verify Graph request shape and event reuse. | Real delegated and app-only connections, Teams event creation, member join, rescheduling and cancellation require a consented Entra test organiser. |
| 6. Communications    | A PostgreSQL outbox fans out in-app updates, schedules configurable reminders and creates leased Resend jobs. The job endpoint checks its bearer secret. Recipient, assignment and class schedule are checked immediately before dispatch. Notification reads persist.                                                               | Run the minute scheduler with a test sender, verify actual Resend acceptance and confirm delivery on the test mailbox.                              |
| 7. Acceptance        | Existing and new unit, Playwright and pgTAP suites are maintained in `tests` and `supabase/tests`. PostgreSQL checks cover audience isolation, signed-resource authorization, join disclosure, lifecycle, delivery deduplication and auth role boundaries.                                                                           | Complete target-preview and live provider scenarios.                                                                                                |
| 8. Operations        | `.env.example` and [membership platform operations](membership-platform-operations.md) cover credentials, permissions, migration, Cron, Resend, preview, backups, rollback and rotation.                                                                                                                                             | Apply migrations and activate integrations only in the approved environment. Complete preview sign-off before requesting production approval.       |

## Changes and migrations

| Commit               | Change                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------ |
| `a672434`            | Member password recovery and shared authorization predicate                                      |
| `a728d75`            | Structured cohorts, programme content, administration and calendars                              |
| `1a2869b`            | Teams, notifications, reminders, private resources and operating guide                           |
| `1fc49c3`            | Same-origin authentication callback, notification and class access controls, local browser suite |
| `c86d693`, `dc46840` | Public smoke and contrast fixes                                                                  |
| `a44ab60`            | Require an available Teams link before delivering online-class alerts                            |
| `da84a89`            | Definitive invitation revocation                                                                 |
| `cc954ca`            | Announcement-specific links and mocked Resend request checks                                     |

- `20261130120000_active_membership_access.sql` is the existing feature-branch membership helper.
- `20261130121000_mentorship_programme_content.sql` adds structured cohorts, a legacy cohort backfill, programme content, scoped RLS, audit and lifecycle actions.
- `20261130122000_mentorship_teams.sql` adds encrypted organiser connection records, meeting synchronization leases, revisions, and a protected join lookup.
- `20261130123000_mentorship_notifications.sql` adds notification, reminder and recipient-delivery tables and scheduling functions.
- `20261130124000_mentorship_private_content.sql` adds private PDFs, scoped notification sources, notes, settings, invitation attempt limits and staff audit.
- `20261130125000_mentorship_delivery_status.sql` gives administrators scoped job status metadata and provides assigned members with a joinability lookup.
- `20261130130000_mentorship_meeting_notifications.sql` holds online-class notifications until synchronization provides a join URL.
- `20261130131000_mentorship_invitation_revocation.sql` ensures older transaction timestamps cannot revive revoked invitations.
- `20261130132000_mentorship_notification_links.sql` connects announcement notifications to their exact dashboard entries.
- `20261130133000_mentorship_pdf_capacity.sql` increases the private PDF bucket limit to 3 MiB.

## Verification

- Node 22 verification passed formatting, type checking, production compilation and 78 unit tests. Lint reported the six existing warnings.
- The core Playwright suite passed all 28 tests and the accessibility suite passed all 22 tests on desktop and mobile Chromium.
- The local membership browser suite passed all four desktop and mobile scenarios against GoTrue, PostgREST, PostgreSQL and Mailpit. It verified signup confirmation, claim, session persistence, recovery, admin and editor paths, cohort assignment, publication, the protected job endpoint and notification read state.
- All 97 pgTAP assertions passed across the invitation, programme, newsletter opt-out and public-form rate-limit suites. Graph and Resend HTTP transport tests used mocked provider responses.
- Strict content and asset audits exited with the existing 10 content blockers and 36 asset blockers. These include legal approvals and client assets absent from the approved asset register or repository.

- Baseline `npm ci` succeeded. The initial executor used Node 24 and reported the repository's Node 22 engine warning. Release verification uses Node 22.
- Baseline Playwright smoke was 22 passed and 6 failed. The failures involved partner-logo image optimizations, stale registration-switch CSS assertions and a mentorship form test using the programme overview URL. The implementation serves the existing logos from a URL-safe asset folder and updates the tests to use accessible switch state and the existing application URL.
- Baseline accessibility was 9 passed, 1 flaky and 12 failed. Tests reported light-background heading contrast and transient foreground colours during entrance and scroll animations. Shared headings use the existing darker amber on light backgrounds. Motion preserves the foreground contrast of text as it enters the viewport. Accessibility tests request reduced motion.
- The non-strict baseline content and asset audit commands exited successfully with findings. They reported 10 content blockers and 2 warnings and 36 asset blockers and 11 warnings. Client assets, legal content and approval are tracked separately from this feature.
- The official Supabase PostgreSQL image exhausted the Docker storage available in this environment. The full pgTAP suite was run against disposable PostgreSQL 16 with pgTAP and a Supabase-compatible schema and grants. The reported SQL results are independent of Vercel or production.
- During implementation, local acceptance exposed hostname changes during Auth redirects, credentials at risk of a default browser form submission before hydration, stale admin refreshes and invitation expiry tied to transaction time. The branch fixes those behaviours and carries regression coverage. These were tracked separately from the public baseline failures.
- GitHub reported successful Vercel preview checks for the activation build. GitHub Actions did not publish a Quality run for this feature branch. The results above came from local commands.
- Existing public and admin pages remain in their established routes. The job runner, migrations and live credentials have never been applied to production from this task.

## Acceptance evidence

| Scenario                                                 | Verification                                                                                                                                                                                                             |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Public account cannot read programme content          | SQL ownership and status checks. Local browser suite covers route access before and after claim.                                                                                                                         |
| 2–3. Invite claim and expired/revoked handling           | pgTAP exercises secure claim, expiry, explicit revocation and superseded tokens. Local browser suite covers account verification and claim.                                                                              |
| 4–6. Sign-in, recovery and persistence                   | Local GoTrue and Mailpit browser scenarios. Hosted Supabase Auth SMTP acceptance remains.                                                                                                                                |
| 7–8. Cohort assignment and class publication             | pgTAP checks admin management and assignment isolation. Browser suite covers cohort and class creation.                                                                                                                  |
| 9, 12. Real Teams event and joining                      | Mocked Graph request tests and database join authorization. Live event and join remain deferred to the approved Entra test organiser.                                                                                    |
| 10–11. Class and URL assignment isolation                | pgTAP checks assigned results, direct link isolation and RLS.                                                                                                                                                            |
| 13–14. Reschedule and cancel                             | Mocked Graph mutation and deletion plus durable queue replacement, cancellation and link suppression assertions. Live Graph verification remains.                                                                        |
| 15–16. Reminders and duplicate protection                | pgTAP checks defaults, fanout, concurrent lease exclusion, recipient validation and cancellation. A mocked provider test verifies the branded payload and stable Resend idempotency key. Actual Resend delivery remains. |
| 17–18. Resources, announcements and notification state   | pgTAP checks scoped object access, cohort announcements and persistent read state. Hosted Storage download remains.                                                                                                      |
| 19–22. Suspension and admin/editor/direct API boundaries | pgTAP checks assignment, suspension and editor denial. Browser suite includes suspended member routing and editor restriction.                                                                                           |
| 23. Credential isolation                                 | pgTAP denies credential reads to authenticated browser roles. Provider credentials use server-only AES-256-GCM storage.                                                                                                  |
| 24. Desktop and mobile                                   | Chromium desktop and Pixel 5 projects cover the local member and staff flow.                                                                                                                                             |
| 25. Public/admin regression                              | Unit, smoke, accessibility, content and asset checks are reported independently.                                                                                                                                         |

## Operational constraints

- The application uses one organiser connection. The worker maintains event ownership and requires unresolved meetings to be closed before switching to a different organiser. App disconnect removes the local encrypted connection. Entra consent revocation is performed by the appropriate tenant operator.
- Completed and withdrawn enrolments are terminal. Existing assignments stay associated when a cohort is archived, and archived cohorts cannot receive new enrolments.
- The programme calendar defaults to Africa/Lagos. Admins can change the programme timezone. Class scheduling takes an explicit offset so ambiguous local times can be specified. Class details retain the organiser-entered IANA timezone and display the applicable UTC offset. Unit tests cover the repeated local hour at the autumn clock change and prefilling class times across the spring change.
- Private uploads support PDFs up to 3 MiB. The server rechecks database assignment before issuing a 30-second signed download. A previously issued URL remains valid until expiry.
- Resend supports idempotency within its documented retention window. The worker refuses to dispatch older reminder jobs. In-app and email delivery are configured per class.
- Provider sandbox credentials, an authorized Microsoft test mailbox, a configured hosted Storage bucket and Resend sending access were unavailable in the development environment.

## Direct registration, plan upgrades and completion certificates

Draft PR #11 adds the migration `20261210120000_mentorship_registration_plans_certificates.sql`. Apply it to the target Supabase project before enabling these flows on a hosted release. The registration endpoint checks for the migrated schema before creating an Auth account. The existing service-role secret and canonical `NEXT_PUBLIC_SITE_URL` are required. The hosted QR code uses the canonical Production origin, or the current Vercel preview origin on a preview deployment.

- **Registration.** The public plan links open registration with the selected Foundation, Momentum or Elevation plan. A privileged server endpoint creates the Auth account and provisions a new accepted registration and active enrolment. It does not look up or link an existing application by email. Existing members and previously issued invitations remain supported. No global Auth setting changes are required. Supabase records the new account as confirmed for password sign-in. The user's mailbox ownership has not been verified during this deferral, so these accounts must not be treated as proof of mailbox ownership in other workflows.
- **Upgrades.** Active mentees can move to a higher plan from My plan. Administrators can grant the same upgrade from the member directory. Both paths are complimentary during the payment deferral. The original registration plan is retained in application history and the current plan is reflected in the enrolment and audit trail. Existing cohort access is preserved until staff reassign the mentee.
- **Certificates.** After marking a member completed, an administrator can issue or revoke the certificate from their member record. The completed mentee can download it as a PDF. Anyone holding the QR verification link can verify its status and compare the recipient name, plan, and issuance date against the PDF. Email, member records, and the PDF itself remain private. Revoked certificates no longer display recipient information.
- **Deployment.** This migration has only been applied to disposable local databases. Run the target migration dry run and confirm the hosted approval before applying it to the shared Supabase project. Review the signup, upgrade and certificate workflows against the resulting preview deployment before promoting to Production.

Local verification ran the full SQL suite against a disposable migration replay (142 assertions, including 25 registration, upgrade, and certificate assertions) and exercised the hosted API contracts with local GoTrue and PostgREST. PDFs downloaded from the desktop and mobile browser runs were rendered and their QR codes decoded to the matching printed certificate IDs.
