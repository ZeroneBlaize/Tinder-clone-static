# Kindred

Kindred is a full-stack web and React Native dating app built around written prompts and photo captions instead of rapid binary swiping. It replaces the old static HTML Tinder card mockup with a Hinge-style flow backed by Node, Express, SQLite (or MongoDB), React, and Expo SDK 53 (`mobile/`).

## What replaced the old Tinder mockup

We analyzed the original repository artifact using `rea-agents` (`rea analyze-javascript-application`), recorded every DOM hook and interaction gap in [docs/rea-reconstruction.md](docs/rea-reconstruction.md), and retired the legacy static files (`index.html`, `style.css`, `sandbox.config.json`).

In the old mockup, you only saw a photo stack with Approve or Reject buttons. Kindred changes the core mechanic:

1. Profiles alternate candid photography with three prompt answers (`My simple Sunday ritual`, `An opinion I stand by at dinner`, `Green flags I notice right away`), and you can toggle between **Story view** and the interactive **Swipe deck** (drag cards left to Pass, right to Like with a note, or up for a Rose).
2. You cannot send a blind like to an empty card. Every Like or weekly Rose attaches to a specific photo or prompt item and encourages a short opening note.
3. Weekly Roses prioritize Standouts and pin incoming notes to the top of the recipient's **Likes you** queue.
4. Matching carries the exact prompt snippet and opening note straight into the chat header so nobody starts with "hey".

## Built-in motion and writing tools

- **OpenMotion hero film**: [client/public/media/kindred-launch.mp4](client/public/media/kindred-launch.mp4) is a 12-second, 1920x1080, 30fps MP4 authored and rendered through the local OpenMotion studio and played directly inside the sign-in split view on both web and Expo (`expo-video`).
- **WLAH prompt coach**: Every written prompt and the live `POST /api/ai/prompt-coach` checker flag worn-out dating cliches ("fluent in sarcasm", "partner in crime") and vague buzzwords, nudging people toward specific neighborhood details.
- **Media and input guardrails**: Uploaded photos pass JPEG, PNG, and WebP magic-byte verification (`server/src/guardrails/uploadGuard.ts`) up to 5 MB, while text routes filter secret tokens and script markup.

## Preview captures

### Sign-in & OpenMotion hero film
![Kindred OpenMotion hero landing view](docs/screenshots/landing-motion.png)

### Discover stream & item-level replies
![Kindred Discover profile and prompt view](docs/screenshots/discover-prompts.png)

### Matches & chat with prompt context
![Kindred Matches chat thread with prompt origin strip](docs/screenshots/matches-chat.png)

### Mobile web layout (`390x844`)
![Kindred mobile web Discover view](docs/screenshots/mobile-discover.png)

## Local development

Requires Node.js `>=22.13.0` (tested on Node 24 LTS).

```bash
npm run install:all
npm run dev
```

- API server runs on `http://localhost:4000` using embedded SQLite (`server/data/kindred.sqlite`) automatically when `MONGODB_URI` is unset, and serves `/media` and `/uploads` for web and native clients.
- Vite web client runs on `http://localhost:5173` and proxies `/api`, `/media`, and `/uploads`, adapting from a single-row desktop navigation bar to a bottom-docked tab bar below `860px`.
- Two pre-seeded demo profiles (`@neha_kapoor` and `@samir_patel`) are ready from the sign-in screen with one click.

## React Native mobile app (`mobile/`)

The Expo SDK 53 / React Native (`0.79.2`) app in [mobile/](mobile/App.tsx) shares the same API endpoints across Discover, Standouts, Likes you, Matches chat, We Met check-ins, Dealbreakers, and the WLAH Prompt Coach:

```bash
# Start API + Expo Metro server
npm --prefix server run dev
npm run mobile
```

- Android emulator automatically targets `http://10.0.2.2:4000`; iOS simulator and Expo Web target `http://localhost:4000`. Physical devices can enter a LAN URL right from the sign-in screen (`API URL`) or set `EXPO_PUBLIC_API_URL`.

## Verification commands

```bash
npm run verify
```

`npm run verify` runs `server` + `client` + `mobile` TypeScript checks, `client` + `mobile` ESLint checks, the dependency license audit (`scripts/check-licenses.mjs`), Vitest API and guardrail tests, and production builds (`server/dist` + `client/dist`).

## Credits & Upstream Sources

- **[OpenMotion (`nexu-io/openmotion`)](https://github.com/nexu-io/openmotion)** — motion studio used to author and render the hero launch film (`client/public/media/kindred-launch.mp4`).
- **[Humanizer (`blader/humanizer`)](https://github.com/blader/humanizer)** by Siqi Chen (MIT) & **[Wikipedia `WP:AISIGNS`](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing)** (CC BY-SA 4.0) — editorial AI-tell taxonomy paired with article/preposition rules in [`server/src/guardrails/contentGuard.ts`](server/src/guardrails/contentGuard.ts).
- **Reverse Engineer Anything (`rea-agents`)** — static reconstruction workflow documented in [docs/rea-reconstruction.md](docs/rea-reconstruction.md).

See [LICENSING.md](LICENSING.md) for asset provenance and dependency license checks, [CREDITS.md](CREDITS.md) for full attributions, and [SECURITY.md](SECURITY.md) for security boundaries.

## Contact

Questions, feedback, or collaboration: [zeroneblaize+github@gmail.com](mailto:zeroneblaize+github@gmail.com).

## License

MIT. See [LICENSE](LICENSE) and [LICENSING.md](LICENSING.md).
