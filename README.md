# zzdree.my.id - Personal Portfolio & Systems Hub

[![Live](https://img.shields.io/badge/live-zzdree.my.id-FF6200?style=flat-square)](https://zzdree.my.id)
[![Fallback](https://img.shields.io/badge/fallback-workers.dev-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://zzdree-web.zzdree.workers.dev)
[![Astro](https://img.shields.io/badge/Astro-7-BC52EE?style=flat-square&logo=astro&logoColor=white)](https://astro.build/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-edge_proxy-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/license-MIT-success?style=flat-square)](LICENSE)

Personal landing page and digital hub for **Andreas Restuawanta Christwara** (`zzdree`), a computer engineer, stage lighting architect (ZZLUXORA v10.1), fullstack developer, and multimedia specialist based in Semarang, Indonesia.

- **Primary Domain:** [https://zzdree.my.id](https://zzdree.my.id) (Cloudflare SSL Active)
- **Fallback URL:** [https://zzdree-web.zzdree.workers.dev](https://zzdree-web.zzdree.workers.dev)
- **AI Discovery Profile:** [https://zzdree.my.id/llms.txt](https://zzdree.my.id/llms.txt)

---

## Architecture & Technology Stack

| Domain | Technology / Specification |
|---|---|
| **Core Framework** | Astro 7 (Static Output Mode + Edge Proxy Worker) |
| **Styling & Design System** | Tailwind CSS v4 (`@tailwindcss/vite`), Pure Charcoal Palette (`#111113`) |
| **Hosting & Edge Delivery** | Cloudflare Workers Static Assets + Reverse Proxy (`wrangler 4.x`) |
| **Domain Registrar** | IDWebhost (Nameservers: `kallie.ns.cloudflare.com`, `merlin.ns.cloudflare.com`) |
| **Triple Cloud Git Sync** | GitHub (`origin`), GitLab (`gitlab`), Codeberg (`codeberg`) via `@zzdevxx` |
| **Design Source of Truth** | FigCraft native document (`design/zzdree-landing.figcraft`) |

---

## Design System & Anti-Slop Specification

- **Aesthetic Direction:** Qurifolio Style (Pure Charcoal Grey & Tangerine Orange) with functional components ported from the banklycs ProPresenter 7 console portal. Full spec in `design/MIX-SPEC.md`.
- **Background Canvas:** `#0A0A0F` (Zero blue / navy / purple tint). Pro7 blue `#007AFF` is never used as a surface colour.
- **Surface & Cards:** Panel `#141417`, field `#1C1C1F`, elevated `#202024`, with crisp 1px borders (`#2A2A2E`)
- **Accent Hue:** Tangerine Orange (`#FF6200`, darkened to `#B84400` on light surfaces) as the single accent
- **Status System:** LED green `#30D158` for live indicators, category accents used only as per-category labels
- **Typography:** Inter (sans-serif display and body) plus JetBrains Mono (metadata, console labels, counters)
- **Console Components:** LED status pill, stat cards, projects console toolbar with live search and keyboard-operable segmented tabs
- **Avatar Asset:** Editorial grade high-contrast black & white (`public/avatar_bw.png`), original preserved at `public/avatar_original.jpg`
- **Quality Gates:** Check user-facing copy, tabular numerals, interactive states, contrast, keyboard focus, and responsive behavior before deployment.

---

## Portfolio Registry & Subpath Portals

The public catalog is generated from `src/data/projects.ts`. Home metrics, `/llms.txt`, and project detail pages use that registry as their source of truth.

- **`/banklycs/`** (`zzdree.my.id/banklycs/`) - Proxied portal to [banklycs-download](https://github.com/zzdevxx/banklycs-download) for the Banklycs `v2.7` set builder and SQLite catalog.
- **`/zzluxora/`** (`zzdree.my.id/zzluxora/`) - Proxied portal to [zzluxora-download](https://github.com/zzdevxx/zzluxora-download) for ZZLUXORA `v10.1` installers and a browser DMX preview.
- **`/kinglight/`** (`zzdree.my.id/kinglight/`) - Proxied portal to [kinglight-download](https://github.com/zzdevxx/kinglight-download) for the Kinglight `v0.2.0` Windows simulator release.
- **`/home`** - Canonical portfolio route. The root `/` permanently redirects there with HTTP 301.

Portal HTML, CSS, JavaScript, and JSON responses require revalidation so updated pages load their matching assets. Versioned download routes stream GitHub Release assets and expose checksum metadata from that release.

The Worker caches validated GitHub release metadata for 300 seconds for a requested tag and 60 seconds for `latest`. Concurrent requests share the same lookup. Expired or invalid metadata is rejected, and upstream errors are not cached. The cache is local to each Cloudflare data center, so a cold cache still depends on GitHub API availability.

The hub provides a labelled mobile menu, touch controls at least 44 px, and layouts that reflow for phone, tablet, and desktop widths. Project details and legal pages share the same responsive checks.

Selected registry entries:

- **ZZLUXORA** - Stage lighting console (`v10.1`) with STFT audio analysis, PySide6, Art-Net 4 DMX512, and linked firmware, fixture, and thesis repositories.
- **Banklycs Studio** - .NET 10 and WebView2 tooling that writes ProPresenter 7 `.pro` set files from a 54,204-song SQLite FTS5 catalog.
- **GIA Deliksari Web** - Production church portal at [giadeliksari.my.id](https://giadeliksari.my.id) with Next.js 16 and Cloudflare D1.
- **Jelajah Rembang** - Bilingual civic and tourism portal for Rembang Regency with Astro 7 and Cloudflare Workers.
- **ESP32 Art-Net DMX** - Firmware bridging Art-Net 4 UDP to RS-485 DMX512.
- **in26-master** - Inventory and procurement system for the UKK UNNES 2026 Christmas committee, React 19 + Hono on Cloudflare D1.

---

## Local Development & Commands

```bash
# Install dependencies
npm install

# Start local development server (http://localhost:4321)
npm run dev

# Run worker tests
npm test

# Build for production (outputs static assets to dist/client)
npm run build

# Preview production build locally
npm run preview

# Build fresh assets, then deploy the Worker and static files
npm run deploy
```

---

## Multi-Remote Git Sync

```bash
git push origin main    # GitHub
git push gitlab main    # GitLab
git push codeberg main  # Codeberg
```
