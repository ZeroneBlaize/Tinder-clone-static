# Licensing & Asset Provenance

1. **Software License**: Application source code is licensed under MIT (`LICENSE`).
2. **Legacy Removal**: Removed unattributed 2023 CodeSandbox assets (`image/logo.png`, `image/tinder.jpg`, `index.html`, `style.css`, `sandbox.config.json`) and external `randomuser.me` / `unsplash.com` hotlinks.
3. **Trademark Hygiene**: **Kindred** is an independent educational web app inspired by intentional prompt-based dating UX. It is not affiliated with Hinge, Match Group, or Tinder.
4. **Media Assets**: All profile photographs in `client/public/media/profiles/` and the launch film in `client/public/media/kindred-launch.mp4` were created specifically for this project.
5. **Upstream Credits & Open-Source Projects**:
   - **[OpenMotion (`nexu-io/openmotion`)](https://github.com/nexu-io/openmotion)**: Local HTML/GSAP Motion.md studio used to render `client/public/media/kindred-launch.mp4`.
   - **[Humanizer (`blader/humanizer`)](https://github.com/blader/humanizer)** (MIT, by Siqi Chen) & **[Wikipedia: Signs of AI writing (`WP:AISIGNS`)](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing)** (CC BY-SA 4.0): AI-writing tell patterns adapted alongside English article/preposition checks in [`server/src/guardrails/contentGuard.ts`](server/src/guardrails/contentGuard.ts).
   - **Reverse Engineer Anything (`rea-agents`)**: Static bundle & DOM analysis methodology documented in [`docs/rea-reconstruction.md`](docs/rea-reconstruction.md).
6. **Dependencies**: Checked via `npm run check:licenses` (`scripts/check-licenses.mjs`) for permissive open-source licenses.
