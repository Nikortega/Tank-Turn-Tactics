# <img src="web/src/assets/logo.svg" alt="Tank Turn Tactics" width="32" height="32" /> Tank Turn Tactics

A real-time & asynchronous multiplayer tactical grid game built with React, TypeScript, and Firebase. Inspired by the original game idea from **Halfbrick Studios**. Command your tank across a configurable grid, manage Action Points (AP), form alliances or betray rivals, and let eliminated players shape the outcome from the Jury.

---

## 🎯 How to Play

1. **Join or Create a Match**
   - Sign in with a username & password or jump in as a guest, then create a new lobby or join an existing one.
   - Pick your country/region flag in the waiting room and review the match rules before the host starts. (You can also practice anytime in `#/sandbox` without signing in.)
2. **Earn & Spend Action Points (AP)**
   - Every tank starts with a pool of **AP** and **Hearts** on a shared grid.
   - New AP is distributed automatically on each **Tick** (24h Classic, 1h Fast, 2m Blitz, or custom intervals).
3. **Command Your Tank**
   - **Move:** Spend AP to advance to an adjacent tile (and pick up spawned hearts if enabled).
   - **Fire:** Shoot any enemy tank inside your firing range to deal 1 heart of damage.
   - **Upgrade / Repair:** Spend AP to increase your firing range or repair a lost heart (when enabled by the match rules).
   - **Gift AP or Hearts:** Transfer AP or hearts to another tank within range to build alliances, fund teammates, or set up a betrayal.
4. **Survive—or Shape the Game from the Jury**
   - When your hearts hit `0`, your tank is eliminated and you join the **Jury**.
   - Vote each tick to either award bonus AP to a living player (**Lobby Jury**) or **Haunt** the top-voted player to block their next AP gain (**Haunt Jury**).
   - The last tank standing wins!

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

---

## 🔥 Set Up Your Own Firebase / Firestore Project

If you fork or clone this repository and want to run it against your own backend:

1. **Create a Firebase Project**
   - Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. **Enable Authentication**
   - In **Build → Authentication → Sign-in method**, enable:
     - **Email/Password** (used for username & password accounts)
     - **Anonymous** (used for Quick Guest Sign-In)
3. **Create a Firestore Database**
   - In **Build → Firestore Database**, create a database in your preferred region (start in **Production mode**).
4. **Register a Web App & Update `web/src/firebase.ts`**
   - In **Project Settings → Your apps**, register a new **Web** app (`</>`) and copy the generated `firebaseConfig` object into `web/src/firebase.ts`.
5. **Point `.firebaserc` to Your Project**
   - Update `.firebaserc` so `"default"` matches your new Firebase project ID:
     ```json
     {
       "projects": {
         "default": "your-firebase-project-id"
       }
     }
     ```
6. **Deploy Firestore Security Rules**
   - Log in with the Firebase CLI (`firebase login`) and deploy the included rules:
     ```bash
     firebase deploy --only firestore:rules
     ```
7. **Run Locally or Deploy Hosting**
   - Run `npm run dev` to test locally, or `npm run build && firebase deploy --only hosting` to publish your own instance.
   - *(Recommended)* Restrict your browser API key in **Google Cloud Console → APIs & Services → Credentials** to your hosting domain(s) and `http://localhost:5173/*`.
