# Changelog

## [2.1.0] - 2026-11-12

### Added
- **Swipe Deck across Web and React Native (`client/` and `mobile/`)**: Added a segmented `Story view` / `Swipe deck` switcher in Discover with stacked background card depth, directional drag tilt, live `PASS` / `LIKE` / `ROSE` overlay stamps, upward Rose gestures, keyboard arrow shortcuts on web (`Left`, `Right`, `Up`), and matching tactile action buttons.
- **Six-card seeded demo queue**: Expanded [server/src/db/seed.ts](server/src/db/seed.ts) with four additional local profiles (`@rohan_kulkarni`, `@meera_nair`, `@vikram_sen`, `@diya_menon`) and editorial photography in `client/public/media/profiles/`.
- **Automated Release workflow**: Added [.github/workflows/release.yml](.github/workflows/release.yml) to verify builds and publish GitHub Releases on `v*` version tags.

## [2.0.0] - 2026-11-12

### Added
- Rebuilt static card prototype into **Kindred** using Express, SQLite/MongoDB, React 19, and Expo SDK 53 (`mobile/`).
- Embedded 12s OpenMotion hero film (`client/public/media/kindred-launch.mp4`) and WLAH Prompt Coach guardrails.
