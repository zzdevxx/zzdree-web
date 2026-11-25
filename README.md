# zzdree.my.id — Personal Portfolio & Systems Hub

Personal landing page and digital hub for **Andreas Restuawanta Christwara** (`zzdree`) — Computer engineer, stage lighting architect (ZZLUXORA v10), fullstack developer, and multimedia specialist based in Semarang, Indonesia.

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
- **Accent Hue:** Radiant Tangerine Orange (`#FF6200` / `#E55800` hover) as the single accent
- **Status System:** LED green `#30D158` for live/pulse indicators, category accents `#32ADE6` and `#BF5AF2` only as per-category labels
- **Typography:** Inter (Sans-serif display & body) + JetBrains Mono (metadata, console labels, counters)
- **Console Components:** brand badge `[Z]`, LED status pill, glass stat cards, projects console toolbar with live search and segmented tabs
- **Avatar Asset:** Editorial grade high-contrast black & white (`public/avatar_bw.png`), original preserved at `public/avatar_original.jpg`
- **Quality Gates:** 100% compliant with Sovereign Anti-Slop Directive (Zero em dashes, tabular numerals on metrics, 5-state interactive contract, WCAG 2.2 AA focus-visible).

---

## Portfolio Showcase (27 Projects) & Subpath Portals

- **`/banklycs/`** (`zzdree.my.id/banklycs/`) - Proxied portal to [banklycs-download](https://github.com/zzdevxx/banklycs-download) (.NET 10 + WebView2, 54,204 songs SQLite FTS5).
- **`/zzluxora/`** (`zzdree.my.id/zzluxora/`) - Proxied portal to [zzluxora-download](https://github.com/zzdevxx/zzluxora-download) (ZZLUXORA `v10.0`, RGBW/DMX512 simulator).

1. **ZZLUXORA** - Stage lighting console (`v10.0`), STFT Hann DSP, PySide6, Art-Net 4 DMX512, linked to `esp32-artnet-dmx`, `zz-fixture`, and `zzluxora-thesis`.
2. **GIA Deliksari Web** - Production Church Portal live at [giadeliksari.my.id](https://giadeliksari.my.id) (Next.js 16, Cloudflare D1).
3. **Banklycs Studio** - Worship lyrics projection workstation in .NET 10 & WebView2 managing 54,204 songs in SQLite FTS5.
4. **Jelajah Rembang** - Bilingual civic & tourism exploration portal for Rembang Regency (Astro 7, Cloudflare Workers).
5. **ESP32 Art-Net DMX** - Microcontroller transceiver firmware bridging Art-Net 4 UDP to RS-485 DMX512.
6. **9Router & Proxy Farm** — Local AI multi-agent gateway with OpenAI-compatible REST API & 11.69B+ token history.
7. **CBT Online School** — Live computer-based examination platform for PKBM Eagle School.
8. **ZZ-Spectra 3D** — WebGL real-time 3D audio spectrum visualizer (Three.js r185).
9. **Agent Memory Engine** — Cross-session episodic memory engine for AI coding agents with SQLite FTS5.
10. **IP26 Live Production** — Auditorium broadcast multimedia pipeline at UNNES Semarang.
11. **EraseDrop** — 100% client-side in-browser AI background remover.
12. **Ciremai Cashier (POS)** — Real-time restaurant POS with Supabase cloud sync.

---

## Local Development & Commands

```bash
# Install dependencies
npm install

# Start local development server (http://localhost:4321)
npm run dev

# Build for production (outputs static assets to dist/client)
npm run build

# Preview production build locally
npm run preview

# Deploy manually via Wrangler
npx wrangler deploy
```

---

## Multi-Remote Git Sync

```bash
git push origin main    # GitHub
git push gitlab main    # GitLab
git push codeberg main  # Codeberg
```
