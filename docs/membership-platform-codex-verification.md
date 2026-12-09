# PR #10 Codex verification

On 30 November 2026, Codex verified revision `cfdbbbd58ca5ed0911f14eb71b617a0522fa4f55` from a clean checkout after reinstalling from the lockfile. The repository owner authorized Codex verification as the release evidence while GitHub Actions is unavailable. GitHub Actions was unavailable. Workflows and branch protection were left in place. The initial checkout at `9fc294311b683c5d0e1c1b8978a52a2ed542d8fa` exposed a stale responsive-browser assertion targeting the former navigation. The verified revision updates that test to check the actual mobile service menu and the homepage route to the services overview. The next run exposed an intermittent checkbox click in the duplicate contact submission test. The verification revision uses reduced motion for that test and waits for the intercepted request before attempting a second click. Application code is unchanged from the initial checkout.

## Commands and results

Commands ran from the repository root with Node 22.23.5 and npm 11.19.1, selected with `npx -y -p node@22 -c`. The build and browser commands used disposable loopback GoTrue, PostgREST and Mailpit services with local fixture accounts. Lighthouse ran sequentially against the production build.

| Exact command                                                       | Result                                                                                                                                              |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git rev-parse HEAD`                                                | Recorded the full source SHA above.                                                                                                                 |
| `git diff --check origin/main...HEAD`                               | Exit 0.                                                                                                                                             |
| `npm ci`                                                            | Exit 0. Installed 666 packages from the lockfile.                                                                                                   |
| `npm run format:check`                                              | Exit 0.                                                                                                                                             |
| `npm run lint`                                                      | Exit 0. Zero errors and six existing warnings.                                                                                                      |
| `npm run typecheck`                                                 | Exit 0.                                                                                                                                             |
| `npm test`                                                          | Exit 0. 80 passed.                                                                                                                                  |
| `npm audit --json`                                                  | Exit 0. Zero vulnerabilities.                                                                                                                       |
| `npm audit --omit=dev --json`                                       | Exit 0. Zero runtime vulnerabilities.                                                                                                               |
| `npm run content:audit`                                             | Exit 0. Findings reported in advisory mode.                                                                                                         |
| `npm run assets:audit`                                              | Exit 0. Findings reported in advisory mode.                                                                                                         |
| `npm run content:audit:strict`                                      | Exit 1. 10 blockers and two warnings.                                                                                                               |
| `npm run assets:audit:strict`                                       | Exit 1. 23 blockers and 11 warnings.                                                                                                                |
| `npm run build`                                                     | Exit 0. Production compilation and generation passed.                                                                                               |
| `./node_modules/.bin/lhci autorun --config=lighthouse/desktop.json` | Exit 0. All four routes met every threshold. Performance scored 0.99 on the homepage and 1.00 on each other route.                                  |
| `./node_modules/.bin/lhci autorun --config=lighthouse/mobile.json`  | Exit 0. All four routes met every threshold. Performance scored 0.95 on the homepage, 0.94 on contact, 0.90 on event safety, and 0.92 on portfolio. |

Browser command, run in both Chromium projects:

```bash
env CI=1 PLAYWRIGHT_HTML_OUTPUT_DIR=../codex-pr10-cfdbbbd/playwright-report \
  ./node_modules/.bin/playwright test \
  tests/e2e/{core,newsletter,accessibility,membership-platform,services-responsive}.spec.ts \
  --retries=0 --trace off --output=../codex-pr10-cfdbbbd/browser-artifacts
```

Exit 0. 55 passed, including 22 axe accessibility checks, all four local membership cases and the responsive services check. Three project-specific cases skipped by design.

The configured visual command uses desktop Chromium with explicit mobile, tablet and desktop viewport sizes:

```bash
env CI=1 PLAYWRIGHT_HTML_OUTPUT_DIR=../codex-pr10-cfdbbbd/visual-report \
  ./node_modules/.bin/playwright test tests/e2e/visual.spec.ts \
  --project=chromium-desktop --retries=0 --trace off \
  --output=../codex-pr10-cfdbbbd/visual-artifacts
```

Exit 0. All 15 visual comparisons passed. The review screenshot command is for generating screenshots and has no test assertions.

## Database and migration rehearsal

Codex created PostgreSQL 16.16 databases named `dune_codex_accept_cfdbbbd` and `dune_codex_upgrade_cfdbbbd` in the disposable local container. The harness installed minimal Supabase-compatible Auth and Storage schemas and role grants. It applied every `supabase/migrations/*.sql` file in lexical order and ran the following commands with `db=dune_codex_accept_cfdbbbd`.

```bash
docker exec dune-membership-postgres createdb -U postgres "$db"
for file in supabase/migrations/*.sql; do
  docker exec -i dune-membership-postgres psql -U postgres -d "$db" \
    -q -v ON_ERROR_STOP=1 < "$file"
done
docker exec dune-membership-postgres psql -U postgres -d "$db" \
  -v ON_ERROR_STOP=1 -c 'create extension pgtap with schema extensions'
for file in supabase/tests/*.sql; do
  docker exec -e 'PGOPTIONS=-c search_path=public,extensions' \
    -i dune-membership-postgres psql -U postgres -d "$db" \
    -qAt -v ON_ERROR_STOP=1 < "$file"
done
```

All 99 pgTAP assertions passed: 52 invitation and membership checks, 25 programme access checks, five newsletter checks, and 17 public-form controls. The separate upgrade rehearsal used the same migration command and seeded an accepted application and active legacy enrolment immediately before migration `20261130121000`. Its post-migration assertion confirmed that both records survived and that the active enrolment linked to the correctly backfilled cohort.

## Hosted status

Vercel marked the verified revision’s non-production Preview successful. An unauthenticated request returned HTTP 302 to the sign-in gate. No authorized hosted Supabase project, Teams organiser, Resend test sender, or scheduler credentials were available. The local runs establish local Auth and database behavior. Hosted Auth, private Storage, real Teams event and token lifecycle, Resend delivery, and unattended scheduling remain open.

Keep PR #10 in draft until hosted acceptance and the strict launch blockers are resolved. See the [release review](membership-platform-release-review.md) for the exact access and owner inputs.
