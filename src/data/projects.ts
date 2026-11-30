export type ProjectCategory = 'web' | 'hardware' | 'ai' | 'media';
export type ProjectStatus = 'live' | 'source' | 'research' | 'case-study' | 'archived';

export interface ProjectRelatedLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface ProjectEntry {
  slug: string;
  title: string;
  subtitle: string;
  category: ProjectCategory;
  status: ProjectStatus;
  statusLabel: string;
  featured?: boolean;
  archived?: boolean;
  leadTag: string;
  tags: string[];
  summary: string;
  architectureNotes: string[];
  liveUrl?: string;
  liveLabel?: string;
  repoUrl?: string;
  mirrorUrls?: { label: string; href: string }[];
  relatedLinks?: ProjectRelatedLink[];
}

export const RELEASES = {
  banklycs: {
    version: 'v2.7',
    tag: 'v2.7',
    installer: 'Banklycs-Setup-2.7.0.exe',
  },
  zzluxora: {
    version: 'v10.1',
    tag: 'v10.1',
    installer: 'ZZLUXORA-Setup-10.1.0.exe',
  },
  kinglight: {
    version: 'v0.2.0',
    tag: 'v0.2.0',
  },
} as const;

export const PROJECTS: ProjectEntry[] = [
  {
    slug: 'zzluxora',
    title: 'ZZLUXORA',
    subtitle: `Audio-Reactive DMX512 Stage Lighting Console (${RELEASES.zzluxora.version})`,
    category: 'hardware',
    status: 'live',
    statusLabel: `${RELEASES.zzluxora.version.toUpperCase()} RELEASE`,
    featured: true,
    leadTag: 'Python 3.15',
      tags: ['PySide6', 'NumPy STFT', 'Art-Net 4', 'DMX512', '205/206 Tests'],
    summary:
      'Audio-reactive stage lighting console built for the UNNES computer engineering thesis and GIA Deliksari worship rigs. It analyses audio with Hann STFT and sends Art-Net DMX to stage fixtures across 512 channels plus a grandmaster channel.',
    architectureNotes: [
      'Zero-GUI DSP core (STFT Hann N=2048, H=512 at 22.05 kHz, RMS, Chroma, Spectral Centroid, MFCC) decoupled from PySide6 console UI.',
      'Releases follow strict +0.1 increments starting at v10.0 with PyInstaller + Inno Setup installer.',
      'Cross-repo SHA-256 verification against esp32-artnet-dmx firmware, zz-fixture .qxf definitions, and zzluxora-thesis tools.',
    ],
    liveUrl: '/zzluxora/',
    liveLabel: 'Download Portal',
    repoUrl: 'https://github.com/zzdevxx/zzluxora',
    mirrorUrls: [
      { label: 'GitLab', href: 'https://gitlab.com/zzdevxx/zzluxora' },
      { label: 'Codeberg', href: 'https://codeberg.org/zzdevxx/zzluxora' },
    ],
    relatedLinks: [
      { label: 'Release Portal (/zzluxora/)', href: '/zzluxora/' },
      { label: 'ESP32 Art-Net Node', href: '/projects/esp32-artnet-dmx' },
      { label: 'Fixture Library (zz-fixture)', href: '/projects/zz-fixture' },
      { label: 'Thesis Architecture', href: '/projects/zzluxora-thesis' },
    ],
  },
  {
    slug: 'banklycs',
    title: 'Banklycs Studio',
    subtitle: `ProPresenter .pro Set Builder (${RELEASES.banklycs.version})`,
    category: 'media',
    status: 'live',
    statusLabel: `${RELEASES.banklycs.version.toUpperCase()} RELEASE`,
    featured: true,
    leadTag: '.NET 10',
    tags: ['C# WebView2', 'SQLite FTS5', '54,204 Songs', '.pro Inject'],
    summary:
      'Windows tooling that builds ProPresenter 7 set files from a 54,204-song SQLite catalog. Lyrics are searched offline, selected in a WebView2 deck, and written into a .pro file for ProPresenter.',
    architectureNotes: [
      'Local .NET 10 host and WebView2 interface read the SQLite FTS5 catalog and export ProPresenter-compatible .pro sets.',
      'SQLite FTS5 catalog (106 MiB database) verified with SHA-256 manifest parity across app and download portal.',
      'Per-user Inno Setup installer distributed alongside standalone catalog manifest updates.',
    ],
    liveUrl: '/banklycs/',
    liveLabel: 'Download Portal',
    repoUrl: 'https://github.com/zzdevxx/banklycs',
    relatedLinks: [
      { label: 'Download Portal (/banklycs/)', href: '/banklycs/' },
      { label: 'Banklycs Portal Repo', href: '/projects/banklycs-download' },
    ],
  },
  {
    slug: 'kinglight',
    title: 'Kinglight',
    subtitle: `Tauri Lighting Console Simulator (${RELEASES.kinglight.version})`,
    category: 'hardware',
    status: 'live',
    statusLabel: `${RELEASES.kinglight.version.toUpperCase()} RELEASE`,
    featured: true,
    leadTag: 'Tauri 2 + Rust',
    tags: ['React', 'Three.js', 'Art-Net', 'Windows x64'],
    summary:
      'Desktop lighting console simulator with a stage beam preview, Shape playback controls, fixture output views, and optional Art-Net output for physical lighting systems.',
    architectureNotes: [
      'Tauri 2 desktop shell combines a React and TypeScript interface with a Rust native layer.',
      'The verified v0.2.0 portal distributes Windows x64 installer and portable artifacts from GitHub Releases.',
    ],
    liveUrl: '/kinglight/',
    liveLabel: 'Download Portal',
    repoUrl: 'https://github.com/zzdevxx/kinglight',
    relatedLinks: [
      { label: 'Kinglight Release Portal', href: '/kinglight/' },
      { label: 'Portal Source', href: '/projects/kinglight-download' },
    ],
  },
  {
    slug: 'zzluxora-download',
    title: 'ZZLUXORA Portal',
    subtitle: 'Release Distribution Hub & Browser DMX Preview',
    category: 'web',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'Cloudflare Proxy',
    tags: ['HTML5 / ES6', 'GitHub Releases API', 'DMX Preview', 'DMX 512'],
    summary:
      'Public distribution site for ZZLUXORA Windows installers, release checksums, and a browser preview of fixture colour and channel mapping.',
    architectureNotes: [
      'Reverse-proxied under zzdree.my.id/zzluxora/ via Cloudflare Worker edge routing.',
      'The browser DMX preview demonstrates fixture channel behaviour. It is a visual aid, not an exact port of the desktop emotion model.',
    ],
    liveUrl: '/zzluxora/',
    liveLabel: 'Open /zzluxora/',
    repoUrl: 'https://github.com/zzdevxx/zzluxora-download',
    relatedLinks: [
      { label: 'ZZLUXORA Console', href: '/projects/zzluxora' },
    ],
  },
  {
    slug: 'banklycs-download',
    title: 'Banklycs Portal',
    subtitle: 'Public Installer Portal & Catalog Manifest Sync',
    category: 'web',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'Cloudflare Proxy',
    tags: ['Vanilla JS', 'GitHub Pages', 'SHA-256 Verify', '54,204 Songs'],
    summary:
      'Release page for Banklycs with installer downloads, database checksums, catalog category breakdown, and release metadata under zzdree.my.id/banklycs/.',
    architectureNotes: [
      'Synchronized dynamically with db_manifest.json and GitHub Releases API while keeping static fallbacks fast.',
      'Verified end-to-end by banklycs/tools/verify_release_sync.py against SQLite row counts and Inno Setup build size.',
    ],
    liveUrl: '/banklycs/',
    liveLabel: 'Open /banklycs/',
    repoUrl: 'https://github.com/zzdevxx/banklycs-download',
    relatedLinks: [
      { label: 'Banklycs Studio App', href: '/projects/banklycs' },
    ],
  },
  {
    slug: 'kinglight-download',
    title: 'Kinglight Portal',
    subtitle: `Lighting Console Simulator Release Portal (${RELEASES.kinglight.version})`,
    category: 'web',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'Static Portal',
    tags: ['Tauri 2', 'React', 'Art-Net', 'Windows x64'],
    summary:
      'Release portal for Kinglight, a Tauri desktop lighting console simulator with beam preview, Shape controls, and optional Art-Net output.',
    architectureNotes: [
      'Reverse-proxied under zzdree.my.id/kinglight/ via the Cloudflare Worker without modifying the GitHub Pages source.',
      `The portal reads its verified ${RELEASES.kinglight.version} release snapshot and keeps installer and portable archive assets on GitHub Releases.`,
    ],
    liveUrl: '/kinglight/',
    liveLabel: 'Open /kinglight/',
    repoUrl: 'https://github.com/zzdevxx/kinglight-download',
    relatedLinks: [
      { label: 'Kinglight Desktop App', href: '/projects/kinglight' },
    ],
  },
  {
    slug: 'esp32-artnet-dmx',
    title: 'ESP32 Art-Net DMX512',
    subtitle: 'Dual-Core FreeRTOS Wireless Art-Net 4 Hardware Receiver',
    category: 'hardware',
    status: 'source',
    statusLabel: 'FIRMWARE',
    leadTag: 'ESP32 / C++',
    tags: ['FreeRTOS SMP', 'MAX485 RS-485', 'Art-Net UDP 6454', 'I2C LCD'],
    summary:
      'Production hardware bridge translating Wi-Fi Art-Net 4 UDP packets into compliant USITT DMX512-A serial frames via RS-485 MAX485 transceiver, dedicating Core 0 to timing-critical DMX output and Core 1 to Wi-Fi and captive portal config.',
    architectureNotes: [
      'Pinned 43.07 FPS hardware pacing matched to ZZLUXORA audio frame hops.',
      'All 7 firmware versions and 5 schematics verified byte-for-byte against zzluxora-thesis via SHA-256 parity script.',
    ],
    repoUrl: 'https://github.com/zzdevxx/esp32-artnet-dmx',
    mirrorUrls: [{ label: 'GitLab', href: 'https://gitlab.com/zzdevxx/esp32-artnet-dmx' }],
    relatedLinks: [
      { label: 'ZZLUXORA Console', href: '/projects/zzluxora' },
      { label: 'Release Portal', href: '/zzluxora/' },
    ],
  },
  {
    slug: 'zz-fixture',
    title: 'ZZ-Fixture Library',
    subtitle: 'QLC+ (.qxf) & ZZLUXORA (.zfx) DMX Stage Fixture Profiles',
    category: 'hardware',
    status: 'source',
    statusLabel: 'DEFINITIONS',
    leadTag: 'QLC+ / XML',
    tags: ['DMX Profiles', 'Alien-AL36', 'Kumastb-STL47', 'zzdree-36X'],
    summary:
      'Canonical fixture channel definitions for five physical PAR LED instruments used in GIA Deliksari stage rigs and QLC+ validation templates, synchronized automatically with ZZLUXORA JSON profiles.',
    architectureNotes: [
      'Documents 3CH direct-RGB fixtures (zzdree-36X) alongside 8CH dimmer+program+strobe fixtures.',
      'Automated XML channel order validation against zzluxora/fixtures/*.zfx.',
    ],
    repoUrl: 'https://github.com/zzdevxx/zz-fixture',
    relatedLinks: [
      { label: 'ZZLUXORA Console', href: '/projects/zzluxora' },
      { label: 'DMX Simulator', href: '/zzluxora/#simulator' },
    ],
  },
  {
    slug: 'zzluxora-thesis',
    title: 'ZZLUXORA Research & Thesis',
    subtitle: 'S1 Computer Engineering FT UNNES Academic Documentation',
    category: 'ai',
    status: 'research',
    statusLabel: 'THESIS',
    leadTag: 'MIR / STFT',
    tags: ['FT UNNES', 'Russell 2D Model', 'Black-Box QA', 'Field Protocol'],
    summary:
      'Undergraduate computer engineering thesis documenting STFT Hann windowing, 2D musical emotion regression, black-box UI verification, and field evaluation at Gereja Isa Almasih Deliksari Semarang.',
    architectureNotes: [
      'Source repository remains private while software, firmware, and fixture deliverables are published openly.',
      'Shares identical SHA-256 artnet_dmx firmware archives and verify_blackbox_fb.py audit suite with zzluxora.',
    ],
    liveUrl: '/zzluxora/',
    liveLabel: 'Inspect ZZLUXORA',
    relatedLinks: [
      { label: 'ZZLUXORA Console', href: '/projects/zzluxora' },
      { label: 'ESP32 Hardware Node', href: '/projects/esp32-artnet-dmx' },
    ],
  },
  {
    slug: 'gia-deliksari-web',
    title: 'GIA Deliksari Web',
    subtitle: 'Church Congregation Portal & Ministry Operations System',
    category: 'web',
    status: 'live',
    statusLabel: 'LIVE',
    featured: true,
    leadTag: 'Next.js 16',
    tags: ['React 19', 'Cloudflare Workers', 'Cloudflare D1', 'OpenNext'],
    summary:
      'Bilingual digital home for Gereja Isa Almasih Deliksari featuring sermon archives, service schedules, Google Drive media workflows, and serverless admin APIs deployed on Cloudflare Workers with D1 SQLite.',
    architectureNotes: [
      'Runs Next.js 16 via OpenNext adapter on Cloudflare edge workers with D1 persistent storage.',
      'Custom operational dashboards for pastoral announcements, multimedia rosters, and public prayer requests.',
    ],
    liveUrl: 'https://giadeliksari.my.id/',
    repoUrl: 'https://github.com/zzdevxx/gia-deliksari-web',
  },
  {
    slug: 'erase-drop',
    title: 'EraseDrop',
    subtitle: '100% Client-Side AI Background Remover in the Browser',
    category: 'ai',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'WebGPU / WASM',
    tags: ['React 19', 'Tailwind v4', 'ONNX Runtime', 'Zero Upload'],
    summary:
      'Privacy-first image cutout tool running neural segmentation directly in the visitor browser via WebGPU and WebAssembly, with batch ZIP export and zero server uploads.',
    architectureNotes: [
      'Uses client-side segmentation inference (@imgly/background-removal) with canvas compositing and JSZip batch downloads.',
      'Zero external image transmission or cloud inference queues.',
    ],
    liveUrl: 'https://erase-drop.vercel.app/',
    repoUrl: 'https://github.com/zzdevxx/erase-drop',
  },
  {
    slug: 'jelajah-rembang',
    title: 'Jelajah Rembang',
    subtitle: 'Bilingual Regional Heritage, Tourism & Interactive Map Portal',
    category: 'web',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'Astro 7',
    tags: ['Tailwind v4', 'Leaflet Maps', 'ID / EN', '47 E2E Tests'],
    summary:
      'Bilingual regional showcase for Kabupaten Rembang covering historical landmarks, batik Lasem craft, culinary guides, and interactive Leaflet mapping verified with 47 Playwright tests.',
    architectureNotes: [
      'Zero-JS static islands architecture with Satori OG card generation and responsive Leaflet geometry.',
    ],
    liveUrl: 'https://jelajah-rembang.zzdree.workers.dev/',
    repoUrl: 'https://github.com/zzdevxx/jelajah-rembang',
  },
  {
    slug: 'in26-master',
    title: 'IN26 Master Logistics',
    subtitle: 'UKK UNNES 2026 Event Procurement & Inventory Control Plane',
    category: 'web',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'React 19 + Hono',
    tags: ['Vite 8', 'Cloudflare D1', 'Hono 4', 'PBKDF2 Auth'],
    summary:
      'Multi-division event equipment logistics application tracking procurement, vendor pickups, storage, and return audits across six UKK UNNES 2026 committee teams with append-only history.',
    architectureNotes: [
      'Hono 4 API backed by Cloudflare D1 with browser-side PBKDF2-SHA256 600k-iteration password stretching to stay well within worker CPU limits.',
    ],
    liveUrl: '/in26/',
    liveLabel: 'Open /in26/',
    relatedLinks: [
      { label: 'Direct Workers URL', href: 'https://in26-master.zzdree.workers.dev/', external: true },
    ],
  },
  {
    slug: 'ip26-production',
    title: 'IP26 Production',
    subtitle: 'Live Event Show Control Guides & Browser Stage Simulators',
    category: 'media',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'Cloudflare Assets',
    tags: ['Resolume', 'ProPresenter', 'OBS Studio', 'Live Switcher Sim'],
    summary:
      'Technical command portal for Ibadah Perdana UKK UNNES 2026 uniting crew runbooks, mobile field inventory, interactive Cinelive video switcher training, and ProPresenter live simulators.',
    architectureNotes: [
      'Built as pure static HTML/CSS/JS bundles for resilient offline-friendly loading inside Auditorium UNNES.',
    ],
    liveUrl: 'https://ip26-production.zzdree.workers.dev/',
    repoUrl: 'https://github.com/zzdevxx/ip26-production',
  },
  {
    slug: 'ip26-intercom',
    title: 'IP26 Intercom',
    subtitle: 'Zero-Install LAN WebRTC Mesh Push-to-Talk Crew Comms',
    category: 'media',
    status: 'source',
    statusLabel: 'SOURCE',
    leadTag: 'WebRTC Mesh',
    tags: ['Node.js', 'WebSockets', 'Express', 'Offline LAN'],
    summary:
      'Browser-based push-to-talk production intercom allowing camera operators, switchers, audio FOH, and stage managers to communicate over venue Wi-Fi with zero internet connectivity.',
    architectureNotes: [
      'Self-signed LAN HTTPS bootstrap + WebSocket signaling server orchestrating peer-to-peer WebRTC audio channels.',
    ],
    repoUrl: 'https://github.com/zzdevxx/ip26-intercom',
  },
  {
    slug: 'ip26-zzfx',
    title: 'IP26 zz-suite VJ',
    subtitle: 'Modular Resolume Wire / CWired Stage LED Visual Plugins',
    category: 'media',
    status: 'source',
    statusLabel: 'SOURCE',
    leadTag: 'Resolume Wire',
    tags: ['Novastar 2400x720', 'GLSL / FFGL', 'Python Tools', 'Modular FX'],
    summary:
      'Collection of standalone compiled visual generator and stage transition modules targeted at 2400x720 Novastar LED processors for auditorium worship production.',
    architectureNotes: [
      'Each effect compiles as an isolated Resolume Wire patch with deterministic BPM and strobe parameter bindings.',
    ],
    repoUrl: 'https://github.com/zzdevxx/ip26-zzfx',
  },
  {
    slug: 'ciremai-cashier',
    title: 'RM. Ciremai Cashier',
    subtitle: 'Restaurant POS & Real-Time Self-Ordering Web App',
    category: 'web',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'Supabase Postgres',
    tags: ['Vanilla JS', 'WCAG AAA 16:1', 'QRIS / Cash', 'Receipt Print'],
    summary:
      'Point-of-sale terminal and customer QR self-ordering storefront for RM. Ciremai near UNNES Campus with audio-alert live order queues, QRIS settlement, and thermal receipt formatting.',
    architectureNotes: [
      'Engineered to 16:1 WCAG AAA text contrast in bright kitchen and counter lighting conditions.',
    ],
    liveUrl: 'https://zzdevxx.github.io/ciremai-cashier/order',
    repoUrl: 'https://github.com/zzdevxx/ciremai-cashier',
  },
  {
    slug: 'kana-memory',
    title: 'Kana Memory',
    subtitle: 'Offline JLPT N5 Hiragana, Katakana & Kanji Trainer',
    category: 'web',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'Single-File JS',
    tags: ['Offline PWA', 'JLPT N5', 'Memory Game', 'Flashcards'],
    summary:
      'Zero-dependency single-file Japanese character trainer combining spaced flashcard drills, audio pronunciation, timed memory matching, and JLPT N5 vocabulary tests.',
    architectureNotes: [
      'Zero build steps or external CDN runtime dependencies so it works straight from disk or mobile cache.',
    ],
    liveUrl: 'https://zzdevxx.github.io/kana-memory/',
    repoUrl: 'https://github.com/zzdevxx/kana-memory',
  },
  {
    slug: 'proxy-farm-9router',
    title: 'Proxy Farm 9Router',
    subtitle: 'Public Proxy Harvester, CONNECT Verifier & SQLite Injector',
    category: 'ai',
    status: 'source',
    statusLabel: 'TOOLING',
    leadTag: 'Python 3.11+',
    tags: ['62 Feeds', 'HTTPS CONNECT', '9Router', 'SQLite'],
    summary:
      'Automated proxy discovery pipeline scraping 62 feeds, verifying TLS CONNECT tunneling performance across HTTP/HTTPS/SOCKS5 endpoints, and updating local 9Router routing pools without downtime.',
    architectureNotes: [
      'Evaluates latency and strict TLS handshake integrity before injecting healthy candidates into SQLite state.',
    ],
    repoUrl: 'https://github.com/zzdevxx/proxy-farm-9router',
  },
  {
    slug: 'agent-memory',
    title: 'Agent Memory Hub',
    subtitle: 'Markdown SSOT & SQLite FTS5 Cross-Harness Knowledge Base',
    category: 'ai',
    status: 'case-study',
    statusLabel: 'CASE STUDY',
    leadTag: 'SQLite FTS5',
    tags: ['Python 3.15', '411+ Notes', '5 AI Harnesses', 'Triple Cloud Sync'],
    summary:
      'Cross-project developer memory architecture unifying Claude Code, Antigravity, ZCode, free-pi, and Codex CLI via human-readable Markdown notes mirrored into a fast SQLite FTS5 search index.',
    architectureNotes: [
      'Enforces single-source Markdown truth while synchronizing backups across GitLab, Codeberg, and GitHub remotes.',
      'Private infrastructure repository documented here as a public systems case study.',
    ],
  },
  {
    slug: 'cbt-online',
    title: 'CBT Online School',
    subtitle: 'Computer-Based Testing Platform for PKBM Eagle School',
    category: 'web',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'Cloudflare Workers',
    tags: ['Cloudflare D1', 'Exam Session', 'Edge Runtime'],
    summary:
      'Computer-based testing and examination portal built for PKBM Eagle School with reliable exam session management and edge Cloudflare D1 storage.',
    architectureNotes: [
      'Hosted on Cloudflare Workers edge network at cbt-online.zzdree.workers.dev.',
    ],
    liveUrl: 'https://cbt-online.zzdree.workers.dev/',
  },
  {
    slug: 'suara-fajar-deliksari',
    title: 'Suara Fajar Deliksari',
    subtitle: 'LiveKit WebRTC Dawn Radio & Interactive Prayer Wall',
    category: 'media',
    status: 'source',
    statusLabel: 'SOURCE',
    leadTag: 'LiveKit WebRTC',
    tags: ['Next.js', 'Supabase Realtime', 'Audio Broadcast', 'Tailwind CSS'],
    summary:
      'Sub-500ms LiveKit WebRTC morning audio broadcast platform with synchronized congregation prayer wall and broadcaster studio controls (public Vercel preview currently offline).',
    architectureNotes: [
      'Low-latency LiveKit audio rooms paired with Supabase Postgres Realtime reactions and operator PIN gate.',
    ],
    repoUrl: 'https://github.com/zzdevxx/suara-fajar-deliksari',
  },
  {
    slug: 'zzdree-web',
    title: 'zzdree.my.id Hub',
    subtitle: 'Personal Engineering Hub & Unified Subpath Edge Proxy',
    category: 'web',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'Astro 7',
    tags: ['Cloudflare Workers', 'Edge Proxy', 'WCAG AA', 'Playwright Audited'],
    summary:
      'Central portfolio and unified routing gateway at zzdree.my.id, serving the canonical /home portfolio while transparently reverse-proxying /banklycs/, /zzluxora/, and /kinglight/ at the edge.',
    architectureNotes: [
      'Single dark charcoal design system paired with automated 5-viewport Playwright contrast and layout audits.',
    ],
    liveUrl: 'https://zzdree.my.id/home',
  },
  {
    slug: 'zzdevxx',
    title: 'GitHub Profile Hub (@zzdevxx)',
    subtitle: 'Unified Cross-Cloud Identity, Ecosystem Map & Quick Links',
    category: 'web',
    status: 'live',
    statusLabel: 'LIVE',
    leadTag: 'Markdown Hub',
    tags: ['GitHub Profile', 'GitLab Mirror', 'Codeberg Mirror'],
    summary:
      'Public developer profile entrypoint synchronized with zzdree.my.id, surfacing active releases, thesis ecosystem repositories, and direct web portals.',
    architectureNotes: [
      'Maintained across GitHub, GitLab, and Codeberg with verified non-slop metrics.',
    ],
    liveUrl: 'https://github.com/zzdevxx',
    liveLabel: 'GitHub Profile',
    repoUrl: 'https://github.com/zzdevxx/zzdevxx',
  },
  {
    slug: 'kilat-mail',
    title: 'Kilat Mail v2.0',
    subtitle: 'Archived Serverless Temporary Email & Smart OTP Extractor',
    category: 'web',
    status: 'archived',
    statusLabel: 'ARCHIVED',
    archived: true,
    leadTag: 'Cloudflare Email',
    tags: ['Hono', 'Email Routing', 'OTP Parser', 'Archived Nov 2026'],
    summary:
      'Serverless disposable inbox and OTP parser preserved as read-only reference code after its Cloudflare Pages frontend retired in November 2026.',
    architectureNotes: [
      'Kept intact as historical Workers + Email Routing reference implementation.',
    ],
    repoUrl: 'https://github.com/zzdevxx/kilat-mail',
  },
  {
    slug: 'zzluxora-v9',
    title: 'ZZLUXORA v9 (Archive)',
    subtitle: 'Stage Lighting Console Predecessor (Production Baseline -> v10)',
    category: 'hardware',
    status: 'archived',
    statusLabel: 'ARCHIVED',
    archived: true,
    leadTag: 'Python / PySide6',
    tags: ['STFT Engine', 'Art-Net', 'PyInstaller', 'Superseded by v10.0'],
    summary:
      'Direct predecessor to the unified ZZLUXORA console line featuring early Windows packaging scripts before repository unification and +0.1 incremental versioning.',
    architectureNotes: [
      'Superseded by unified zzdevxx/zzluxora repository starting at v10.0.',
    ],
    repoUrl: 'https://github.com/zzdevxx/zzluxora-v9',
    relatedLinks: [{ label: `Current ZZLUXORA ${RELEASES.zzluxora.version}`, href: '/projects/zzluxora' }],
  },
  {
    slug: 'zzluxora-v8.5',
    title: 'ZZLUXORA v8.5 (Archive)',
    subtitle: 'Stage Lighting Iteration (Fixture & Emotion Calibration)',
    category: 'hardware',
    status: 'archived',
    statusLabel: 'ARCHIVED',
    archived: true,
    leadTag: 'Python / Qt',
    tags: ['MIR Calibration', 'DMX Mapping', 'Superseded by v10.0'],
    summary:
      'Intermediate calibration milestone refining worship music mood boundaries prior to v9/v10 architectural consolidation.',
    architectureNotes: [
      'Preserved read-only as research lineage milestone.',
    ],
    repoUrl: 'https://github.com/zzdevxx/zzluxora-v8.5',
    relatedLinks: [{ label: `Current ZZLUXORA ${RELEASES.zzluxora.version}`, href: '/projects/zzluxora' }],
  },
  {
    slug: 'zzluxora-v8',
    title: 'ZZLUXORA v8 (Archive)',
    subtitle: 'Stage Lighting Iteration (Multi-Fixture Patch & UI)',
    category: 'hardware',
    status: 'archived',
    statusLabel: 'ARCHIVED',
    archived: true,
    leadTag: 'Python / DMX512',
    tags: ['DMX Patch', 'Audio Visualizer', 'Superseded by v10.0'],
    summary:
      'Early multi-fixture patch and DMX visualizer prototype preserved as historical checkpoint in ZZLUXORA thesis development.',
    architectureNotes: [
      'Preserved read-only as research lineage milestone.',
    ],
    repoUrl: 'https://github.com/zzdevxx/zzluxora-v8',
    relatedLinks: [{ label: `Current ZZLUXORA ${RELEASES.zzluxora.version}`, href: '/projects/zzluxora' }],
  },
  {
    slug: 'zzluxora-v7',
    title: 'ZZLUXORA v7 (Archive)',
    subtitle: 'Foundational Prototype (First Art-Net Audio Coupling)',
    category: 'hardware',
    status: 'archived',
    statusLabel: 'ARCHIVED',
    archived: true,
    leadTag: 'Python / UDP 6454',
    tags: ['Art-Net Prototype', 'STFT Baseline', 'Superseded by v10.0'],
    summary:
      'First complete prototype coupling Python STFT audio spectral metrics to live ESP32 Art-Net DMX output.',
    architectureNotes: [
      'Preserved read-only as research origin checkpoint.',
    ],
    repoUrl: 'https://github.com/zzdevxx/zzluxora-v7',
    relatedLinks: [{ label: `Current ZZLUXORA ${RELEASES.zzluxora.version}`, href: '/projects/zzluxora' }],
  },
];

export const CATEGORY_COUNTS: Record<'all' | ProjectCategory | 'archived', number> = {
  all: PROJECTS.length,
  web: PROJECTS.filter((p) => p.category === 'web').length,
  hardware: PROJECTS.filter((p) => p.category === 'hardware').length,
  ai: PROJECTS.filter((p) => p.category === 'ai').length,
  media: PROJECTS.filter((p) => p.category === 'media').length,
  archived: PROJECTS.filter((p) => p.archived).length,
};

const PORTAL_SLUGS = ['banklycs-download', 'zzluxora-download', 'kinglight-download'];

export const PUBLIC_PORTALS = PROJECTS.filter((project) => PORTAL_SLUGS.includes(project.slug));

export const PORTFOLIO_METRICS = {
  totalProjects: PROJECTS.length,
  portfolioCategories: (Object.keys(CATEGORY_COUNTS) as Array<'all' | ProjectCategory | 'archived'>)
    .filter((key) => key !== 'all' && key !== 'archived').length,
  publicPortals: PUBLIC_PORTALS.length,
  linkedRepositories: PROJECTS.filter((project) => project.repoUrl).length,
};
