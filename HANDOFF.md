# HANDOFF.md — Handoff Specification for AI Agents

> **Date:** 2026-11-12  
> **Status:** Production Live & Verified (HTTP 200 OK)  
> **Live URL:** https://zzdree.my.id | https://zzdree-web.zzdree.workers.dev  

---

## 1. Executive Summary for Next Agent
`zzdree-web` is the personal portfolio and digital identity landing page for **Andreas Restuawanta Christwara** (`zzdree`). It is live on Cloudflare Pages attached to the custom domain `zzdree.my.id`. The design strictly follows the **Qurifolio aesthetic** with a pure dark charcoal palette (`#111113`) and radiant tangerine orange (`#FF6200`), free of AI slop clichés.

---

## 2. Key Files & Structure

```
D:\ANDREAS\zzdree-web\
├── astro.config.mjs           # Astro 5 config with static output & cloudflare adapter
├── wrangler.jsonc             # Wrangler config pointing assets to ./dist/client
├── package.json               # Dependencies (@astrojs/cloudflare, tailwindcss v4)
├── design\
│   ├── zzdree-landing.figcraft# Native FigCraft design source of truth
│   ├── qurifolio_original.png # Original Dribbble reference shot
│   └── current_render.png     # Rendered design snapshot
├── public\
│   ├── avatar_original.jpg    # CRITICAL: Untouched original color photo (backup)
│   ├── avatar_bw.png          # High-contrast editorial B&W photo used in hero
│   ├── avatar_cutout_clean.png# AI-segmented transparent subject cutout
│   ├── hero_portrait.png      # Cutout composite with orange diamond backdrop
│   ├── favicon.svg            # Site favicon
│   └── llms.txt               # AI discovery document
└── src\
    ├── layouts\Base.astro     # HTML skeleton, SEO, font, blocking theme script
    ├── components\Navbar.astro# Fixed navbar, logo, nav links, theme toggle button
    ├── pages\index.astro      # Complete single-page landing page layout
    └── styles\global.css      # CSS variables & dark/light theme definitions
```

---

## 3. Important Invariants (DO NOT BREAK)
1. **Never overwrite `public/avatar_original.jpg`**: This is the owner's original photo backup.
2. **Assets Directory in `wrangler.jsonc`**: Must remain `"./dist/client"`. Setting it to `"./dist"` breaks routing with 404 because Astro puts client assets under `dist/client/`.
3. **No Blue/Indigo Palette Regressions**: The user explicitly rejected blue/navy tones. Keep the canvas pure charcoal (`#111113`) with orange accents (`#FF6200`).
4. **Triple Cloud Remote Sync**: Push commits to all 3 remotes (`origin`, `gitlab`, `codeberg`) via `@zzdevxx`.
5. **Real Social Information**:
   - Instagram: `@zzdree_`, 4,163 Followers, `"JESUS IS KING OF KINGS!" Proverbs 21:21 • Part of @rembang.raceway`
   - Threads: `@zzdree_`, `Computer, Electric, Informatic, Technic, System, Sound, Light, Visual Engineer • App & Game Developer (Fullstack) • Photo & Video Specialist (Multimedia).`
   - GitHub: `@zzdevxx`, 21 public repositories

---

## 4. Verification Checkpoints
To verify changes before declaring done:
```bash
npm run build              # Must complete with 1 static route and 0 errors
npx wrangler deploy        # Deploys directly to Cloudflare
curl -sI https://zzdree.my.id/ # Must return HTTP 200 OK
```
