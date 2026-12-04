# Tank Turn Tactics — Game Logic Specification

## 1. What is Tank Turn Tactics?

**Tank Turn Tactics** is an asynchronous, social-strategy game originally prototyped by Luke Muscat and Joe Gatling at Halfbrick Studios. Played on a shared 2D grid over days or weeks, players receive Action Points (AP) on a slow, periodic schedule (traditionally 1 AP per day) and can spend them at any time to move, shoot, heal, upgrade range, or trade resources with nearby players.

Because actions are scarce and the board updates asynchronously, the core gameplay happens through **alliances, negotiations, betrayal, and social engineering**—reinforced by **The Jury**, where eliminated players vote daily to block a living player from receiving their AP.

---

## 2. Configurable Match Ruleset (`MatchConfig`)

To support both the classic slow-burn office format and faster digital sessions, core parameters should live in a match configuration object:

| Parameter | Default (Classic) | Description |
| :--- | :--- | :--- |
| `gridWidth`, `gridHeight` | `16`, `16` | Dimensions of the 2D board (e.g., scaled to player count). |
| `startingHearts` | `3` | Initial HP for each player. |
| `maxHearts` | `null` (uncapped) or `5` | Optional upper bound on hearts (if capped, blocks Heal/pickup above max). |
| `startingAp` | `0` (or `1`) | Initial AP at match start. |
| `startingRange` | `2` | Initial interaction/shooting radius in grid cells. |
| `tickIntervalMs` | `86400000` (24h) | Time between global AP distribution & jury resolution ticks. |
| `allowDiagonals` | `true` | If `true`, uses Chebyshev distance (8-way). If `false`, uses Manhattan distance (4-way). |
| `deadTanksBlockTiles` | `true` | Dead tanks remain on the board and occupy their tile (required for revival targeting). |
| `enableHeartSpawns` | `true` | Whether random loose hearts spawn on empty tiles on each tick. |
| `juryTieRule` | `"NONE_HAUNTED"` | How ties in Jury votes are handled: `"NONE_HAUNTED"` or `"ALL_TIED_HAUNTED"`. |
| `allowSelfSacrificeGift` | `false` | Whether a player with 1 heart can gift their last heart (killing themselves). |

---

## 3. Core State Model

The game state should be deterministic and serializable:

```text
MatchState
├── matchId: string
├── status: "LOBBY" | "ACTIVE" | "ENDED"
├── config: MatchConfig
├── tickCount: number
├── nextTickAt: timestamp
├── winnerId: string | null
├── players: Map<PlayerId, Player>
├── heartPickups: Set<CoordKey>        // Empty tiles containing a loose heart
├── juryVotes: Map<VoterId, TargetId>  // Current cycle's votes from DEAD players
└── actionLog: ActionLogEntry[]

Player
├── id: string
├── displayName: string
├── status: "ALIVE" | "DEAD"
├── position: { x: number, y: number }
├── hearts: number
├── ap: number
├── range: number
└── isHaunted: boolean                 // Set on tick if targeted by Jury; blocks next AP grant
```

---

## 4. Coordinate System & Distance Metrics

All spatial checks (movement, shooting, gifting, revival) use a deterministic grid distance function `distance(a, b, allowDiagonals)`:

- **Chebyshev (8-way, default):**
  $$\text{dist}(a, b) = \max(|a_x - b_x|, |a_y - b_y|)$$
  - Adjacent tiles (including diagonals) have `dist == 1`.
  - Range `2` forms a `5×5` square centered on the player.
- **Manhattan (4-way, orthogonal only):**
  $$\text{dist}(a, b) = |a_x - b_x| + |a_y - b_y|$$
  - Adjacent orthogonal tiles have `dist == 1`.

**Line of Sight:** There are no walls or line-of-sight obstructions in the standard ruleset; any player within `dist <= actor.range` is a valid target.

**Tile Occupancy:**
- A tile is **occupied** if any `ALIVE` player is at `(x, y)`, or if `deadTanksBlockTiles` is `true` and any `DEAD` player is at `(x, y)`.
- `heartPickups` do **not** block occupancy; moving onto a tile with a heart pickup consumes it.

---

## 5. Match Lifecycle

1. **Lobby (`LOBBY`):**
   - Players join the match. Minimum 2 players (recommended 6–16+) to start.
2. **Start Match (`LOBBY` → `ACTIVE`):**
   - Assign each player a unique random coordinate `(x, y)` within `[0, gridWidth - 1] × [0, gridHeight - 1]`.
   - *(Recommended)* Enforce a minimum spawn separation (e.g., `dist > startingRange`) so players cannot shoot each other on turn 0 before negotiating.
   - Initialize `hearts = startingHearts`, `ap = startingAp`, `range = startingRange`, `status = "ALIVE"`, `isHaunted = false`.
   - Schedule `nextTickAt = now + tickIntervalMs`.
3. **Active Play (`ACTIVE`):**
   - **Asynchronous Real-Time Actions:** Unlike strict turn-based games, any `ALIVE` player with sufficient AP can execute actions at any time—there is no turn order.
   - **Periodic Ticks:** At each `tickIntervalMs`, the global tick routine runs (see Section 6).
4. **End Match (`ACTIVE` → `ENDED`):**
   - Triggered immediately whenever the count of `ALIVE` players drops to `<= 1`.
   - If 1 `ALIVE` player remains, set `winnerId` to that player's ID. (If 0 remain due to an edge case like self-sacrifice, `winnerId = null` / draw).

---

## 6. Periodic Tick Logic (AP Drop & Jury Resolution)

When `now >= nextTickAt` while `status == "ACTIVE"`, execute the tick atomically in this exact order:

1. **Resolve Jury Votes:**
   - Count votes in `juryVotes` (only counting votes cast by currently `DEAD` players targeting currently `ALIVE` players).
   - Determine the `ALIVE` player(s) with the highest vote count (if `totalVotes > 0`).
   - Apply `juryTieRule`:
     - If there is a unique top-voted player (or all tied players if `ALL_TIED_HAUNTED`), mark them `hauntedForThisTick = true`.
     - Otherwise, no one is haunted this tick.
2. **Distribute Action Points:**
   - For every `ALIVE` player:
     - If `hauntedForThisTick` is `true`: do **not** grant AP; set `player.isHaunted = true` (for UI visibility until the next tick) and log a `HAUNTED` event.
     - Otherwise: `player.ap += 1` and `player.isHaunted = false`.
3. **Environmental Event (Optional Heart Spawn):**
   - If `enableHeartSpawns` is `true`:
     - Find all unoccupied tiles that do not already have a `heartPickup`.
     - If at least one exists, pick one at random and add it to `heartPickups`.
4. **Reset Cycle:**
   - Clear `juryVotes`.
   - Increment `tickCount += 1`.
   - Advance `nextTickAt += tickIntervalMs`.

---

## 7. Player Actions & Validation Rules

Every action is modeled as a pure, validated state transition: `(MatchState, Action) -> Result<MatchState, ValidationError>`.

Common preconditions for all **living** actions (`MOVE`, `SHOOT`, `HEAL`, `UPGRADE_RANGE`, `GIFT_AP`, `GIFT_HEART`):
- `match.status == "ACTIVE"`
- `actor` exists and `actor.status == "ALIVE"`

### 7.1 Move (`1 AP`)
- **Preconditions:**
  - `actor.ap >= 1`
  - `targetCoord` is within grid bounds (`0 <= x < gridWidth`, `0 <= y < gridHeight`).
  - `distance(actor.position, targetCoord) == 1`
  - `targetCoord` is **unoccupied**.
- **Effects:**
  - `actor.ap -= 1`
  - `actor.position = targetCoord`
  - If `targetCoord` is in `heartPickups`:
    - Remove `targetCoord` from `heartPickups`.
    - If `maxHearts == null` or `actor.hearts < maxHearts`: `actor.hearts += 1`.

### 7.2 Shoot (`1 AP`)
- **Preconditions:**
  - `actor.ap >= 1`
  - `target` exists, `target.id != actor.id`, `target.status == "ALIVE"`
  - `distance(actor.position, target.position) <= actor.range`
- **Effects:**
  - `actor.ap -= 1`
  - `target.hearts -= 1`
  - **If `target.hearts <= 0` (Elimination):**
    - `target.hearts = 0`
    - `target.status = "DEAD"`
    - **Loot Transfer:** `actor.ap += target.ap`; `target.ap = 0`
    - Remove any `juryVotes` targeting `target.id`.
    - Check win condition: if `count(ALIVE) <= 1`, transition match to `ENDED` and set `winnerId`.

### 7.3 Add a Heart / Heal (`3 AP`)
- **Preconditions:**
  - `actor.ap >= 3`
  - If `maxHearts != null`: `actor.hearts < maxHearts`
- **Effects:**
  - `actor.ap -= 3`
  - `actor.hearts += 1`

### 7.4 Upgrade Range (`3 AP`)
- **Preconditions:**
  - `actor.ap >= 3`
- **Effects:**
  - `actor.ap -= 3`
  - `actor.range += 1`

### 7.5 Gift / Transfer AP (`amount >= 1 AP`)
- **Preconditions:**
  - `amount` is a positive integer (`>= 1`) and `actor.ap >= amount`.
  - `target` exists, `target.id != actor.id`, `target.status == "ALIVE"`
  - `distance(actor.position, target.position) <= actor.range`
- **Effects:**
  - `actor.ap -= amount`
  - `target.ap += amount`

### 7.6 Gift / Transfer Heart & Revival (`1 Heart`)
- **Preconditions:**
  - `target` exists, `target.id != actor.id`
  - `distance(actor.position, target.position) <= actor.range`
  - If `allowSelfSacrificeGift == false`: `actor.hearts >= 2` (else `actor.hearts >= 1`).
  - If `target.status == "ALIVE"` and `maxHearts != null`: `target.hearts < maxHearts`.
- **Effects:**
  - `actor.hearts -= 1`
  - **If `target.status == "DEAD"` (Revival):**
    - `target.status = "ALIVE"`
    - `target.hearts = 1`
    - `target.ap = 0`
    - `target.isHaunted = false`
    - Remove `target.id` from `juryVotes` (they are no longer a juror).
  - **Else (`target.status == "ALIVE"`):**
    - `target.hearts += 1`
  - *(If `allowSelfSacrificeGift` is `true` and `actor.hearts == 0`, handle `actor` death and check win condition.)*

### 7.7 Cast Jury Vote (`0 AP` — Dead Players Only)
- **Preconditions:**
  - `match.status == "ACTIVE"`
  - `actor` exists and `actor.status == "DEAD"`
  - `target` exists and `target.status == "ALIVE"`
- **Effects:**
  - `juryVotes.set(actor.id, target.id)` (overwrites any previous vote by `actor` in the current tick cycle).

---

## 8. Concurrency & Edge Cases

1. **Simultaneous Actions (Race Conditions):**
   - Because players act asynchronously in real time, two players may attempt to shoot the same 1-heart target or move into the same tile at the exact same moment.
   - **Rule:** Actions must be serialized atomically (e.g., via server transaction). The first committed action mutates state; the second is re-validated against the new state and rejected if preconditions no longer hold (e.g., tile is now occupied, or target is already `DEAD`, so the second shooter does not waste 1 AP or get duplicate loot).
2. **Revival Positioning:**
   - Because `deadTanksBlockTiles` keeps a dead tank's coordinates reserved, reviving a dead player never causes two tanks to overlap on the same tile.
3. **Stalemate / Inactivity:**
   - Because players only gain AP on ticks and cannot lose AP without spending it or dying, two passive players could hoard AP indefinitely. Optional house rules (such as an AP cap or shrinking grid/sudden death after `N` ticks) can be layered onto the tick routine if desired.
