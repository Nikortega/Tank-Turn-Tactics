# Tank Turn Tactics — UI Design Elements & Choices

This document outlines the user interface architecture, visual elements, and UX choices for Tank Turn Tactics, supporting the rules in [01-game-logic.md](file:///c:/Users/nikop/Documents/_Projects/Tank-Turn-Tactics/docs/01-game-logic.md) and the real-time server model in [02-remote-server-architecture.md](file:///c:/Users/nikop/Documents/_Projects/Tank-Turn-Tactics/docs/02-remote-server-architecture.md).

---

## 1. Design Philosophy

- **Glanceable & Check-In Friendly:** Players may open the app for 30 seconds a day to check if they survived the night, see their AP drop, and decide their next move. Critical state must be readable in under 3 seconds.
- **Zero-Accidental-Spend UX:** Since 1 AP can represent an entire day of waiting, every AP-spending action must be deliberate, previewable, and protected against mis-taps.
- **Social & Tension-Forward:** The UI should surface who is within striking distance, who is hoarding AP, and who the Jury is haunting—fueling the psychological meta-game.

---

## 2. Screen Architecture

### 2.1 Lobby & Match Hub
- **Active Matches List:** Cards showing match name, alive/total player count, countdown to next tick, and **actionable badges** (e.g., `"2 AP Ready"`, `"Haunted"`, or `"Jury Vote Open"`).
- **Create Match Flow:** Presets for common `MatchConfig` profiles (*Classic 24h*, *Fast 1h*, *Blitz 5m*) with an expandable "Custom Rules" section (grid size, diagonal toggle, heart spawns, jury tie rule).
- **Join Match:** Shareable invite code or deep link.

### 2.2 Main Game View (4-Zone Layout)
- **Desktop:** Split-pane layout—the **Tactical Grid** occupies ~65–70% on the left; **Action Dock, Activity Feed, and Jury Panel** sit in a tabbed or stacked sidebar on the right.
- **Mobile (Portrait):**
  1. **Top HUD Bar:** Compact strip with Tick Countdown, Alive Count, and the player's own **Hearts**, **AP**, and **Range** (plus a purple `HAUNTED` pill if blocked this cycle).
  2. **Tactical Grid:** Pinch-to-zoom and pan canvas/grid occupying the center viewport.
  3. **Bottom Action Dock:** Contextual buttons for self-actions and selected-target actions.
  4. **Slide-Up Drawer:** Activity Feed and Jury Panel.

### 2.3 Match Over / Victory Screen
- Modal or banner overlay announcing the `winnerId`, total ticks survived, and quick stats (eliminations, revivals, AP looted), with a **"Inspect Final Board"** toggle to review the board and `actionLog`.

---

## 3. Tactical Grid & Visual Elements

### 3.1 Tile & Pickup States
| Element | Visual Representation |
| :--- | :--- |
| **Empty Tile** | Subtle bordered cell with alternating low-contrast checkerboard or coordinate grid lines. |
| **Valid Move Target** | Highlighted border/fill (e.g., cyan/blue) when `Move` mode is active. |
| **Range Overlay** | Semi-transparent tinted boundary (`(2 * range + 1) × (2 * range + 1)` for Chebyshev) showing exact reach. |
| **Loose Heart Pickup** | Distinct pulsing heart icon centered on the tile. |

### 3.2 Tank Token Anatomy
Each tank on the grid is a compact, information-rich token:
- **Identity:** Unique player color + short 2–3 character initials or avatar icon.
- **Living Tank (`ALIVE`):** Crisp tank silhouette with:
  - **Hearts indicator** (e.g., red pips or `♥ 3`).
  - **AP badge** (e.g., gold bolt/number `⚡ 2`) so players can spot who is dangerous or worth looting.
  - **Haunted Aura:** Purple/ghostly outline if `isHaunted == true`.
- **Dead Tank (`DEAD`):** Desaturated/grayed-out wreckage icon with a small skull/crosshair marker. Remains clearly visible on its tile to communicate that it **blocks movement** and can be **targeted for revival**.

### 3.3 Threat Inspection (Tap / Hover Any Tank)
- Selecting *any* tank (friend or foe) opens a lightweight **Inspector Pill** showing their exact `Hearts`, `AP`, `Range`, and `Status`, **and temporarily draws their shooting range on the grid** so you can immediately see whether you are standing in their firing line.

---

## 4. Contextual Action Dock & Confirmation Flow

### 4.1 Living Player Actions
- **Move (`1 AP`):** Tapping `Move` highlights all valid adjacent unoccupied tiles. Tapping a highlighted tile shows a quick confirmation (`"Move to (5, 4) for 1 AP?"`—or confirms immediately if the user enables "Fast Move" in settings).
- **Shoot (`1 AP`):** Tapping an `ALIVE` enemy within range (or tapping `Shoot` first) highlights valid targets in red and requires a **confirm step** (`"Shoot Player B? (-1 AP, Target: 2 → 1 ♥)"`).
- **Heal (`3 AP`) & Upgrade Range (`3 AP`):** Self-actions in the dock with a confirmation modal/popover showing the before/after stat (`Range 2 → 3`). Disabled with a clear tooltip/sublabel (`"Need 3 AP"`) when unaffordable.
- **Gift AP / Gift Heart:** Selecting an ally (or dead tank for Heart/Revive) within range opens a targeted action menu:
  - **Gift AP:** Stepper (`1` to `actor.ap`) + Confirm.
  - **Gift Heart / Revive:** Clearly labeled `"Revive Player C (Costs 1 ♥)"` when targeting a `DEAD` tank, or `"Send 1 ♥"` when targeting an `ALIVE` tank.

### 4.2 Server Sync Feedback
- Because the client does not optimistically commit contested actions, clicking **Confirm** displays a brief loading state on the button until the Firestore `onSnapshot` update arrives.
- If the server rejects an action due to a race condition (e.g., target died or tile was taken milliseconds earlier), display a clear non-blocking toast (`"Move failed: tile was just occupied"`).

---

## 5. The Dead-Player ("Jury") Experience

Eliminated players remain engaged rather than seeing a static "You Died" screen:
- **Ghost HUD:** Top HUD replaces AP/Action controls with a **"Jury Member"** banner and a reminder: *"You can still be revived if a living player gifts you a heart within range."*
- **Jury Voting Panel:** Lists all `ALIVE` players with a **"Haunt"** vote button (`0 AP`). Shows the player's currently selected target (editable until the tick fires) and a countdown to tick resolution.

---

## 6. Activity Feed (`actionLog`)

A chronological, scannable log of everything that happened while the player was away:
- **Color-Coded Event Rows:**
  - **Shot / Elimination:** Red crosshair icon (`"Alice shot Bob (2 → 1 ♥)"`, `"Alice eliminated Bob and looted 3 AP"`).
  - **Heal / Pickup / Revive:** Green heart icon (`"Bob collected a loose ♥"`, `"Cara revived Bob!"`).
  - **AP / Tick / Haunt:** Gold bolt or purple ghost (`"Tick #4: +1 AP distributed"`, `"Jury haunted Alice (0 AP gained)"`).
- **Board Ping:** Tapping any log entry pans/highlights the relevant tile(s) on the grid.

---

## 7. Visual Style & Accessibility Choices

- **High-Contrast Dark Tactical Theme:** Dark slate/charcoal grid background makes player colors, red hearts, gold AP badges, cyan move highlights, and purple haunt auras immediately legible.
- **Colorblind-Safe Encoding:** Never rely on color alone—pair status colors with distinct shapes/icons (hearts `♥`, bolts `⚡`, skulls `☠`, ghosts `👻`, range dashed vs. solid borders) and player initials on every tank token.
- **Sound & Haptics (Optional):** Subtle tactile feedback on confirmation taps and distinct audio cues (toggleable) for incoming shots or AP drops.
