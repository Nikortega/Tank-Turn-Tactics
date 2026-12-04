# <img src="web/src/assets/logo.svg" alt="Tank Turn Tactics" width="32" height="32" /> Tank Turn Tactics

A real-time & asynchronous multiplayer tactical grid game built with React, TypeScript, and Firebase. Command your tank across a configurable grid, manage Action Points (AP), form alliances or betray rivals, and let eliminated players shape the outcome from the Jury.


---

## ✨ Features

- **Tactical Grid Combat**
  - Move across configurable grid dimensions, shoot enemies within range, repair hearts, or upgrade firing range.
  - Configurable **Circular**, **Square (Chebyshev)**, or **Simple (Manhattan)** range shapes, custom action AP costs, optional diagonal movement, persistent or disappearing wreckage, and periodic heart pickups & AP looting on elimination.
- **Flag Identification & Lobby Picker**
  - Players choose from **249 country/region flags** in the waiting room by clicking the flag square next to their name.
  - Duplicate flags are prevented; any player without a chosen flag when the match starts is automatically assigned a random unused flag.
- **Tick-Based AP Economy**
  - Match presets (**Classic 24h** with configurable UTC tick time, **Fast 1h**, **Blitz 2m**) or custom tick intervals distribute AP on each tick.
  - Supports **Gifting AP** and **Gifting Hearts** (including optional self-sacrifice / revivals) to allies within range.
- **Visibility & Fog-of-War Controls**
  - Toggle whether enemy AP (`showEnemyAp`) and enemy firing range (`showEnemyRange`) are visible or hidden, and configure **Activity Feed** visibility (`NONE`, `OWN`, `GLOBAL`).
  - View active match rules anytime via the **Config** modal in the top HUD.
- **Jury System for Eliminated Players**
  - **Lobby Jury:** Dead players vote for living players to award bonus AP on the next tick.
  - **Haunt Jury:** Dead players vote to haunt the top-voted living player, blocking their AP gain on the next tick.
  - Configurable vote visibility (`WHO_VOTED_WHO`, `COUNTS_ONLY`, `NONE`) and tie rules.
- **Local & Mid-Game Tactical Sandbox**
  - Built-in `#/sandbox` mode from the main menu to test moves, combat, range shapes, and tick resolution locally without signing in.
  - **Mid-Game Sandbox:** Launch a local sandbox directly from an active match via the **Sandbox** button in the top HUD—preserving the match's exact ruleset with a **Global** sandbox log while keeping any hidden enemy data (`showEnemyAp`, `showEnemyRange`, hidden jury votes, and live match history) concealed.

---

## 🗂️ Project Structure

```text
Tank-Turn-Tactics/
├── shared/                 # Deterministic game engine, types, and Vitest unit tests
│   └── src/
│       ├── types.ts        # MatchState, Player, MatchConfig, flag helpers
│       ├── engine.ts       # Pure action validation, state transitions, tick/jury resolution, sandbox snapshots
│       └── __tests__/      # Engine unit tests (Vitest)
├── web/                    # React + Vite + TypeScript frontend
│   └── src/
│       ├── assets/         # Logo and tactical SVG icons/tiles
│       ├── components/     # TacticalGrid, ActionDock, TopHud, GameConfigModal, FlagIcon, JuryPanel, ActivityFeed
│       ├── pages/          # LobbyPage, MatchRoomPage, SandboxPage
│       └── services/       # Firebase Firestore lobby & match synchronization
├── docs/                   # Architecture, game logic, and UI design notes
├── firebase.json           # Firebase Hosting & Firestore rules config
└── firestore.rules         # Firestore security rules
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- npm 9+
- Firebase CLI (`npm i -g firebase-tools`) for deployment

### Install Dependencies
```bash
npm install
```

### Run Development Server
```bash
npm run dev
```

### Run Unit Tests
```bash
npm test
```

### Build for Production
```bash
npm run build
```

### Deploy to Firebase Hosting
```bash
firebase deploy --only hosting
```
