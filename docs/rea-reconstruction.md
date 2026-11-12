# REA Reverse-Engineering & Clean-Room Reconstruction Record

- **Tooling**: `rea-agents@6.7.0` (`rea analyze-javascript-application`)
- **Legacy Target**: `Tinder-clone-static` (`15096b2`)
- **Root Artifact SHA-256**: `51a87cb2451fb0defdc0de0e6e6686865c85d862600e646975a28690743eac70`
- **REA Evidence ID**: `ev_e7c7e62eed88bdd0b996b14978f3df1786ba7ffa704b3be348b847a3c4367c45`
- **Inventory Graph SHA-256**: `2d89f117b15765901dddc88e81fb8036253f07160757b7c48b057ada24cae00c`

## Observed Legacy Architecture
1. `package.json` mounted `index.html` through `serve` with zero JavaScript modules (`No admitted JavaScript source produced semantic IR`).
2. `index.html` rendered a fixed sidebar of hardcoded `Lorem ipsum` messages alongside `randomuser.me` / `unsplash.com` hotlinks and unclickable `no` / `star` / `heart` buttons.
3. No authentication, database, content safety check, license manifest, or automated tests existed.

## Clean-Room Re-Architecture ("Kindred")
Rather than recreating a blanket swipe card stack, Kindred adopts an intentional, prompt-first matching architecture:

| Legacy Element | Kindred Replacement | Where Implemented |
| :--- | :--- | :--- |
| Static card (`index.html`) | Modular Discover stack mixing photos and 3 text prompts | `client/src/pages/DiscoverPage.tsx` |
| Blanket swipe buttons | Node-specific Heart / Weekly Rose requiring target photo or prompt context | `client/src/components/MatchNoteModal.tsx` |
| Static star button | Curated Standouts view gated to Weekly Roses | `client/src/pages/StandoutsPage.tsx` |
| Fake sidebar chat (`Caroline x5`) | Inbound Likes queue (Roses pinned top) + mutual Match threads + date check-ins | `client/src/pages/LikesPage.tsx`, `ChatPage.tsx` |
| Generic placeholder prose | Copy checked against `wlah` rules + live `/api/ai/prompt-coach` cliche detector | `server/src/guardrails/contentGuard.ts` |
| Unattributed photos | Bespoke editorial photos + OpenMotion `1920x1080` launch film | `client/public/media/` |
