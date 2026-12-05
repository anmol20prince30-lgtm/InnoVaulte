# InnoVault

InnoVault is a static, browser-first workspace for startup ideas, project planning, opportunity tracking, research, and lightweight financial modelling.

## Technology and data boundaries

- The application is a static single-page app using semantic HTML, vanilla JavaScript, and CSS. `index.html` is the entry point; ordered styles and scripts live in `assets/css/` and `assets/js/`.
- Tailwind CSS is compiled into `assets/css/01-tailwind-compiled.css`; custom style layers load after it in their original cascade order.
- Supabase JS is loaded from jsDelivr. Supabase Auth and optional cloud tables are used only when the public project configuration is valid.
- Most workspace records are stored in this browser's `localStorage`. Account-specific key namespacing reduces accidental mixing on a shared browser, but it is **not encryption or a security boundary**.
- The Problem Board and Team Workspace are currently browser-local. Team role labels are organizational labels, not server-enforced permissions. They are not real-time multi-user collaboration.
- Cloud snapshots are manual backups, not live synchronization.
- AI requests are sent directly from the browser to the selected provider. Only send material you are comfortable sharing with that provider. API-key persistence follows the app's Remember preference.

## Local development

Requires Node.js 20 or later.

```bash
npm ci
npm test
npm run build
```

The production site is written to `dist/index.html`. The build clears the previous `dist/` output before copying the current application. Tailwind is already embedded, so there is no separate stylesheet to compile or publish.

The test command checks every local JavaScript file and remaining inline JavaScript block for syntax errors and runs focused regression tests for the financial scenario model and evidence scoring.

## Deployment

### GitHub Pages

Push to `main`. The GitHub Actions workflow installs dependencies, runs `npm test`, creates the production `dist/` folder, and deploys that folder only.

### Netlify

Netlify uses `netlify.toml`, runs `npm test && npm run build`, and publishes `dist/`. The Netlify configuration also sets browser security headers and a Content Security Policy. GitHub Pages does not provide the same configurable response-header feature.

## Supabase setup

The application contains a Supabase project URL and a browser-safe publishable key in the `window.InnoVaultConfig` block in `index.html`. Replace those values with your own Supabase project's URL and publishable key when using a different project. **Never put a Supabase secret/service-role key in browser code or commit one to Git.**

Apply `supabase/migrations/202610270001_updates_5_6_7.sql` in the Supabase SQL Editor. It creates:

- `opportunity_catalog`: public read-only access to records that are both published and marked verified; catalog writes must be performed by a trusted administrator.
- `user_opportunity_tracking`: authenticated users can access only their own tracker rows through Row Level Security.
- `innovault_workspace_snapshots`: authenticated users can access only their own private snapshot through Row Level Security.

The migration is reproducible, but it does not populate verified opportunities. Add catalog entries only after checking an official source. Do not weaken RLS to make browser requests succeed.

## Browser regression suite

After opening the app, run `InnoVaultPhase1Tests.run()` in DevTools to run the in-app behavioral regression suite. The CI `npm test` command runs the automated source-syntax and financial-model tests; it does not replace a browser end-to-end test or a live Supabase/RLS verification.
