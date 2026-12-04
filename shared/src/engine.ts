import {
  ActionCosts,
  ActionLogEntry,
  CLASSIC_TICK_INTERVAL_MS,
  Coord,
  DEFAULT_ACTION_COSTS,
  EngineResult,
  MatchConfig,
  MatchState,
  Player,
  PlayerAction,
  ValidationErrorCode,
  formatPlayerName,
} from "./types.js";

/** Returns effective action costs with fallback to defaults for older configs. */
export function getActionCosts(config: MatchConfig): ActionCosts {
  return {
    move: config.actionCosts?.move ?? DEFAULT_ACTION_COSTS.move,
    shoot: config.actionCosts?.shoot ?? DEFAULT_ACTION_COSTS.shoot,
    heal: config.actionCosts?.heal ?? DEFAULT_ACTION_COSTS.heal,
    upgradeRange:
      config.actionCosts?.upgradeRange ?? DEFAULT_ACTION_COSTS.upgradeRange,
  };
}

/** Serializes a grid coordinate as "x,y". */
export function coordKey(c: Coord): string {
  return `${c.x},${c.y}`;
}

/** Parses a serialized "x,y" key back into a Coord. */
export function parseCoordKey(key: string): Coord {
  const [xStr, yStr] = key.split(",");
  return { x: Number(xStr), y: Number(yStr) };
}

/** Computes grid distance using Chebyshev (8-way) or Manhattan (4-way) metric. */
export function distance(a: Coord, b: Coord, allowDiagonals: boolean): number {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return allowDiagonals ? Math.max(dx, dy) : dx + dy;
}

/** Checks whether coord b is within range of coord a according to rangeShape. */
export function isWithinRange(
  a: Coord,
  b: Coord,
  range: number,
  config: Pick<MatchConfig, "allowDiagonals"> & { rangeShape?: MatchConfig["rangeShape"] }
): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  const shape = config.rangeShape ?? "CIRCULAR";
  if (shape === "CIRCULAR") {
    return dx * dx + dy * dy <= range * range;
  }
  if (shape === "SQUARE") {
    return Math.max(dx, dy) <= range;
  }
  return (config.allowDiagonals ? Math.max(dx, dy) : dx + dy) <= range;
}

/** Checks whether a coordinate is within [0, gridWidth) x [0, gridHeight). */
export function isWithinBounds(coord: Coord, config: MatchConfig): boolean {
  return (
    Number.isInteger(coord.x) &&
    Number.isInteger(coord.y) &&
    coord.x >= 0 &&
    coord.x < config.gridWidth &&
    coord.y >= 0 &&
    coord.y < config.gridHeight
  );
}

/** Returns true if any tank occupies the given tile according to match rules. */
export function isTileOccupied(state: MatchState, coord: Coord): boolean {
  for (const player of Object.values(state.players)) {
    if (player.position.x !== coord.x || player.position.y !== coord.y) {
      continue;
    }
    if (
      player.status === "ALIVE" ||
      (!state.config.bodiesDisappear && state.config.deadTanksBlockTiles)
    ) {
      return true;
    }
  }
  return false;
}

/** Lists all valid adjacent unoccupied coordinates a player can move to. */
export function getValidMoveTargets(state: MatchState, actorId: string): Coord[] {
  const actor = state.players[actorId];
  const costs = getActionCosts(state.config);
  if (
    !actor ||
    state.status !== "ACTIVE" ||
    actor.status !== "ALIVE" ||
    actor.ap < costs.move
  ) {
    return [];
  }

  const targets: Coord[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      if (dx === 0 && dy === 0) continue;
      if (!state.config.allowDiagonals && Math.abs(dx) + Math.abs(dy) !== 1) {
        continue;
      }
      const candidate = { x: actor.position.x + dx, y: actor.position.y + dy };
      if (isWithinBounds(candidate, state.config) && !isTileOccupied(state, candidate)) {
        targets.push(candidate);
      }
    }
  }
  return targets;
}

/** Lists all other players within the actor's current range. */
export function getTargetsInRange(
  state: MatchState,
  actorId: string,
  includeDead = false
): Player[] {
  const actor = state.players[actorId];
  if (!actor || state.status !== "ACTIVE" || actor.status !== "ALIVE") {
    return [];
  }
  return Object.values(state.players).filter((p) => {
    if (p.id === actorId) return false;
    if (!includeDead && p.status === "DEAD") return false;
    return isWithinRange(actor.position, p.position, actor.range, state.config);
  });
}

function fail(code: ValidationErrorCode, message: string): EngineResult {
  return { ok: false, code, message };
}

function makeEvent(
  type: ActionLogEntry["type"],
  actorId: string | null,
  targetId: string | null,
  summary: string,
  now: number,
  coords?: Coord[]
): ActionLogEntry {
  const rand = Math.random().toString(36).slice(2, 7);
  return {
    id: `${now}-${type}-${rand}`,
    type,
    actorId,
    targetId,
    summary,
    ...(coords !== undefined ? { coords } : {}),
    createdAt: now,
  };
}

function cloneState(state: MatchState): MatchState {
  const players: Record<string, Player> = {};
  for (const [id, p] of Object.entries(state.players)) {
    players[id] = { ...p, position: { ...p.position } };
  }
  return {
    ...state,
    config: {
      ...state.config,
      actionCosts: getActionCosts(state.config),
    },
    players,
    heartPickups: [...state.heartPickups],
    juryVotes: { ...state.juryVotes },
    actionLog: [...state.actionLog],
  };
}

/**
 * Clones a live match state into a local sandbox snapshot from a player's
 * perspective, preserving all match rules while stripping data hidden from
 * that player (enemy AP/range when disabled, raw jury votes, and action log).
 */
export function createSandboxSnapshot(
  state: MatchState,
  viewerPlayerId: string
): MatchState {
  const cloned = cloneState(state);
  cloned.config.activityFeedVisibility = "GLOBAL";
  const showEnemyAp = cloned.config.showEnemyAp === true;
  const showEnemyRange = cloned.config.showEnemyRange === true;

  for (const player of Object.values(cloned.players)) {
    if (player.id === viewerPlayerId) continue;
    if (!showEnemyAp) {
      player.ap = 0;
    }
    if (!showEnemyRange) {
      player.range = cloned.config.startingRange;
    }
  }

  if (cloned.config.juryVoteVisibility !== "WHO_VOTED_WHO") {
    cloned.juryVotes = {};
  }
  cloned.actionLog = [];

  return cloned;
}

function checkAndApplyWinCondition(
  next: MatchState,
  events: ActionLogEntry[],
  now: number
): void {
  const living = Object.values(next.players).filter((p) => p.status === "ALIVE");
  if (living.length <= 1 && next.status === "ACTIVE") {
    next.status = "ENDED";
    next.winnerId = living.length === 1 ? living[0].id : null;
    const summary = next.winnerId
      ? `${formatPlayerName(next.players[next.winnerId])} is the last tank standing and wins!`
      : "Match ended in a draw — no tanks remain.";
    events.push(makeEvent("MATCH_ENDED", next.winnerId, null, summary, now));
  }
}

function applyLivingAction(
  next: MatchState,
  actor: Player,
  action: Exclude<PlayerAction, { type: "JURY_VOTE" }>,
  now: number
): EngineResult {
  const events: ActionLogEntry[] = [];
  const costs = getActionCosts(next.config);

  switch (action.type) {
    case "MOVE": {
      if (actor.ap < costs.move) {
        return fail("INSUFFICIENT_AP", `Need at least ${costs.move} AP to move.`);
      }
      if (!isWithinBounds(action.targetCoord, next.config)) {
        return fail("OUT_OF_BOUNDS", "Target tile is outside the grid.");
      }
      const dist = distance(actor.position, action.targetCoord, next.config.allowDiagonals);
      if (dist !== 1) {
        return fail("INVALID_MOVE_DISTANCE", "Can only move 1 tile at a time.");
      }
      if (isTileOccupied(next, action.targetCoord)) {
        return fail("TILE_OCCUPIED", "Target tile is occupied.");
      }

      const from = { ...actor.position };
      actor.ap -= costs.move;
      actor.position = { ...action.targetCoord };
      events.push(
        makeEvent(
          "MOVE",
          actor.id,
          null,
          `${formatPlayerName(actor)} moved to (${action.targetCoord.x}, ${action.targetCoord.y}).`,
          now,
          [from, action.targetCoord]
        )
      );

      const key = coordKey(action.targetCoord);
      const pickupIdx = next.heartPickups.indexOf(key);
      if (pickupIdx !== -1) {
        next.heartPickups.splice(pickupIdx, 1);
        const cap = next.config.maxHearts;
        if (cap === null || actor.hearts < cap) {
          actor.hearts += 1;
        }
        events.push(
          makeEvent(
            "HEART_PICKUP",
            actor.id,
            null,
            `${formatPlayerName(actor)} picked up a loose heart!`,
            now,
            [action.targetCoord]
          )
        );
      }
      break;
    }

    case "SHOOT": {
      if (actor.ap < costs.shoot) {
        return fail("INSUFFICIENT_AP", `Need at least ${costs.shoot} AP to shoot.`);
      }
      if (action.targetId === actor.id) {
        return fail("SELF_TARGET", "Cannot shoot yourself.");
      }
      const target = next.players[action.targetId];
      if (!target) return fail("TARGET_NOT_FOUND", "Target player not found.");
      if (target.status !== "ALIVE") {
        return fail("TARGET_DEAD", "Target player is already dead.");
      }
      if (!isWithinRange(actor.position, target.position, actor.range, next.config)) {
        return fail("OUT_OF_RANGE", "Target is outside your firing range.");
      }

      actor.ap -= costs.shoot;
      target.hearts -= 1;

      if (target.hearts <= 0) {
        target.hearts = 0;
        target.status = "DEAD";
        const lootedAp = next.config.lootApOnKill ? target.ap : 0;
        if (lootedAp > 0) {
          actor.ap += lootedAp;
          if (next.config.maxAp != null && actor.ap > next.config.maxAp) {
            actor.ap = next.config.maxAp;
          }
        }
        target.ap = 0;

        for (const [voterId, votedTargetId] of Object.entries(next.juryVotes)) {
          if (votedTargetId === target.id) {
            delete next.juryVotes[voterId];
          }
        }

        events.push(
          makeEvent(
            "ELIMINATION",
            actor.id,
            target.id,
            `${formatPlayerName(actor)} eliminated ${formatPlayerName(target)}${
              lootedAp > 0 ? ` and looted ${lootedAp} AP` : ""
            }!`,
            now,
            [actor.position, target.position]
          )
        );
        checkAndApplyWinCondition(next, events, now);
      } else {
        events.push(
          makeEvent(
            "SHOOT",
            actor.id,
            target.id,
            `${formatPlayerName(actor)} shot ${formatPlayerName(target)} (${target.hearts} ♥ left).`,
            now,
            [actor.position, target.position]
          )
        );
      }
      break;
    }

    case "HEAL": {
      if (next.config.allowHeal === false) {
        return fail("ACTION_DISABLED", "Healing is disabled in this match.");
      }
      if (actor.ap < costs.heal) {
        return fail("INSUFFICIENT_AP", `Need ${costs.heal} AP to add a heart.`);
      }
      if (next.config.maxHearts !== null && actor.hearts >= next.config.maxHearts) {
        return fail("MAX_HEARTS_REACHED", "Already at maximum hearts.");
      }
      actor.ap -= costs.heal;
      actor.hearts += 1;
      events.push(
        makeEvent(
          "HEAL",
          actor.id,
          null,
          `${formatPlayerName(actor)} repaired 1 ♥ (${actor.hearts} ♥ total).`,
          now,
          [actor.position]
        )
      );
      break;
    }

    case "UPGRADE_RANGE": {
      if (next.config.allowUpgradeRange === false) {
        return fail("ACTION_DISABLED", "Range upgrades are disabled in this match.");
      }
      if (next.config.maxRange != null && actor.range >= next.config.maxRange) {
        return fail("MAX_RANGE_REACHED", "Already at maximum range.");
      }
      if (actor.ap < costs.upgradeRange) {
        return fail(
          "INSUFFICIENT_AP",
          `Need ${costs.upgradeRange} AP to upgrade range.`
        );
      }
      actor.ap -= costs.upgradeRange;
      actor.range += 1;
      events.push(
        makeEvent(
          "UPGRADE_RANGE",
          actor.id,
          null,
          `${formatPlayerName(actor)} upgraded range to ${actor.range}.`,
          now,
          [actor.position]
        )
      );
      break;
    }

    case "GIFT_AP": {
      if (next.config.allowGiftAp === false) {
        return fail("ACTION_DISABLED", "Gifting AP is disabled in this match.");
      }
      if (!Number.isInteger(action.amount) || action.amount < 1) {
        return fail("INVALID_AMOUNT", "Gift amount must be at least 1 AP.");
      }
      if (actor.ap < action.amount) {
        return fail("INSUFFICIENT_AP", "Not enough AP to gift.");
      }
      if (action.targetId === actor.id) {
        return fail("SELF_TARGET", "Cannot gift AP to yourself.");
      }
      const target = next.players[action.targetId];
      if (!target) return fail("TARGET_NOT_FOUND", "Target player not found.");
      if (target.status !== "ALIVE") {
        return fail("TARGET_DEAD", "Cannot gift AP to a dead player.");
      }
      if (!isWithinRange(actor.position, target.position, actor.range, next.config)) {
        return fail("OUT_OF_RANGE", "Target is outside your range.");
      }

      actor.ap -= action.amount;
      target.ap += action.amount;
      if (next.config.maxAp != null && target.ap > next.config.maxAp) {
        target.ap = next.config.maxAp;
      }
      events.push(
        makeEvent(
          "GIFT_AP",
          actor.id,
          target.id,
          `${formatPlayerName(actor)} gifted ${action.amount} AP to ${formatPlayerName(target)}.`,
          now,
          [actor.position, target.position]
        )
      );
      break;
    }

    case "GIFT_HEART": {
      if (next.config.allowGiftHeart === false) {
        return fail("ACTION_DISABLED", "Gifting hearts is disabled in this match.");
      }
      if (action.targetId === actor.id) {
        return fail("SELF_TARGET", "Cannot gift a heart to yourself.");
      }
      const minHearts = next.config.allowSelfSacrificeGift ? 1 : 2;
      if (actor.hearts < minHearts) {
        return fail(
          "INSUFFICIENT_HEARTS",
          `Need at least ${minHearts} ♥ to gift a heart.`
        );
      }
      const target = next.players[action.targetId];
      if (!target) return fail("TARGET_NOT_FOUND", "Target player not found.");
      if (!isWithinRange(actor.position, target.position, actor.range, next.config)) {
        return fail("OUT_OF_RANGE", "Target is outside your range.");
      }
      if (
        target.status === "ALIVE" &&
        next.config.maxHearts !== null &&
        target.hearts >= next.config.maxHearts
      ) {
        return fail("MAX_HEARTS_REACHED", "Target is already at maximum hearts.");
      }

      actor.hearts -= 1;
      if (target.status === "DEAD") {
        target.status = "ALIVE";
        target.hearts = 1;
        target.ap = 0;
        target.isHaunted = false;
        delete next.juryVotes[target.id];
        events.push(
          makeEvent(
            "REVIVE",
            actor.id,
            target.id,
            `${formatPlayerName(actor)} revived ${formatPlayerName(target)}!`,
            now,
            [actor.position, target.position]
          )
        );
      } else {
        target.hearts += 1;
        events.push(
          makeEvent(
            "GIFT_HEART",
            actor.id,
            target.id,
            `${formatPlayerName(actor)} gifted 1 ♥ to ${formatPlayerName(target)}.`,
            now,
            [actor.position, target.position]
          )
        );
      }

      if (actor.hearts <= 0) {
        actor.hearts = 0;
        actor.status = "DEAD";
        events.push(
          makeEvent(
            "ELIMINATION",
            actor.id,
            actor.id,
            `${formatPlayerName(actor)} sacrificed their last heart!`,
            now,
            [actor.position]
          )
        );
        checkAndApplyWinCondition(next, events, now);
      }
      break;
    }
  }

  next.actionLog = [...events, ...next.actionLog].slice(0, 100);
  return { ok: true, state: next, events };
}

/**
 * Pure state transition for any player action (living actions + jury voting).
 */
export function applyAction(
  state: MatchState,
  action: PlayerAction,
  now = Date.now()
): EngineResult {
  if (state.status !== "ACTIVE") {
    return fail("MATCH_NOT_ACTIVE", "Match is not active.");
  }

  const next = cloneState(state);
  const actor = next.players[action.actorId];
  if (!actor) {
    return fail("PLAYER_NOT_FOUND", "Acting player not found.");
  }

  if (action.type === "JURY_VOTE") {
    if (actor.status !== "DEAD") {
      return fail("PLAYER_ALIVE", "Only dead players in the Jury can vote.");
    }
    const target = next.players[action.targetId];
    if (!target) return fail("TARGET_NOT_FOUND", "Target player not found.");
    if (target.status !== "ALIVE") {
      return fail("TARGET_DEAD", "Can only vote for a living player.");
    }
    next.juryVotes[actor.id] = target.id;
    return { ok: true, state: next, events: [] };
  }

  if (actor.status !== "ALIVE") {
    return fail("PLAYER_DEAD", "Dead players cannot perform tank actions.");
  }

  return applyLivingAction(next, actor, action, now);
}

/**
 * Computes the timestamp for the next tick.
 * For classic (24h) games with a configured `tickMinuteOfDayUtc`, aligns to the next
 * occurrence of that UTC time strictly after `Math.max(now, currentNextTickAt)`.
 */
export function computeNextTickAt(
  now: number,
  currentNextTickAt: number,
  config: MatchConfig
): number {
  const base = Math.max(now, currentNextTickAt);
  const minuteOfDay = config.tickMinuteOfDayUtc;
  if (
    config.tickIntervalMs === CLASSIC_TICK_INTERVAL_MS &&
    minuteOfDay != null &&
    Number.isFinite(minuteOfDay)
  ) {
    const normalized = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
    const targetHour = Math.floor(normalized / 60);
    const targetMinute = normalized % 60;
    const candidate = new Date(base);
    candidate.setUTCHours(targetHour, targetMinute, 0, 0);
    if (candidate.getTime() <= base) {
      candidate.setUTCDate(candidate.getUTCDate() + 1);
    }
    return candidate.getTime();
  }
  return base + config.tickIntervalMs;
}

/**
 * Resolves a periodic tick: Jury haunting, +1 AP distribution, and optional heart spawn.
 */
export function resolveTick(
  state: MatchState,
  now = Date.now(),
  randomFn: () => number = Math.random
): { state: MatchState; events: ActionLogEntry[] } {
  if (state.status !== "ACTIVE") {
    return { state, events: [] };
  }

  const next = cloneState(state);
  const events: ActionLogEntry[] = [];

  // 1. Tally Jury votes from DEAD players targeting ALIVE players
  const voteCounts: Record<string, number> = {};
  for (const [voterId, targetId] of Object.entries(next.juryVotes)) {
    const voter = next.players[voterId];
    const target = next.players[targetId];
    if (voter?.status === "DEAD" && target?.status === "ALIVE") {
      voteCounts[targetId] = (voteCounts[targetId] ?? 0) + 1;
    }
  }

  const juryType = next.config.juryType ?? "HAUNT";

  if (juryType === "LOBBY") {
    const votesPerAp = Math.max(1, Math.floor(next.config.lobbyJuryVotesPerAp ?? 3));
    const minThreshold = Math.max(1, Math.floor(next.config.lobbyJuryMinApThreshold ?? 1));

    // 2. Distribute +1 AP and any Lobby Jury bonus AP to living players
    for (const player of Object.values(next.players)) {
      player.isHaunted = false;
      if (player.status !== "ALIVE") {
        continue;
      }
      if (next.config.maxAp == null || player.ap < next.config.maxAp) {
        player.ap += 1;
      }
      const votes = voteCounts[player.id] ?? 0;
      const rawBonus = Math.floor(votes / votesPerAp);
      if (rawBonus >= minThreshold) {
        const maxCanAdd =
          next.config.maxAp == null
            ? rawBonus
            : Math.max(0, next.config.maxAp - player.ap);
        const actualBonus = Math.min(rawBonus, maxCanAdd);
        if (actualBonus > 0) {
          player.ap += actualBonus;
          events.push(
            makeEvent(
              "JURY_BONUS",
              null,
              player.id,
              `${formatPlayerName(player)} was awarded +${actualBonus} AP by the Lobby Jury (${votes} vote${votes === 1 ? "" : "s"})!`,
              now,
              [player.position]
            )
          );
        }
      }
    }
  } else {
    let maxVotes = 0;
    for (const count of Object.values(voteCounts)) {
      if (count > maxVotes) maxVotes = count;
    }

    const topTargets =
      maxVotes > 0
        ? Object.entries(voteCounts)
            .filter(([, count]) => count === maxVotes)
            .map(([id]) => id)
        : [];

    const hauntedIds = new Set<string>();
    if (topTargets.length === 1) {
      hauntedIds.add(topTargets[0]);
    } else if (topTargets.length > 1 && next.config.juryTieRule === "ALL_TIED_HAUNTED") {
      for (const id of topTargets) hauntedIds.add(id);
    }

    // 2. Distribute +1 AP to living players unless haunted
    for (const player of Object.values(next.players)) {
      if (player.status !== "ALIVE") {
        player.isHaunted = false;
        continue;
      }
      if (hauntedIds.has(player.id)) {
        player.isHaunted = true;
        events.push(
          makeEvent(
            "HAUNTED",
            null,
            player.id,
            `${formatPlayerName(player)} was haunted by the Jury and received 0 AP!`,
            now,
            [player.position]
          )
        );
      } else {
        player.isHaunted = false;
        if (next.config.maxAp == null || player.ap < next.config.maxAp) {
          player.ap += 1;
        }
      }
    }
  }

  // 3. Optional loose heart spawn on an empty tile
  const spawnInterval =
    next.config.heartSpawnEveryTicks ?? (next.config.enableHeartSpawns ? 1 : 0);
  const nextTickNumber = next.tickCount + 1;
  if (
    next.config.enableHeartSpawns &&
    spawnInterval > 0 &&
    nextTickNumber % spawnInterval === 0
  ) {
    const emptyCoords: Coord[] = [];
    for (let x = 0; x < next.config.gridWidth; x++) {
      for (let y = 0; y < next.config.gridHeight; y++) {
        const c = { x, y };
        if (!isTileOccupied(next, c) && !next.heartPickups.includes(coordKey(c))) {
          emptyCoords.push(c);
        }
      }
    }
    if (emptyCoords.length > 0) {
      const chosen = emptyCoords[Math.floor(randomFn() * emptyCoords.length)];
      next.heartPickups.push(coordKey(chosen));
    }
  }

  // 4. Advance cycle
  next.juryVotes = {};
  next.tickCount += 1;
  next.nextTickAt = computeNextTickAt(now, next.nextTickAt, next.config);

  events.push(
    makeEvent("TICK", null, null, `Tick #${next.tickCount}: +1 AP distributed.`, now)
  );
  next.actionLog = [...events, ...next.actionLog].slice(0, 100);

  return { state: next, events };
}
