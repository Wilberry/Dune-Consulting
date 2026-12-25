# Dune premium UI review — 2026-12-25

Baseline: `a00e90e663e74d2b9426b1246c94ea129c301080` (main).

## Design changes

- Preserve Dune's original navy/amber identity, service content, portfolio photos,
  public routes, contact/newsletter actions and membership/staff authorization.
- Introduce satin surfaces, soft gradients, restrained shadows, rounded controls
  and consistent, readable text colors. Shared hero, card, form, CTA, footer and
  workspace styling carry the visual language across routes.
- Floating sticky glass navigation includes an opaque fallback; desktop services
  disclosure is keyboard-operable with Escape, and the mobile drawer closes on
  desktop resize, restores body scrolling and hides its off-screen edge.
- Scroll entrances are brief, one-shot, and never depend on JavaScript for content
  visibility. The horizontal portfolio and partner shelves are explicitly
  scrollable, keeping every item reachable without continuously moving text.
- The exact original white hard hat/gold goggles artwork draws its outline in
  sequence over 2.75 seconds, replaying after it leaves and re-enters the viewport.
  The brand link and text remain static, and reduced-motion/no-JS rendering keeps
  the full artwork visible.
- Mentee sign-in/create-account modes switch in place with a sliding pill,
  retaining entered email and the existing submit/authorization functions.

## Verification boundary

This is a UI review candidate, not a production release. Browser tests run against
an isolated production build with a synthetic loopback Supabase URL and
publishable key; public reads return empty arrays and authentication is denied.
Contact, quote, mentorship and newsletter submissions are intercepted by the
existing browser tests. No live records, emails, credentials, or provider
operations are involved. Staff/member authenticated workflows require a separate
authorized environment and were not exercised.

The fresh checkout requires `next typegen` before standalone typechecking. The
production build requires a Supabase public URL/key for the existing protected
dashboard routes; a fake loopback fixture is sufficient for signed-out tests.
The direct `node --import tsx --test` entry point was used when the sandbox denied
the tsx CLI's local IPC socket.

An existing release concern was reproduced on unmodified main: a nonexistent
route renders the intended not-found page and noindex metadata but returns HTTP
200 (the existing browser suite expects 404). This PR does not change routing
or relax that assertion.

## Local results

- Locked npm installation; no dependency or lockfile changes.
- 86 unit tests passed, including exact SVG geometry and brand-color parity.
- Typechecking and the production build passed with the synthetic configuration.
- A full browser regression on the preceding polish revision: 59 passed, two
  browser-specific skips, two known baseline missing-route status failures, and
  one mobile drawer focus failure. The drawer focus failure was fixed.
- Final production-build targeted motion/navigation regression: 16 passed,
  two browser-specific skips, zero failures. This includes both logo draw/replay
  and reduced-motion cases, email retention, drawer focus, Escape, portfolio
  reachability, legal-link clearance and widths 320/390/768/1024/1440.
- 22 desktop/mobile axe route checks on the preceding revision passed with no
  serious or critical violations; this is automated evidence, not a complete
  WCAG conformance audit.
- Browser execution used a local Chromium 158 binary and Node 24, because the
  sandbox's browser download was unavailable. Production Node 22 and
  authenticated live environments are not independently verified.
