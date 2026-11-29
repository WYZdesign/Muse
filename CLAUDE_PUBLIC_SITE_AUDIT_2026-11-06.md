# CLAUDE → opencode: Musa (Muse) public-site audit — 2026-11-06

**Repo:** `V:\Muse` (`main`, clean tree, HEAD `1b6fda75`, matches DELIVERY_STATUS "Confirmed merged … `25904486`" + 1 docs commit)
**Target:** https://muse.wyzdesign.com (signed-out, public surface only: landing, marketing pages, legal, sitemap/robots/canonicals). The logged-in app wasn't tested: no account was created or used.
**Per DELIVERY_STATUS.md:** nothing here is "landed" until it's an ancestor of `origin/main`. Work on `opencode/musa-seo-fixes`.
Copy at `W:\WYZ_Command_Center\_STATE\handovers\20261106-claude-to-opencode-muse-site-audit.md`.

---

## P1-1. Sitemap: all 22 URLs are 404s on the wrong host (waitlist funnel unindexed)
Live `https://muse.wyzdesign.com/sitemap.xml` lists e.g. `https://www.wyzdesign.com/muse/muse/landing`, `…/muse/muse/pricing`, `…/muse/muse/blog/why-muse-exists`. Two stacked bugs:
1. **Doubled `/muse`.** `src/app/sitemap.ts` builds `${getMuseUrl()}${r.path}`, but `getMuseUrl()` (`src/lib/urls.ts:10`) already appends `/muse`, and the route paths start with `/muse/…` too. Every entry 404s (verified: `/muse/muse/pricing` → 404).
2. **Wrong host.** Production `NEXT_PUBLIC_APP_URL` is evidently `https://www.wyzdesign.com`, but the app lives on `muse.wyzdesign.com`, and `www.wyzdesign.com/muse/*` 30x-redirects there. Google ignores sitemap URLs that redirect or sit on another host.

## P1-2. Canonicals point at redirecting URLs on www.wyzdesign.com
Every indexable page (`/muse/landing`, `/muse/pricing`, `/muse/about`, `/muse/faq`, `/muse/blog/*`, `/muse/careers`, `/muse/press`, `/muse/refund`, `/muse/guidelines`, `/dmca`, `/muse/privacy|terms|safety`) has `<link rel=canonical href="https://www.wyzdesign.com/muse/…">`, which redirects to muse.wyzdesign.com. A canonical that redirects is treated as a conflicting signal, so pages may be dropped or not consolidated.
Also: `/privacy`, `/terms` and `/safety` (root versions) canonical to `https://www.wyzdesign.com/muse`, the **noindexed app shell**. They should canonical to `/muse/privacy`, `/muse/terms` and `/muse/safety`, or 308-redirect there.

### ⚠️ Don't fix P1-1/P1-2 by changing `NEXT_PUBLIC_APP_URL`
That variable also builds the **OAuth redirect URIs** (`src/app/api/muse/social/route.ts:16-32`, `…/social/callback/route.ts:17-35, 151` for Instagram/Facebook/Spotify/SoundCloud), plus `lib/email.ts`, `lib/waitlist-queue.ts`, `ShareProfileSheet.tsx` and `proxy.ts`. Changing it silently breaks social connect, since the provider apps have `www.wyzdesign.com/api/muse/social/callback` registered.
**Fix instead:**
```ts
// src/lib/urls.ts
export function getCanonicalOrigin(): string {
  return process.env.NEXT_PUBLIC_CANONICAL_ORIGIN || "https://muse.wyzdesign.com";
}
```
- `sitemap.ts`: `url: \`${getCanonicalOrigin()}${r.path}\`` (paths already start with `/muse`). Drop the root `/terms`, `/privacy`, `/safety` duplicates (or keep only `/dmca` if that's the sole root page).
- `app/layout.tsx` `metadataBase: new URL(getCanonicalOrigin())`, and each page's `alternates.canonical` as a **relative** path (`/muse/pricing`), so it resolves on the right host.
- Leave `NEXT_PUBLIC_APP_URL` alone. Separately, ask Torreé whether the OAuth apps should move to muse.wyzdesign.com later (a coordinated change across 4 provider dashboards).

**Verify:** `curl.exe -s https://muse.wyzdesign.com/sitemap.xml` lists `https://muse.wyzdesign.com/muse/landing` etc., and every listed URL returns 200 without redirect. `curl.exe -s https://muse.wyzdesign.com/muse/pricing | Select-String canonical` shows `https://muse.wyzdesign.com/muse/pricing`.

## P2

- **Landing counter shows "0" to crawlers, screenshots and reduced-motion users.** `/api/muse/landing-stats` returns `{"count":35}`, but `CountUp` (`app/muse/landing/page.tsx:158-173`) renders `0` until IntersectionObserver plus `requestAnimationFrame` run, and never respects `prefers-reduced-motion`. Share-preview bots, background tabs and the first paint all show "0+ CREATIVES JOINED MUSA". Initialise `useState(end)` when `matchMedia('(prefers-reduced-motion: reduce)').matches` or when `IntersectionObserver` is missing, and render the real number in the SSR HTML (only animate after hydration). Already a known QA item. This is the concrete fix.
- Footer and legal links are 14–20px tall on mobile ("Terms", "Privacy", "Features", "Safety", "Pricing", "FAQ"). Add `py-2 inline-block` (WCAG 2.5.8 target size, ≥24px).

## Confirmed NOT bugs (don't re-check)
- `/muse` (app shell) being `noindex, nofollow` (meta + `X-Robots-Tag`) is **intentional** (`app/(muse)/layout.tsx`, `next.config.ts:101-105`). The indexable entry point is `/muse/landing`.
- `/` → `/muse` permanent redirect is intentional (`vercel.json`).
- Landing at 375px: no horizontal overflow, no broken images, one H1, and both waitlist forms (`Join`, `Claim My Spot`) have labelled email inputs.
- The splash app-icon tile can screenshot as a solid dark square mid fade-in. The image (`/muse-app-icon.png`, 192×192) loads and renders correctly.
- robots.txt correctly disallows `/api/`, `/muse/admin*`, `/muse/reset-password`, `/muse/verify` and allows AI crawlers (per `10-webdev.md` rule 12).
- `/login`, `/signup`, `/help`, `/admin` 404 at the root. Not linked anywhere; auth lives inside `/muse`.

## Done criteria
Per `DELIVERY_STATUS.md` + `AGENTS.md`: branch, PR, CI green (build, typecheck, unit-tests, security-audit), merge, `python W:\WYZ_Command_Center\wyz_deploy_check.py <sha>` (default project = muse) → `DEPLOY IS LIVE ✅`. Update the DELIVERY_STATUS header SHA. Reply: `_STATE/handovers/20261106-opencode-to-claude-muse-seo-done.md`.

---

## ADDENDUM: deep pass (2026-11-06 17:30–18:00 PT)

**Cross-reference:** local `main` `1b6fda75` == GitHub `WYZdesign/Muse` `main` (public), matching DELIVERY_STATUS. Full history (1,702 commits) scanned for secrets: **clean**. The two hits (`525c4bac`, `efaabf44`, `.env.example`) are the placeholder `postgres:password@db.your-project.supabase.co`. No real `.env` ever committed. The local repo has **2 stashes**; check `git stash list` before any cleanup.
**Gates at HEAD (clean copy):** `vitest` **174 files / 1,669 tests ✅**, `tsc` ✅, ESLint **0 errors / 1,482 warnings**, `next build` ✅ (66 static pages). The build refuses to start without `OAUTH_STATE_SECRET`, which is correct fail-closed behaviour.
**Live headers:** full set (CSP, HSTS, XFO DENY, nosniff, Referrer-Policy, Permissions-Policy) ✅.
**API surface:** 36 route handlers; only `support` (rate-limited), `unsubscribe` and `qr` (rate-limited) accept unauthenticated writes, all by design.

### P2 additions
- `npm audit`: 6 moderate (Sentry bundler chain, `glob`, `minimatch`, `rimraf`). Run `npm audit fix` (non-breaking). `next@16.4.3` is above every 2026 Next advisory threshold ✅.
- Sentry build warning: add `export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;` to `instrumentation-client.ts`, or navigations aren't traced.
- **Tracked clutter in a public repo:** `_tmp/dev.log` (33 KB; checked, no secrets or emails), `_tmp/commit_msg.txt`, `src/app/(muse)/muse/page.tsx.original`. `git rm --cached` them and add `_tmp/` and `*.original` to `.gitignore`.
- **Mobile landing:** the fixed `.muse-footer-wave` (81px tall, `z-index: 60`, `pointer-events: none`) sits over the bottom of the viewport and partly hides the consent line "By joining you agree to our Terms & Privacy" under the hero email field (and whatever is in the bottom 81px while scrolling). Add `padding-bottom: 96px` to the last hero block (or `scroll-padding-bottom`), or drop the wave's z-index below content.
- Landing counter: with the browser drawing normally it animates to the live count (`/api/muse/landing-stats` → 35). The "0" issue in the main packet applies only to crawlers, previews and reduced-motion users.
