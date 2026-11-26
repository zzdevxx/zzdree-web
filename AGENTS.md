# AGENTS.md — Universal Agent Guide for zzdree-web

> **Platform Compatibility:** Claude Code (`CLAUDE.md`), Antigravity (`AGENTS.md`), Cursor (`.cursorrules`), OpenCode, and free-pi.

## Mission & Scope
You are maintaining or extending `zzdree-web`, the flagship personal landing page for **Andreas Restuawanta Christwara** (`zzdree`).

## Core Invariants
1. **Design System:** Strictly adhere to the pure dark charcoal palette (`#111113`, cards `#18181B`, border `#2A2A2E`, accent `#FF6200`). Do not add generic blue/purple neon gradients.
2. **Anti-Slop Compliance:**
   - No em dashes (`—`) in user-facing copy.
   - Tabular numerals on all metric elements (`.tabular` or `tabular-nums`).
   - 5-state interactive contract on all clickable components (default, hover, focus-visible, active, disabled).
   - Real data only (no placeholder testimonials, fake metrics, or unverified claims).
3. **Build & Deployment:**
   - Build command: `npm run build`
   - Output directory: `dist/client` (configured in `wrangler.jsonc`)
   - Deployment: `npm run deploy` (builds `dist/client` before publishing)
   - Production URL: `https://zzdree.my.id`
4. **Git Sync:** Triple cloud push to `origin` (GitHub), `gitlab`, and `codeberg`.

## Relevant Files
- `src/pages/home.astro` — Canonical portfolio page at `/home` (`/` permanently redirects there).
- `src/styles/global.css` — CSS design tokens & theme overrides.
- `src/components/Navbar.astro` — Fixed header and dark/light mode toggle.
- `src/layouts/Base.astro` — Document skeleton & head tags.
- `HANDOFF.md` — Detailed handoff notes and asset registry.
