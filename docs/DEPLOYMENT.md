# Technical architecture and deployment plan

Existing repository: BestLifeVentures/Thats-Enough-Slider. Original main preserved. Initial work in game/world-001 for review. Owner reported completing hosting and provider configuration separately; live URL and deployed commit have not yet been verified.

## Implemented local proof of concept

Node HTTP process, JSON store, authoritative state, room/player tokens, public-safe board projection, private authenticated player projection. State updates synchronous within single process; proposals are immutable after acceptance, stored with authoritative times/status. Polling approximately 1.2 seconds (not instant delivery); conflict detection at server acceptance. Timers close rounds; fast mode for development. Native browser speech recognition and speech synthesis when available; typed/manual fallback. Local character vault is browser-scoped, not real user authentication or multi-device sync. No real money or paid services.

## Gated Cloudflare pilot (implemented; owner reports deployment)

A single Durable Object coordinates small private playtests, including room and browser-vault state. It uses authoritative server-side tokens, a required host access code, bounded request rates and room lifetimes, atomic room/vault persistence, alarms for round deadlines, per-round stale-request checks, and reserved AI-call budgets. Static assets are served by Workers Assets. This is a small pilot architecture, not a production-scale service.

From the project root, an authorized Cloudflare account owner can run:

```sh
npm test
npx wrangler login
npx wrangler deploy --keep-vars
# Only if the host secret is not already configured:
npx wrangler secret put PLAYTEST_ACCESS_CODE
```

Choose a strong unique host access code at the secret prompt. Hosting fails closed until the secret is configured. Share room codes only with the intended players; host access alone is not production identity verification. For local Wrangler development, copy `.dev.vars.example` to `.dev.vars` and set a strong test code there, then run `npx wrangler dev`. Do not commit these files. The account deployment and actual Workers runtime still need verification. No paid provider credentials are required for the deterministic pilot. Do not replace existing provider secrets. The Worker preserves dashboard-configured variables via keep_vars; /api/health reports the configured providers without exposing keys, but does not make a paid provider call.

### Live since 2026-12-21

- Address: https://jivelife.bestlifeventures.com (private playtest: opening a room needs the host code). Deploy from the project root with `npx wrangler deploy`; keep both `routes` lines in `wrangler.toml`.
- AI: the Worker calls BLV's Supabase function `jive-ai` (source in the BLV repo). It holds the Claude and GPT keys and fixes model, size and quality: `claude-haiku-5-5` for text, `gpt-image-2` low 1536x1024 for scenes. Every $5 spent in a month sends the owner a notice; nothing stops.
- Before anyone without the host code can open a room, sign-in and an O-credit charge must exist. Do not remove the host gate.
- Share picture and icon: `public/art/share.jpg`, `public/art/icon-512.png`.

## Production target: existing GitHub + Supabase + Cloudflare

- GitHub: dedicated development branch, review before main/deployment. Maintain explicit approved decisions and tests.
- Supabase: real authenticated user identity and session participants, RLS; database transactions for atomic proposal acceptance and AP/Coin reservation; idempotent round resolution, secure private projections, retention and durable life variants/history. Draft SQL in supabase/migrations is unexecuted and needs review. Do not treat a client as a trusted game engine or allow browser write access to resources, outcomes, objectives, timers, XP or finances.
- Cloudflare: static front end and backend Worker or Durable Object/server orchestration. The gated Worker replaces Node filesystem storage for the pilot. Production should partition room coordination and persistent account storage appropriately, add scalable realtime delivery, and verify failure/recovery and authentication. Authentication verifies JWT or session claims before service-side queries. Use allowed origins, HTTPS, rate limits, accessibility, privacy and age-appropriate design.
- Provider API: server-only Claude Messages and compatible JSON action/narration adapters, plus an OpenAI-compatible image adapter connected to round scenes. Server reserves at most one paid image attempt per active round (default 6, max 8 per room) and discards stale results. Only public scene facts are sent; images are delivered separately from polled state. Slow or failed generation falls back to text with no round delay. Latest image chunks are deleted on round change or room expiry. Actual provider costs/credentials require live validation. ElevenLabs and provider-specific transcription deferred. Realtime game data server-side. Never put secret keys in GitHub source, URL or client JS; configure deployment secrets when authorized.
- Data: collections/templates, variants (max two active by identity & owner, retired archived), world versions, sessions, room participants, public state, private state, knowledge grants, proposals/accepted agreements, ledger events, round snapshot/resolve idempotency, persistent pair history, public reputation and scoped observer evidence, media and usage budget. Version world/rules so prior results remain interpretable.

## Before launch

- Extend implemented finite opportunity activation, stock, approach weighting and state-dependent world conditions into a broader schema-validated world patch resolver while preserving player control. Robust dependency graph and side effects, complete information/asset/ownership/access primitives, NPC economy, objective generation, dynamic scene pacing.
- Add robust server auth, storage and true realtime; transaction tests under parallel requests and failure/retry, ownership and per-room subscription enforcement. Local public room code is not strong authentication. Local JSON file includes tokens and private state; never deploy exposed or multi-instance as-is. Add disconnected/abandoned room recovery, secure retention and account device recovery; do not require actual child account information in playtest.
- Enforce production budget per session by measured tokens, calls, media and max retry; target $5. No current provider paid cost verified. Voice availability browser-dependent; actual AI inference, audio/image cost and latency not measured.
- Initial roster and backstories approved for pilot; core portrait concepts are integrated. Still need gameplay feedback, final artwork/brand, additional guest identities and monetization approval.
- Testing: 40 automated tests including engine/vault/reputation/world, end-to-end HTTP, UI template checks, and mocked Durable Object storage/alarm tests. Mocked storage tests do not validate the actual Cloudflare runtime. A real browser smoke test was attempted but Chromium executable is absent from the runtime; browser visuals and interactions require actual-device testing. Test on mobile, desktop, multiple devices, larger groups, timer accuracy, readability and voice permissions. No real family playtesting yet. No guarantee of balance, replay uniqueness or arbitrary free-form action support.
