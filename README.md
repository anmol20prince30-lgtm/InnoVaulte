# InnoVault: production Tailwind build + Netlify deploy

## One-time setup (needs Node.js 18+ from nodejs.org)
1. Open a terminal in this folder.
2. `npm install`   (downloads Tailwind CSS 3.4.17, the same major version the CDN used)
3. `npm run build`          (creates the complete site in dist/)

## Every time you change classes in index.html
Run `npm run build` again. While editing the root index.html, `npm run watch` rebuilds css/tailwind.css automatically for local previews. Run `npm run build` to refresh dist/ before deploying.

## Deploy on Netlify
Netlify runs `npm run build` and publishes `dist/`, as configured in netlify.toml. The build copies index.html and config.js (when present), then compiles Tailwind into dist/css/tailwind.css so the existing stylesheet link works. The output directory is cleared before each build to avoid publishing stale files.

For manual deployment, upload the contents of dist/. Do not upload the repository root, node_modules/, backup/ or src/. Deploying index.html without css/tailwind.css leaves the page unstyled.

node_modules/, backup/, src/ and scripts/ are never published.
Keep config.js in the repository (it should hold only the Supabase URL and the publishable/anon key, never a service-role key).

## Check it worked
Open the live site, press F12, Console: the "cdn.tailwindcss.com should not be used in production" warning must be gone,
and Network tab must show css/tailwind.css loading with status 200.

## Roll back
Copy backup/innovault-phase2-world.before-tailwind.html over index.html (it uses the CDN again).
backup/innovault-phase2.original.html is your untouched Phase 2 file.