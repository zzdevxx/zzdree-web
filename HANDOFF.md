# HANDOFF.md - zzdree-web

## Snapshot aktif 2026-11-26

- UI dipublikasikan pada commit `10c6165`, sinkron ke GitHub, GitLab, dan Codeberg. Portal Banklycs `a2efec9` (+ copy/fallback fix), ZZLUXORA `509b9b5` (+ doc/fallback sync); kedua GitHub Pages berstatus `built`.
- Deploy menggunakan `npm run deploy`, yang menjalankan `astro build && wrangler deploy --config wrangler.jsonc`. Build menghasilkan 31 halaman dan aset harus tetap dari `dist/client`.
- Worker terbaru: `5dcea07f-2b82-4299-99c2-c75f9322bb27` (menggantikan `90254094-1c90-421a-95ca-56ca252c8128`).
- Perbaikan Worker & hub pada penutupan lanjutan:
  - `src/worker.ts`: menambahkan fallback tervalidasi ke halaman rilis web GitHub (`releases/latest` -> `releases/expanded_assets/<tag>` + `HEAD` `content-length`) saat `api.github.com` membalas `403`/`429` rate limit, sehingga `/banklycs/sha256`, `/zzluxora/sha256`, dan `/download/*` tetap mengembalikan HTTP 200 tanpa token/kredensial tambahan, sambil tetap menolak metadata cacat dan tidak pernah meng-cache error.
  - `src/pages/data-deletion.astro` & `src/pages/privacy.astro`: memperbaiki key `localStorage` dari `theme` ke `zzdree-theme` dan mengganti `innerHTML` pada form erasure menjadi konstruksi DOM aman (`createElement` + `textContent`).
  - `src/data/projects.ts`, `src/components/Navbar.astro`, `src/pages/index.astro`, `CLAUDE.md`: menyelaraskan tag test ZZLUXORA (`205/206 Tests`), menghapus `backdrop-filter: blur(...)`, serta memperbarui referensi `src/pages/llms.txt.ts` dan jumlah 30 repo `PERSONAL`.
  - Verifikasi sebelum/sesudah deploy: `29/29` unit test (`test/worker.test.mjs` + `test/responsive.test.mjs`), build 31 halaman, Wrangler dry-run, anti-slop strict (`src/` 11 berkas 0 error/0 warning), dan uji live `https://zzdree.my.id` (HTTP 200 untuk `/`, `/banklycs/`, `/zzluxora/`, `/banklycs/sha256`, `/banklycs/sha256?tag=v2.6`, `/zzluxora/sha256`, `/llms.txt`, `/privacy/`, `/terms/`, `/data-deletion/`, serta HEAD 200 untuk ketiga aset download).
- Menu HP, layout 320 sampai 1920 px, landscape, teks 200%, dua tema, halaman detail/legal, dan navigasi tanpa JavaScript diuji lewat Chromium pada sesi UI `10c6165`. Gate UI live 0 actionable, 0 overflow dokumen, 0 kegagalan kontras terdeteksi. axe-core dan perangkat Android fisik tidak diuji.
- Verifikasi keyboard production tambahan lulus 25/25 di 390 dan 1440 px untuk ketiga situs (`keyboard-live-final-20261126/report.json`).
- Cache kode portal sudah diperbaiki: HTML/CSS/JS/JSON mendapat `no-cache,max-age=0,must-revalidate` dan `cdn-cache-control: no-cache`.
- Snapshot visual `design/current_render.png` diperbarui dari browser pada 1440 px.
- Root workspace `D:\ANDREAS\HANDOFF.md` memuat status lengkap aplikasi, batas `LOCAL`/ProPresenter, hash rilis, dan penutupan tersisa (uji lapangan FASE 6 fisik, keputusan pembimbing skripsi, serta smoke installer/ProPresenter nyata).
- Catatan penutupan memori `agent-memory` (notes `419` & `420` + catatan penutupan lanjutan) di-mirror ke Markdown dan disinkronkan; note untracked tugas lain (`417`, `423`, `424`) tetap dikecualikan dari stage.

## Arsip 2026-11-12

> **Date:** 2026-11-12  
> **Status:** Production Live & Verified (HTTP 200 OK)  
> **Live URL:** https://zzdree.my.id | https://zzdree-web.zzdree.workers.dev  

---

## 1. Executive Summary for Next Agent
`zzdree-web` is the personal portfolio and digital identity landing page for **Andreas Restuawanta Christwara** (`zzdree`). It is live on Cloudflare Workers with Static Assets attached to the custom domain `zzdree.my.id`, including edge proxy routes for `/banklycs/` and `/zzluxora/`. The design strictly follows the pure dark charcoal palette (`#111113`) and radiant tangerine orange (`#FF6200`), free of AI slop patterns.

---

## 2. Key Files & Structure

```
D:\ANDREAS\PERSONAL\zzdree-web\
├── astro.config.mjs           # Astro 7 config with static output & cloudflare adapter
├── wrangler.jsonc             # Wrangler config (src/worker.ts + ASSETS ./dist/client)
├── package.json               # Dependencies (@astrojs/cloudflare, tailwindcss v4)
├── design\
│   ├── zzdree-landing.figcraft# Native FigCraft design source of truth
│   ├── MIX-SPEC.md            # Written spec of the active Qurifolio x banklycs mix
│   ├── qurifolio_original.png # Original Dribbble reference shot
│   └── current_render.png     # Full-page 1440px snapshot, regenerate after any visible change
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
3. **No Blue/Indigo Palette Regressions**: The user explicitly rejected blue/navy tones. Keep the canvas pure charcoal (`#0A0A0F` / `#111113`) with orange accents (`#FF6200`). The Pro7 blue `#007AFF` must never become a surface colour.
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

The design snapshot at `design/current_render.png` is a 1440px full-page
capture. Regenerate it whenever the page changes visibly, or it stops being
usable as a reference:

```bash
npx --yes serve dist/client -l 4351        # in another shell
# Playwright: viewport 1440x1000, wait ~1.2s, force img loading=eager,
# scroll to bottom and back, then screenshot with fullPage:true
python -c "import struct;d=open('design/current_render.png','rb').read(33);print(struct.unpack('>II',d[16:24]))"
```

---

## 5. Design System: Qurifolio x banklycs Mix (SELESAI & LIVE)

> **Keputusan pemilik:** percobaan adopsi penuh gaya ProPresenter 7 (commit `eccff3e`)
> **ditolak** dan sudah di-revert (`844e6b7`). Layout asli Qurifolio dipertahankan; dari
> `banklycs-download` hanya diambil komponen yang punya nilai fungsional.

**Sumber kebenaran desain:**
- Frame FigCraft: `zzdree Mix (Qurifolio x banklycs) 1440` (id `4294967377`) di `design/zzdree-landing.figcraft`
- Spesifikasi tertulis: `design/MIX-SPEC.md`
- Frame lama `Landing Page - Desktop 1440` (id `2`) dan frame Pro7 (id `4294967358`) dibiarkan utuh sebagai referensi historis, jangan dihapus

**Yang dipertahankan dari desain awal:**
- Canvas `#0A0A0F`, card `#141417`, border `#2A2A2E`, aksen tunggal orange `#FF6200`
- Hero 2 kolom dengan portrait card, About 2 kolom, grid proyek 3 kolom

**Kontrak warna aksen (jangan disatukan lagi):**
- `--accent` = hue orange untuk teks, border, dan label. Di mode terang bernilai `#B84400` karena `#FF6200` gagal AA di latar putih.
- `--accent-solid` = orange yang digelapkan (`#C24700`) khusus untuk mengisi tombol yang memuat teks putih. Jangan pakai `--accent-solid` sebagai warna teks.
- Alasan: putih di atas `#FF6200` hanya mencapai 3.0:1, di bawah ambang WCAG AA 4.5:1 untuk label 13-15px.

**Status aksesibilitas (terverifikasi):** seluruh 261 node teks lolos WCAG AA di tema terang dan gelap pada lebar 1440 dan 390, tanpa overflow horizontal. Audit ulang dengan Playwright bila token diubah.

**Yang diambil dari banklycs:**
- Brand badge `[Z]` di navbar, tombol GitHub outline
- Status pill dengan LED hijau berdenyut di permukaan gelap
- 4 stat card berbingkai dengan angka tabular
- Console toolbar projects: search live, segmented tabs, counter LED
- Badge mono uppercase `LIVE` / `SOURCE` di kartu proyek

**Token baru di `global.css`:** `--mono`, `--canvas`, `--panel`, `--panel-head`,
`--field`, `--stroke`, `--stroke-soft`, `--led`, `--led-dim`, `--cat-cyan`,
`--cat-purple`, `--radius-card/btn/field/badge`, `--container`, `--gutter`,
plus utility `.container-mix`, `.mono-label`, `.led-dot`, `.tabular-num`.

**Perilaku projects section (`src/pages/index.astro`):**
- Filter kategori dan search berjalan bersamaan (AND), bukan saling menimpa
- Shortcut `/` memfokuskan search, `Escape` mengosongkan dan mengembalikan 12 kartu
- Counter teks ikut berubah (`N projects`) dan empty state muncul saat 0 hasil
- Setiap kartu punya atribut `data-search` yang menggabungkan nama, subtitle, deskripsi, dan tag

**Yang sengaja TIDAK diadopsi:** palet biru Pro7 (`#007AFF`) sebagai warna permukaan,
Acrylic glassmorphism berat, Live Console Simulator penuh, dan analogi navigasi Sidebar.
Alasannya: bertentangan dengan invariant #3 dan menutupi identitas visual pemilik.

**Verifikasi yang sudah dilakukan:**
- `npm run build` sukses, 1 route, 0 error
- Filter 12 -> 3 (hardware), search `cloudflare` dalam hardware -> 0 hasil
- Search `zzluxora` -> 1 hasil, tanpa hasil -> empty state tampil
- `Escape` reset ke 12, `/` memfokuskan search
- Mode terang: header dan profile card sudah diperbaiki kontrasnya
- Mobile 390px: 0 px overflow horizontal, toolbar jadi 2 baris

**Catatan terbuka:** lima tab filter tidak muat penuh di 390px dan perlu di-scroll
horizontal. Ini perilaku yang dipilih, bukan bug. Kalau ingin diringkas di mobile,
ubah label jadi `All / Web / Hardware / Lainnya` pada breakpoint 900px.

