# Credits & Attributions

**Kindred** is an independent open-source full-stack web and React Native dating application released under the MIT License (see [`LICENSE`](LICENSE) and [`LICENSING.md`](LICENSING.md)).

## Upstream Tools & Editorial Sources

- **[OpenMotion (`nexu-io/openmotion`)](https://github.com/nexu-io/openmotion)** — local HTML/GSAP motion studio used to author and render the hero launch film (`client/public/media/kindred-launch.mp4`).
- **[Humanizer (`blader/humanizer`)](https://github.com/blader/humanizer)** by Siqi Chen (MIT) and **[Wikipedia: Signs of AI writing (`WP:AISIGNS`)](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing)** (CC BY-SA 4.0) — editorial AI-tell taxonomy paired with English article/preposition rules in `server/src/guardrails/contentGuard.ts`.
- **Reverse Engineer Anything (`rea-agents`)** — static reconstruction audit documented in [`docs/rea-reconstruction.md`](docs/rea-reconstruction.md).

## Core Open-Source Stack

- **Web (`client/`):** React, TypeScript, Vite, Tailwind CSS, Lucide Icons, DOMPurify.
- **Mobile (`mobile/`):** Expo SDK 53, React Native, `expo-video`.
- **Backend (`server/`):** Node.js, Express, TypeScript, embedded SQLite (`node:sqlite`), MongoDB/Mongoose (optional), Zod, Helmet, `bcryptjs`, JWT, Multer, Vitest.

## Trademark Notice

Kindred is not affiliated with, endorsed by, or sponsored by Hinge, Tinder, or Match Group.
