# World 001 — The Last Departure

Jive Life (working product name) is a voice-first, face-to-face multiplayer social strategy game prototype. **The Last Departure is a world title, not the approved product name.** The primary experience is people negotiating and deciding together; AI represents the fictional world, not an adversary or a human decision-maker.

## Run the playtest (Node.js 22+)

```sh
npm test
npm start
```

Open http://localhost:3000. Host a room, share its code, and have 3–12 players join on their devices. On a LAN, use the host computer's local network address if permitted by the network/firewall. For development testing, use separate browser profiles/private windows or separate devices; the temporary character vault belongs to the browser. Enable **Development mode** to resolve rounds early. A shared screen is optional (open it from the lobby). Each player still has their own private view.

There are no package dependencies. The server uses a local JSON store in `data/` (ignored by Git). This is a single-instance, trust-limited prototype, not a production deployment. Do not expose it directly to the public internet. No production Supabase resources were created in this workspace. The owner reported hosting and provider configuration completed separately; actual deployed URL/build and live API status have not yet been verified. A gated Cloudflare private-pilot Worker is included; see the deployment guide.

## What works

- Lobby, room codes, six named core character lives, two optional Christmas characters, extra-seat guest fixtures, ambition, temporary seasonal duplicate rule, independent room credentials.
- Timed Connect & Choose, optional shared screen, native read-aloud, natural text/voice input where browser speech recognition is available.
- Public world board and private character panel; three private attribute radar charts, expandable public Reputation (Wealth, Impact, Reliability), private discoveries, objective tracking and round updates.
- Contextual NPC reactions to observed reputation; verified public contributions and mutually consented public agreement outcomes update perception without revealing private traits or financial balances. Public reputation persists per character life.
- Coin offers, resource and information transfers, accepted effort commitments, conditional payment, editable pending proposals, first valid acceptance wins; server validates balances and AP.
- Rules-based local action interpreter, deterministic validation/RNG, four baseline safety routes plus up to three discoverable alternate routes, NPC preferences, world conditions, final safety/score/XP/wealth.
- Session-specific finite opportunities, private tradable discoveries, optional player-led route activation, action/resource reservations, finite NPC stock, and actual resource-assisted progress. World conditions respond to verified readiness gains and capacity pressure.
- Execution approaches (practical, relational, analytical, organizing, inventive, prepared) change relevant attribute weighting without new player-facing stat categories.
- Browser-scoped persistent test character vault, up to two lives per identity, explicit retirement, bounded progression, relationship history.
- Optional Claude Messages or compatible AI classifier and public narration, plus optional asynchronous per-round GPT image illustrations based only on verified public world facts. No provider credentials are included or required for local mode.

## Private hosted playtest (Cloudflare)

The Worker and Durable Object configuration are included. The private pilot uses a server-only host access code, durable room and vault storage, atomic settlement and server alarms. Run the test suite first; see [deployment instructions](docs/DEPLOYMENT.md). This has not been deployed or verified against the actual Workers runtime. Do not use as a public launch.

## Optional AI (not configured or benchmarked)

Copy relevant variables from `.env.example` into a **server-side** environment. For Node 22+ use `node --env-file=.env src/server.mjs` or your deployment secret manager. For Claude, set AI_PROVIDER=anthropic, AI_API_KEY and AI_MODEL; the adapter defaults to Anthropic’s Messages API. Alternatively set the base URL, model and API key for a Chat Completions-compatible endpoint. The adapter expects JSON responses; incompatible responses fail safely. It classifies action submissions and drafts deals, can propose limited contacts, and narrates resolved public events. The engine remains authoritative. The local prototype without an AI provider is deliberately **limited** to known routes, server-owned alternate opportunities and action categories; it is not yet unrestricted generative world simulation. Use named targets in the local mode. Examples: "Investigate the Harbor ferry"; once a private opportunity arrives, "Organize the Service launch as a safety route" (if that opportunity exists in this session); "Help advance the Harbor ferry by talking to the crew; use 1 equipment". Coin amounts must be explicit, e.g. "offer 25 Coin".

Optional scene art uses the owner-configured OpenAI-compatible image adapter: set IMAGE_ENABLED=1, OPENAI_API_KEY and AI_IMAGE_MODEL on the server, IMAGE_QUALITY=low by default, IMAGE_MAX_CALLS=6 (maximum 8). Only one attempt per active round, never a retry from a client; unavailable or late art does not stop play. Images use public facts and are not authority for game decisions. No actual paid API call or cost verified in development. ElevenLabs narration, provider-specific transcription, and Supabase authentication/storage/realtime are deferred. Do not commit credentials. The named eight-character roster, lifestyle portraits and initial story/attribute baselines are now playable; extra-seat guests, balancing, UX and financial formulas remain pilot content. Skins tied to developed characteristics are planned, not implemented.

## Project map

- `src/characters.mjs` — starting character data, approved pilot names, immutable public identity projection, and legacy-life migration
- `src/engine.mjs` — rules, validation, event ledger, scoring, world state, views
- `src/world.mjs` — session-specific finite assets, discoverable alternatives, conditions, stock and validated route activation
- `src/approach.mjs` — bounded execution method and attribute weighting
- `src/reputation.mjs` — public perception, observer-scoped evidence and provisional NPC response
- `src/vault.mjs` — local persistence and character variation history
- `src/ai.mjs` — optional Claude or compatible provider adapter with explicit AI boundaries
- `src/image.mjs`, `src/scene.mjs` — server-only provider and bounded asynchronous scene illustration
- `src/server.mjs` — single-process HTTP API, authentication tokens, timers
- `src/worker.mjs` and `wrangler.toml` — gated private-pilot Cloudflare runtime and configuration
- `public/` — responsive playtest interface
- `tests/` — rules and end-to-end HTTP tests
- `docs/GAME_DESIGN.md` — agreed principles and provisional mechanics
- `docs/AI_CONTRACT.md` — authority, prompts, and future world adapter
- `docs/CHARACTER_REVIEW.md` — character approval checkpoint
- `docs/DEPLOYMENT.md` — planned Cloudflare + Supabase architecture and gaps
- `supabase/migrations/0001_draft.sql` — unexecuted schema proposal

How the game works today: `docs/HOW_THE_GAME_WORKS.md`. What a world file holds: `WORLDS.md`.
