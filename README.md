# Tier List Maker

A small Next.js app for ranking items into S–D (or custom) tiers and exporting a 1600×1000 PNG. State lives in `localStorage` — no account, no database.

## Features

- Click the title to rename it
- Add, rename (double-click or pencil), and delete items
- Drag items between tiers and reorder them (`@dnd-kit`), with a **Move to** menu fallback
- Download a 1600×1000 PNG that matches the on-screen list
- Edit the watermark (default `@orcdev`), tier labels, and colors
- Add or remove tiers, and reset to the seeded example list

## Develop

```bash
pnpm install
pnpm dev
```

Then open [http://localhost:3000](http://localhost:3000).

```bash
pnpm lint
pnpm typecheck
pnpm build
```

## Deploy

Zero-config on [Vercel](https://vercel.com): import the GitHub repo and deploy. The app is static client state only; no environment variables are required.
