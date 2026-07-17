# DaForge Biohacking — Cloudflare Workers Git Deployment

This version is made specifically for the Cloudflare screen that asks for:

- Build command
- Deploy command

## Repository layout

public/
  index.html
  logo.png

src/
  worker.js

wrangler.jsonc
package.json
.gitignore

## Cloudflare setup screen

Project name:
daforgebiohacking

Build command:
Leave blank

Deploy command:
npx wrangler deploy

Non-production branch builds:
Optional; leave unchecked for now.

## After the first successful deployment

Open:

Workers & Pages
> daforgebiohacking
> Settings
> Variables and Secrets

Add:

RESEND_API_KEY
- Type: Secret
- Value: a NEW Resend API key

ORDER_TO_EMAIL
- Type: Variable
- Value: daforgebiohacking@gmail.com

For initial Resend testing, ORDER_FROM_EMAIL may be omitted because the Worker falls back to:

DaForge Biohacking <onboarding@resend.dev>

After verifying your own domain in Resend, add:

ORDER_FROM_EMAIL
- Type: Variable
- Value: DaForge Biohacking <orders@your-verified-domain.com>

## Security

Do not paste the Resend key into:
- public/index.html
- src/worker.js
- wrangler.jsonc
- GitHub

The key already exposed in chat/screenshots should be revoked and replaced.

## Test

Visit:

https://YOUR-WORKER.workers.dev/api/submit-order

A browser GET should return:

{"error":"Method not allowed."}

Then test checkout from the homepage.
