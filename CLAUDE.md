# CLAUDE.md - Project Context for zzdree-web

## Project Overview
- **Project Name:** zzdree-web
- **Type:** Personal portfolio, technical showcase, and systems hub
- **Owner:** Andreas Restuawanta Christwara (`zzdree`)
- **Primary Domain:** `https://zzdree.my.id` (Cloudflare Workers + Static Assets, canonical `/home`, edge proxy for `/banklycs/`, `/zzluxora/`, and `/kinglight/`, Active SSL)
- **Deploy Command:** `npm run deploy` (`astro build && wrangler deploy --config wrangler.jsonc`): explicit `--config wrangler.jsonc` is required so Wrangler bundles `src/worker.ts` edge proxy + `./dist/client` static assets instead of `.wrangler/deploy/config.json`. The build emits `dist/client/_redirects` with `/ -> /home 301`.
- **Fallback URL:** `https://zzdree-web.zzdree.workers.dev`
- **Location:** `D:\ANDREAS\PERSONAL\zzdree-web`

## Architecture & Conventions
- **Framework:** Astro 7 with `output: 'static'` and `@astrojs/cloudflare` adapter + `src/worker.ts` reverse proxy. The portfolio is rendered at `/home`; `/` is a permanent redirect.
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite` plugin).
- **Design Tokens:** Strict Qurifolio Palette:
  - Base Background: `#111113` (Pure Charcoal Grey, NO blue/indigo)
  - Surface / Cards: `#18181B` / `#202024`
  - Subtle Borders: 1px solid `#2A2A2E`
  - Accent Color: Tangerine Orange `#FF6200`
  - Text Primary: `#FFFFFF`
  - Text Muted: `#8E8E93`
- **Theme System:** Dark Mode default (`data-theme="dark"` on `<html>`), light mode override available via toggle button in navbar. Script in `Base.astro` enforces dark mode before paint.
- **Avatar Assets:**
  - `public/avatar_original.jpg`: Untouched original color photo (DO NOT OVERWRITE OR DELETE).
  - `public/avatar_bw.png`: High-contrast black & white portrait used in the hero portrait card.
  - `public/avatar_cutout_clean.png`: AI background-removed cutout.
  - `public/hero_portrait.png`: Cutout portrait composite.
  - `src/pages/llms.txt.ts`: Dynamic AI Generative Engine Optimization profile served at `/llms.txt`.

## Verification & Deployment Rules
1. **Build Command:** `npm run build` (builds to `dist/client`).
2. **Deploy Command:** `npm run deploy` (`astro build && wrangler deploy --config wrangler.jsonc` using `wrangler.jsonc` pointing to `./dist/client`).
3. **Triple Cloud Sync:** Always commit and push simultaneously to:
   - `origin` -> `https://github.com/zzdevxx/zzdree-web.git`
   - `gitlab` -> `https://gitlab.com/zzdevxx/zzdree-web.git`
   - `codeberg` -> `https://codeberg.org/zzdevxx/zzdree-web.git`
4. **Anti-Slop Compliance:**
   - Zero em dashes (`—`) in copy or UI text.
   - All monetary, numerical, and date metrics must have `tabular-nums` / `.tabular`.
   - Never use fake lorem ipsum or fabricated social proof. All bios and metrics are real.

## Connected Ecosystem
- **Workspace:** Part of `D:\ANDREAS` 30-repo personal workspace.
- **Memlog Bank:** `zzdree-web` in `D:\ANDREAS\PERSONAL\agent-memory`.
