# 🛡️ Tank Turn Tactics

A real-time & asynchronous multiplayer tactical grid game built with React, TypeScript, and Firebase. Command your tank across a configurable grid, manage Action Points (AP), form alliances or betray rivals, and let eliminated players shape the outcome from the Jury.


---

## ✨ Features

- **Tactical Grid Combat**
  - Move across configurable grid dimensions, shoot enemies within range, repair hearts, or upgrade firing range.
  - Configurable **Chebyshev** (square/diagonal) or **Manhattan** (diamond) range shapes, custom action AP costs, and optional loose heart pickups & AP looting on elimination.
- **Flag Identification & Lobby Picker**
  - Players choose from **249 country/region flags** in the waiting room by clicking the flag square next to their name.
  - Duplicate flags are prevented; any player without a chosen flag when the match starts is automatically assigned a random unused flag.
- **Tick-Based AP Economy**
  - Match presets (**Classic 24h**, **Fast 1h**, **Blitz 2m**) or custom tick intervals distribute AP on each tick.
  - Supports **Gifting AP** and **Gifting Hearts** (including optional self-sacrifice / revivals) to allies within range.
- **Jury System for Eliminated Players**
  - **Lobby Jury:** Dead players vote for living players to award bonus AP on the next tick.
  - **Haunt Jury:** Dead players vote to haunt the top-voted living player, blocking their AP gain on the next tick.
  - Configurable vote visibility (`WHO_VOTED_WHO`, `COUNTS_ONLY`, `NONE`) and tie rules.
- **Local Tactical Sandbox**
  - Built-in `#/sandbox` mode to test moves, combat, range shapes, and tick resolution locally without signing in.

---

## 🗂️ Project Structure

```text
Tank-Turn-Tactics/
├── shared/                 # Deterministic game engine, types, and Vitest unit tests
│   └── src/
│       ├── types.ts        # MatchState, Player, MatchConfig, flag helpers
│       ├── engine.ts       # Pure action validation, state transitions, tick & jury resolution
│       └── __tests__/      # Engine unit tests (Vitest)
├── web/                    # React + Vite + TypeScript frontend
│   └── src/
│       ├── components/     # TacticalGrid, ActionDock, FlagIcon, JuryPanel, ActivityFeed, etc.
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
