# zzdree-web — Design Spec: Qurifolio x banklycs Mix

Source of truth: `design/zzdree-landing.figcraft`, frame **`zzdree Mix (Qurifolio x banklycs) 1440`** (id `4294967377`).
Preview: `design/mix_render.png`.

Prinsip: **layout, warna, dan identitas tetap gaya awal (Qurifolio)**. Dari banklycs
hanya diambil komponen fungsional yang menambah kegunaan, bukan estetikanya.

## Yang dipertahankan (gaya awal)

| Aspek | Nilai |
|---|---|
| Canvas | `#0A0A0F` |
| Card | `#141417` |
| Border | `#2A2A2E` |
| Accent | `#FF6200` (orange, bukan biru) |
| Heading | Inter, hitam/pekat, tracking negatif |
| Hero | 2 kolom: konten kiri, portrait card kanan |
| About | 2 kolom: narasi kiri, stack list kanan |
| Grid proyek | 3 kolom, kartu 389x260 |

## Yang diambil dari banklycs

1. **Brand badge `[Z]`** di navbar: kotak 28x28 radius 6, fill orange, huruf Z putih bold.
2. **Status pill LED**: pill radius 100, border `#2A2A2E`, dot hijau `#30D158` 7px, teks 11px.
3. **Stat pills**: 4 kartu sejajar, angka 22px bold, label 10px muted.
4. **Console toolbar** di projects: bar radius 10, isi search field + segmented tabs + counter LED.
5. **Segmented tabs**: container radius 7 dengan tab aktif fill orange radius 5, sisanya transparan.
6. **Counter LED**: dot hijau 6px + label mono "12 projects".
7. **Live badge di kartu**: pill kecil `#14291C` + dot hijau + teks mono "LIVE".
8. **Mono label kategori**: teks 8-10px uppercase, tracking lebar, warna per kategori.

## Palet kategori (dari Pro7 system colors)

| Kategori | Warna |
|---|---|
| Hardware / Stage | `#FF6200` |
| Fullstack / Edge | `#32ADE6` |
| AI / Swarms | `#30D158` |
| Runtime / Core | `#BF5AF2` |
| Instagram | `#E1306C` |
| Live / OK | `#30D158` |

## Struktur section (total 3320px tinggi, lebar 1440)

| Section | Tinggi | Isi |
|---|---|---|
| Navbar | 64 | badge Z + wordmark, 4 link, GitHub outline, CTA orange |
| Hero | 720 | status pill, H1 3 baris (baris 3 orange), lead 540px, 2 tombol, 4 stat pill, portrait 420x540 |
| About | 620 | tag orange, H2 34px, 2 paragraf; kanan 4 kartu stack 480px |
| Socials | 560 | tag, H2 28px, 3 kartu 360x200 (Instagram, Threads, Triple Sync) |
| Projects | 900 | tag, H2, toolbar 1240x52, grid 3x2 kartu 389x260 |
| Contact | 380 | tag, H2 38px center, deskripsi 520px, CTA orange, baris sosial |
| Footer | 76 | copyright kiri, stack kanan, border atas |

## Aturan implementasi

- Padding horizontal section: `100px` (konten 1240px di viewport 1440).
- Gap antar section: `0` (tiap section punya padding vertikal sendiri).
- Radius: card `12`, tombol `9-10`, pill `100`, badge `4-7`.
- Font: Inter untuk UI, mono dipakai hanya untuk label teknis dan counter.
- Accent biru Pro7 **tidak dipakai** di permukaan utama. Orange tetap aksen tunggal.
- Kontras teks minimum WCAG 2.2 AA: muted `#8E8E93` hanya untuk teks >= 11px.

## Catatan render

Renderer FigCraft headless hanya punya Inter Regular/Bold dan tanpa JetBrains Mono.
Untuk review visual, font dinormalisasi ke Inter Regular/Bold dan Consolas. Saat
implementasi ke CSS, gunakan weight asli (400/500/600/700/800/900) dan JetBrains Mono
seperti pada `src/styles/global.css`.
