# Final Dune UI release pass — 25 December 2026

This follows the initial premium UI draft (PR #12, `c2cf623`).

## Visual and interaction scope

- Shared public components, contact and quote forms, insight details, portfolio,
  mentorship and approved content routes retain their existing Dune navy/amber
  identity, copy, content, and action handlers.
- Navigation uses the floating glass shell, a tablet-friendly drawer through
  1279px, and a continuous 460ms Login/Register transition. The action link and
  original logo thumb move together in either direction; the link's destination,
  native keyboard focus and reduced-motion behavior remain correct.
- The existing original footer artwork draws and replays without changing its
  paths. Image galleries retain direct image selection, previous/next and an
  explicit pause/play control. Reduced-motion visitors do not get autoplay.
- Admin and mentee use the same soft workspace surfaces, floating glass header,
  restrained gradient welcome panels, responsive cards, native modal navigation
  and branded skeletons. Staff identity is represented by the actual account's
  initials, not an unrelated portrait.
- Portfolio editing controls fit a 320px viewport without clipping; upload,
  save, publish and unpublish handlers have not been changed.
- The earlier soft-404 issue is corrected by moving the root loading boundary
  into the homepage route group and adding a contact-local fallback. Unknown
  routes return HTTP 404 while preserving the not-found UI and its metadata.
  The homepage URL and its original implementation are unchanged.
- No database migrations, service integrations, or business/authorization
  changes are part of this UI release.

## Reproducible isolated QA

Run with Node 22 and a supported Chromium installation. The local fixture is
explicitly opt-in, bound to 127.0.0.1, uses fictional @example.test identities
and denies non-auth mutations. It does not contact Supabase, Resend, Microsoft,
or other providers.

```sh
export DUNE_UI_FIXTURE_ACK=synthetic-loopback-only
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3199
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_synthetic_local_only
export SUPABASE_SECRET_KEY=sb_secret_synthetic_local_only
node scripts/ui-synthetic-fixture.mjs &
fixture=$!
trap 'kill "$fixture" 2>/dev/null || true' EXIT
npm run build
CI=1 npm run e2e
CI=1 npm run accessibility
CI=1 npm run e2e:workspaces
```

The workspace suite goes through the real application login and Supabase client
interfaces with the fictional server-side responses. It checks all public
content routes, auth/recovery screens, staff and mentee page inventories at
320, 390, 768, 1024 and 1440 widths, representative detail pages, and
admin/editor/pending/active member navigation. It does not assert that the
fixture reproduces live database authorization, payment, email or Microsoft
Teams integration semantics. Those remain separate backend acceptance work.

The intentional redesign changes the old visual snapshot baselines. Browser
screenshots were inspected for public and authenticated dashboards; the legacy
pixel-comparison baselines are not a release claim and should be rebaselined
using the project's pinned Playwright browser in a separate visual review.
Existing content and asset audits still report approval/manifest gaps in
non-strict mode. This change is a UI deployment, not sign-off on legal copy or
live programme/provider operation.
