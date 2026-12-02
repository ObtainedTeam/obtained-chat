# Obtained chat

AI-klantenservice voor flip'nsleep en Bug Away: chatwidget op beide sites, Claude als agent,
overname via Telegram en via het dashboard op `/admin`.

- `public/widget.js`: de chatwidget. Op de site: `<script src="https://<domein>/widget.js" data-brand="flipnsleep" defer></script>`
- `public/admin/`: dashboard voor Tom en Yannick (Supabase-login, alleen e-mails uit `ADMIN_USERS`)
- `api/`: start, message, poll (widget), admin (dashboard), telegram (bot-webhook), shopify (order-webhook), setup
- `kb/`: kennisbank per merk. `lib/catalog-*.json`: producten voor de productkaarten
- `supabase/schema.sql`: tabellen, eenmalig uitvoeren in de Supabase SQL Editor

Sleutels staan alleen als omgevingsvariabelen in Vercel (zie `.env.example`). Na het invullen eenmalig
`/api/setup?key=<SETUP_KEY>` openen om de Telegram-bots te koppelen.
