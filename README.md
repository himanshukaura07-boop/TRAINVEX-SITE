# TRAINVEX

A responsive workout planner and tracker with a Cloudflare Worker API and D1 persistence.

## Features
- Workout dashboard with weekly activity, workout plans, exercise search, and progress tracking
- Account profiles with nickname and a private per-user data record
- Encrypted backup storage API (the browser encrypts before upload)
- D1 migrations and local development with Wrangler
- No third-party runtime dependencies

## Local development
1. Install Node.js 20+ and Wrangler: `npm install`
2. Create a local D1 database binding: `npx wrangler d1 create trainvex`
3. Put its database_id into wrangler.toml.
4. Apply schema: `npm run db:migrate:local`
5. Start: `npm run dev`

The first visit creates an anonymous local profile. Use Settings to set a nickname. The backup API stores only opaque encrypted payloads.

## Deploy
Create a Cloudflare D1 database and set its id in wrangler.toml. Configure `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as GitHub Actions repository secrets. The workflow deploys migrations and Worker on pushes to main. Use a strong random `APP_SESSION_SECRET` Worker secret before public launch. This standalone repo is not automatically linked to the separate ChatGPT Sites project.
