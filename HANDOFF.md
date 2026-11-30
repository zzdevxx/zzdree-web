# HANDOFF.md - zzdree-web

## Snapshot aktif 2026-11-30

- Hub production memakai Astro 7 static output dan `npm run deploy` (`astro build && wrangler deploy --config wrangler.jsonc`). Build terbaru menghasilkan **34 halaman** dan upload tetap berasal dari `dist/client`.
- Commit `694efad` sudah dideploy ke production sebelumnya. Perubahan lokal terbaru (`/in26/` reverse proxy, registry `in26-master`, aksesibilitas & pembersihan CSS) masih di working tree (belum dideploy maupun di-commit).
- Route publik setelah perubahan lokal:
  - `/home` menjadi home kanonik.
  - `/` mengirim redirect permanen **301 ke `/home`** melalui konfigurasi Astro dan `dist/client/_redirects`.
  - `/kinglight/` menjadi proxy portal Kinglight production.
  - `/in26` mengirim redirect **308 ke `/in26/`**, dan `/in26/*` di-reverse-proxy via `proxyIn26()` ke `https://in26-master.zzdree.workers.dev/` (termasuk forwarding method/body API, rewriting `Set-Cookie Path=/` ke `Path=/in26`, rewriting HTML `/assets/` ke `/in26/assets/`, dan `cache-control: no-cache,max-age=0,must-revalidate` pada HTML & `/in26/api/*`).
  - `/aboutme` redirect trailing slash **307 ke `/aboutme/`**, lalu halaman profil publik mengembalikan **200**.
  - `/banklycs/` dan `/zzluxora/` tetap proxy portal production, keduanya mengembalikan **200**.
- `src/pages/aboutme.astro` dibuat sebagai halaman profil mandiri dengan identitas profesional Andreas Restuawanta Christwara, lokasi Semarang, handle publik `@zzdevxx` dan `@zzdree_`, fokus stage systems/cloud edge/research, tiga proyek terpilih, tautan GitHub/GitLab/Codeberg/Instagram/Threads, kontak resmi, tautan footer legal lengkap (`Privacy`, `Terms`, `Data Deletion`), serta atribusi sumber publik. Alias `andreasr35` tidak dipublikasikan karena tidak terverifikasi dari sumber publik yang diperiksa.
- `Navbar.astro` memiliki navigasi `Home`, `Projects`, `About`, `Socials`, dan `Contact` (`About` menuju `/aboutme`), serta `type="button"` pada `#theme-toggle`.
- `src/pages/llms.txt.ts` mencantumkan root redirect, canonical `/home`, `/aboutme`, portal `/banklycs/`, `/zzluxora/`, `/kinglight/`, dan `/in26/`, serta ringkasan fakta profil publik. Daftar proyek tetap dihasilkan dari `src/data/projects.ts`.
- Sumber fakta profil yang dipakai: [GitHub `@zzdevxx`](https://github.com/zzdevxx), [GitLab `@zzdevxx`](https://gitlab.com/zzdevxx), [Codeberg `@zzdevxx`](https://codeberg.org/zzdevxx), dan `https://zzdree.my.id/llms.txt`. Tidak ada follower count, alamat, email pribadi, atau data privat yang dipublikasikan.
- Verifikasi lokal terbaru: `npm test` **36/36 PASS**, `npm run build` **34 halaman PASS**, `dist/client/_redirects` berisi `/ -> /home 301`, dan `git diff --check` bersih.
- Smoke production belum dijalankan untuk perubahan lokal ini. Setelah deploy, verifikasi `/` **301 -> `/home`**, `/home` **200**, `/aboutme` **307 -> 200 `/aboutme/`**, `/banklycs/` **200**, `/zzluxora/` **200**, `/kinglight/` **200**, `/in26/` **200**, dan `/llms.txt` **200**.
- Batas audit UI tetap: uji produksi sebelumnya menggunakan Chromium; belum merupakan penetration test, uji Android fisik, axe/WCAG penuh, load test, atau sertifikasi cross-browser.
- Root workspace `D:\ANDREAS\HANDOFF.md` telah dihapus sesuai permintaan pemilik. Status lanjutan disimpan di handoff repo ini, `D:\ANDREAS\README.md`, dan agent-memory.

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

**Perilaku projects section (`src/pages/home.astro`):**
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

