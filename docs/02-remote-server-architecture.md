# Tank Turn Tactics — Remote Server & Firebase Architecture

This document defines how the client interacts with an authoritative remote backend (using **Firebase** as the reference stack) to execute the rules defined in [01-game-logic.md](file:///c:/Users/nikop/Documents/_Projects/Tank-Turn-Tactics/docs/01-game-logic.md).

---

## 1. Core Principle: Authoritative Server

Because Tank Turn Tactics is asynchronous and high-stakes (1 AP can take 24 hours to earn), **clients must never be trusted to compute or write game state directly**.

- **Client role:** Authenticate the user, subscribe to real-time state snapshots, render the board, and send *intent* commands (e.g., "Move to (4, 5)").
- **Server role:** Validate authentication, enforce all game rules, resolve concurrent actions atomically, run scheduled AP/Jury ticks, and write the resulting state.

### Reference Firebase Stack
| Concern | Firebase Service | Alternative (Non-Firebase) |
| :--- | :--- | :--- |
| Identity | **Firebase Auth** (Email, Google, Anonymous) | JWT / OAuth2 |
| State Storage & Live Sync | **Cloud Firestore** (`onSnapshot`) | PostgreSQL + WebSockets / Supabase |
| Action Validation & Mutations | **Cloud Functions** (HTTPS Callable) | REST / GraphQL API |
| Scheduled Ticks | **Cloud Tasks** or **Cloud Scheduler** | Cron worker / BullMQ |
| Push Notifications | **Firebase Cloud Messaging (FCM)** | APNs / Web Push |

---

## 2. Firestore Data Model

Storing players, votes, and logs in subcollections prevents hitting Firestore's 1 MB document limit and keeps real-time updates granular.

```text
users/{userId}
├── displayName: string
├── fcmTokens: string[]                  // Private: only readable/writable by owner
└── activeMatchIds: string[]

matches/{matchId}
├── status: "LOBBY" | "ACTIVE" | "ENDED"
├── hostId: string
├── config: MatchConfig                  // Grid size, tickIntervalMs, etc.
├── tickCount: number
├── nextTickAt: Timestamp
├── winnerId: string | null
├── heartPickups: string[]               // Serialized coords, e.g. ["4,7", "11,2"]
├── createdAt: Timestamp
│
├── players/{playerId}
│   ├── displayName: string
│   ├── status: "ALIVE" | "DEAD"
│   ├── x: number
│   ├── y: number
│   ├── hearts: number
│   ├── ap: number
│   ├── range: number
│   └── isHaunted: boolean
│
├── juryVotes/{voterId}                  // Separate doc per dead player
│   ├── targetId: string
│   └── updatedAt: Timestamp
│
└── actionLog/{eventId}                  // Append-only audit trail
    ├── type: string                     // "MOVE" | "SHOOT" | "ELIMINATION" | "TICK" | ...
    ├── actorId: string | null
    ├── targetId: string | null
    ├── payload: map                     // e.g. { from: [2,3], to: [2,4] } or { lootedAp: 2 }
    └── createdAt: Timestamp
```

---

## 3. Client ↔ Server Interaction Flow

### 3.1 Real-Time Subscriptions (Reads)
Once a user opens a match, the client opens Firestore `onSnapshot` listeners on:
1. `matches/{matchId}` (match status, tick timer, heart pickups, winner).
2. `matches/{matchId}/players` (all tank positions, hearts, AP, range, haunted status).
3. `matches/{matchId}/actionLog` (ordered by `createdAt desc`, limited to the latest ~50 entries for the activity feed).
4. `matches/{matchId}/juryVotes/{currentUserId}` (only if the current player is `DEAD`, to show their active vote).

### 3.2 Command Execution (Writes)
Clients invoke **HTTPS Callable Cloud Functions** instead of writing to Firestore directly:

| Endpoint | Caller | Purpose |
| :--- | :--- | :--- |
| `createMatch(config)` | Any auth user | Creates match in `LOBBY` and adds host as first player. |
| `joinMatch(matchId)` | Any auth user | Adds player to `LOBBY` if match hasn't started. |
| `startMatch(matchId)` | `hostId` | Assigns random non-overlapping spawns, sets `ACTIVE`, schedules first tick. |
| `submitAction(req)` | `ALIVE` player | Executes `MOVE`, `SHOOT`, `HEAL`, `UPGRADE_RANGE`, `GIFT_AP`, or `GIFT_HEART`. |
| `castJuryVote(req)` | `DEAD` player | Sets or updates `juryVotes/{uid}` for the current tick cycle. |

#### Idempotency
Every `submitAction` request should include a client-generated `clientRequestId` (UUID). Storing recently processed request IDs (or checking against recent `actionLog` entries) prevents a flaky mobile connection from accidentally double-spending AP on a retry.

---

## 4. Concurrency & Atomic Transactions

Because multiple players can act simultaneously, `submitAction` must execute inside a **Firestore Transaction** (`db.runTransaction`):

1. **Authenticate:** Verify `context.auth.uid` matches the acting `playerId`.
2. **Read:** Fetch `matches/{matchId}` and the `players` collection (needed to verify occupancy for `MOVE` and alive counts for win detection).
3. **Validate:** Run the pure state-transition logic from `01-game-logic.md`. If invalid (e.g., insufficient AP, out of range, tile occupied, target already `DEAD`), abort and return a structured error code (`"OUT_OF_RANGE"`, `"TILE_OCCUPIED"`, `"INSUFFICIENT_AP"`, etc.).
4. **Commit:** Write updated player doc(s), updated `heartPickups` / `match.status` if changed, and a new `actionLog` document in the same atomic transaction.

**Race Condition Handling:** If Player A and Player B both shoot a 1-heart Player C at the exact same millisecond, Firestore's optimistic concurrency control retries the second transaction. On retry, Player C is already `DEAD`, so the second shooter's request cleanly fails validation without losing AP or receiving duplicate loot.

---

## 5. Scheduled Tick Execution (AP Drops & Jury)

Clients must **never** trigger AP drops. Ticks are executed by a trusted server scheduler:

- **Option A — Cloud Tasks (Recommended for exact timing):**
  When `startMatch` runs (and after each tick), enqueue a Cloud Task scheduled for `nextTickAt` carrying `{ matchId, expectedTickCount }`.
- **Option B — Cloud Scheduler Cron (Simpler setup):**
  A scheduled function runs every 1–5 minutes, querying `matches` where `status == "ACTIVE"` and `nextTickAt <= Timestamp.now()`, and processes each match.

### Tick Transaction Safety
Inside the tick handler's transaction:
1. Re-read `match` and verify `match.status == "ACTIVE"` and `match.tickCount == expectedTickCount` (prevents duplicate ticks if a task retries).
2. Read all `players` and `juryVotes`.
3. Resolve Jury votes, distribute `+1 AP` to non-haunted `ALIVE` players, optionally spawn a heart pickup, clear `juryVotes`, increment `tickCount`, and advance `nextTickAt`.
4. Append a `TICK` summary (and `HAUNTED` event if applicable) to `actionLog`.

---

## 6. Security Rules

Firestore Security Rules act as the perimeter defense:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }

    match /matches/{matchId} {
      // Any authenticated user (or match participant) can read match state
      allow read: if request.auth != null;
      // All mutations must go through Cloud Functions
      allow write: if false;

      match /players/{playerId} {
        allow read: if request.auth != null;
        allow write: if false;
      }

      match /actionLog/{eventId} {
        allow read: if request.auth != null;
        allow write: if false;
      }

      match /juryVotes/{voterId} {
        // Optional: keep votes private to the voter until tick resolution
        allow read: if request.auth != null && request.auth.uid == voterId;
        allow write: if false;
      }
    }
  }
}
```

---

## 7. Push Notifications & Optimistic UI

- **Push Notifications (FCM):** Because matches span days, players rely on out-of-app alerts. Trigger FCM notifications asynchronously (via Firestore triggers on `actionLog` or inside the tick worker) for:
  - Daily AP drop (`"+1 AP received"` or `"You were haunted by the Jury!"`)
  - Being shot (`"Player X shot you! 2 hearts remaining."`)
  - Receiving a gift or revival (`"Player Y revived you!"`)
  - Match victory (`"Game Over — Player Z won!"`)
- **UI State Strategy:** Do **not** optimistically mutate tank positions or target hearts on the client, as contested moves/shots can be rejected by the server. Instead, show a brief pending indicator on the action button and let the `onSnapshot` listener update the board as the single source of truth.
