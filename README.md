# zzdree.my.id

Personal landing page for Andreas Restuawanta Christwara — builder of digital tools,
agentic systems, and things that actually work.

**Live:** [zzdree.my.id](https://zzdree.my.id)

## Stack

| Layer    | Technology                             |
|----------|----------------------------------------|
| Framework| Astro 5 (static output)                |
| Styling  | Tailwind CSS v4 (`@theme`)             |
| Hosting  | Cloudflare Pages via Wrangler          |
| Domain   | zzdree.my.id (IDWebhost → Cloudflare)  |

## Development

```bash
npm install
npm run dev        # localhost:4321
npm run build      # production build → dist/
npm run preview    # preview dist/ locally
```

## Deploy

```bash
npx wrangler pages deploy dist --project-name zzdree-web
```

Or push to `main` — Cloudflare Pages CI picks it up automatically once
the project is connected.

## DNS Setup (zzdree.my.id → Cloudflare Pages)

1. Add CNAME `@` → `zzdree-web.pages.dev` in Cloudflare DNS
2. Add custom domain `zzdree.my.id` in Cloudflare Pages settings
3. SSL auto-provisioned by Cloudflare

## Design

FigCraft source: `design/zzdree-landing.figcraft`
