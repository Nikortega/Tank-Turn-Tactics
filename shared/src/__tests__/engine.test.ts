import { describe, expect, it } from "vitest";
import {
  CLASSIC_TICK_INTERVAL_MS,
  DEFAULT_MATCH_CONFIG,
  MatchState,
  applyAction,
  computeNextTickAt,
  coordKey,
  createSandboxSnapshot,
  distance,
  getTargetsInRange,
  getValidMoveTargets,
  isWithinRange,
  resolveTick,
} from "../index.js";

function createTestMatch(): MatchState {
  return {
    matchId: "test-match",
    name: "Test Match",
    status: "ACTIVE",
    config: { ...DEFAULT_MATCH_CONFIG },
    tickCount: 0,
    nextTickAt: 1000,
    winnerId: null,
    heartPickups: [],
    juryVotes: {},
    actionLog: [],
    players: {
      p1: {
        id: "p1",
        displayName: "Alice",
        color: "#38bdf8",
        status: "ALIVE",
        position: { x: 5, y: 5 },
        hearts: 3,
        ap: 4,
        range: 2,
        isHaunted: false,
      },
      p2: {
        id: "p2",
        displayName: "Bob",
        color: "#f43f5e",
        status: "ALIVE",
        position: { x: 7, y: 5 },
        hearts: 1,
        ap: 2,
        range: 2,
        isHaunted: false,
      },
      p3: {
        id: "p3",
        displayName: "Cara",
        color: "#a855f7",
        status: "ALIVE",
        position: { x: 12, y: 12 },
        hearts: 3,
        ap: 1,
        range: 2,
        isHaunted: false,
      },
    },
  };
}

describe("Tank Turn Tactics Engine", () => {
  it("computes Chebyshev and Manhattan distances correctly", () => {
    expect(distance({ x: 2, y: 2 }, { x: 4, y: 3 }, true)).toBe(2);
    expect(distance({ x: 2, y: 2 }, { x: 4, y: 3 }, false)).toBe(3);
  });

  it("moves a tank and collects a loose heart pickup", () => {
    const state = createTestMatch();
    state.heartPickups.push(coordKey({ x: 6, y: 5 }));
    state.players.p1.hearts = 2;

    const validMoves = getValidMoveTargets(state, "p1");
    expect(validMoves).toContainEqual({ x: 6, y: 5 });

    const res = applyAction(state, { type: "MOVE", actorId: "p1", targetCoord: { x: 6, y: 5 } });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.state.players.p1.position).toEqual({ x: 6, y: 5 });
    expect(res.state.players.p1.ap).toBe(3);
    expect(res.state.players.p1.hearts).toBe(3);
    expect(res.state.heartPickups).toHaveLength(0);
  });

  it("prevents moving onto an occupied tile", () => {
    const state = createTestMatch();
    state.players.p2.position = { x: 6, y: 5 };
    const res = applyAction(state, { type: "MOVE", actorId: "p1", targetCoord: { x: 6, y: 5 } });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("TILE_OCCUPIED");
  });

  it("shoots, eliminates, transfers loot AP when enabled, and triggers win condition when 1 remains", () => {
    const state = createTestMatch();
    state.config.lootApOnKill = true;
    // p1 at (5,5) range 2 can shoot p2 at (7,5)
    const targets = getTargetsInRange(state, "p1");
    expect(targets.map((t) => t.id)).toEqual(["p2"]);

    const res1 = applyAction(state, { type: "SHOOT", actorId: "p1", targetId: "p2" });
    expect(res1.ok).toBe(true);
    if (!res1.ok) return;

    expect(res1.state.players.p2.status).toBe("DEAD");
    expect(res1.state.players.p2.ap).toBe(0);
    // p1 spent 1 AP (4 -> 3) and looted 2 AP from p2 -> 5 AP
    expect(res1.state.players.p1.ap).toBe(5);
    expect(res1.state.status).toBe("ACTIVE");

    // Eliminate p3 too
    res1.state.players.p3.position = { x: 6, y: 5 };
    res1.state.players.p3.hearts = 1;
    const res2 = applyAction(res1.state, { type: "SHOOT", actorId: "p1", targetId: "p3" });
    expect(res2.ok).toBe(true);
    if (!res2.ok) return;
    expect(res2.state.status).toBe("ENDED");
    expect(res2.state.winnerId).toBe("p1");
  });

  it("does not transfer victim AP on kill by default (lootApOnKill = false)", () => {
    const state = createTestMatch();
    expect(state.config.lootApOnKill).toBe(false);
    // p1 has 4 AP, p2 has 2 AP and 1 heart
    const res = applyAction(state, { type: "SHOOT", actorId: "p1", targetId: "p2" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.state.players.p2.status).toBe("DEAD");
    expect(res.state.players.p2.ap).toBe(0);
    // p1 spent 1 AP (4 -> 3) and did not loot p2's 2 AP
    expect(res.state.players.p1.ap).toBe(3);
  });

  it("heals and upgrades range for 3 AP", () => {
    const state = createTestMatch();
    state.config.allowHeal = true;
    state.players.p1.hearts = 2;
    state.players.p1.ap = 6;

    const r1 = applyAction(state, { type: "HEAL", actorId: "p1" });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.state.players.p1.hearts).toBe(3);
    expect(r1.state.players.p1.ap).toBe(3);

    const r2 = applyAction(r1.state, { type: "UPGRADE_RANGE", actorId: "p1" });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.state.players.p1.range).toBe(3);
    expect(r2.state.players.p1.ap).toBe(1);
  });

  it("gifts AP and revives a dead tank with a heart", () => {
    const state = createTestMatch();
    state.config.allowGiftHeart = true;
    state.players.p2.status = "DEAD";
    state.players.p2.hearts = 0;
    state.players.p2.ap = 0;

    const reviveRes = applyAction(state, {
      type: "GIFT_HEART",
      actorId: "p1",
      targetId: "p2",
    });
    expect(reviveRes.ok).toBe(true);
    if (!reviveRes.ok) return;

    expect(reviveRes.state.players.p1.hearts).toBe(2);
    expect(reviveRes.state.players.p2.status).toBe("ALIVE");
    expect(reviveRes.state.players.p2.hearts).toBe(1);
    expect(reviveRes.state.players.p2.ap).toBe(0);

    const giftApRes = applyAction(reviveRes.state, {
      type: "GIFT_AP",
      actorId: "p1",
      targetId: "p2",
      amount: 2,
    });
    expect(giftApRes.ok).toBe(true);
    if (!giftApRes.ok) return;
    expect(giftApRes.state.players.p1.ap).toBe(2);
    expect(giftApRes.state.players.p2.ap).toBe(2);
  });

  it("resolves Haunt Jury haunting and distributes +1 AP on tick", () => {
    const state = createTestMatch();
    state.config.juryType = "HAUNT";
    state.config.enableHeartSpawns = true;
    state.config.heartSpawnEveryTicks = 1;
    state.players.p2.status = "DEAD";
    state.players.p2.hearts = 0;

    const voteRes = applyAction(state, {
      type: "JURY_VOTE",
      actorId: "p2",
      targetId: "p1",
    });
    expect(voteRes.ok).toBe(true);
    if (!voteRes.ok) return;

    const { state: ticked } = resolveTick(voteRes.state, 2000, () => 0);
    expect(ticked.tickCount).toBe(1);
    // p1 was haunted so got 0 AP
    expect(ticked.players.p1.isHaunted).toBe(true);
    expect(ticked.players.p1.ap).toBe(4);
    // p3 was not haunted so got +1 AP
    expect(ticked.players.p3.isHaunted).toBe(false);
    expect(ticked.players.p3.ap).toBe(2);
    // Loose heart spawned
    expect(ticked.heartPickups).toHaveLength(1);
    // Jury votes cleared
    expect(Object.keys(ticked.juryVotes)).toHaveLength(0);
  });

  it("resolves Lobby Jury bonus AP with votesPerAp and minApThreshold", () => {
    const state = createTestMatch();
    state.config.juryType = "LOBBY";
    state.config.lobbyJuryVotesPerAp = 3;
    state.config.lobbyJuryMinApThreshold = 1;
    state.players.p1.ap = 0;
    state.players.p2.ap = 0;
    state.players.p3.ap = 0;

    // Add 10 dead jurors: 6 vote p1, 3 vote p2, 1 votes p3
    for (let i = 1; i <= 10; i++) {
      const jId = `juror_${i}`;
      state.players[jId] = {
        id: jId,
        displayName: `Juror ${i}`,
        color: "#888",
        status: "DEAD",
        position: { x: 0, y: 0 },
        hearts: 0,
        ap: 0,
        range: 2,
        isHaunted: false,
      };
      state.juryVotes[jId] = i <= 6 ? "p1" : i <= 9 ? "p2" : "p3";
    }

    const { state: ticked, events } = resolveTick(state, 2000, () => 0);
    // p1: +1 base + 2 bonus = 3 AP
    expect(ticked.players.p1.ap).toBe(3);
    expect(ticked.players.p1.isHaunted).toBe(false);
    // p2: +1 base + 1 bonus = 2 AP
    expect(ticked.players.p2.ap).toBe(2);
    expect(ticked.players.p2.isHaunted).toBe(false);
    // p3: +1 base + 0 bonus (1 vote < 3) = 1 AP
    expect(ticked.players.p3.ap).toBe(1);
    expect(ticked.players.p3.isHaunted).toBe(false);

    const bonusEvents = events.filter((e) => e.type === "JURY_BONUS");
    expect(bonusEvents).toHaveLength(2);
    expect(Object.keys(ticked.juryVotes)).toHaveLength(0);
  });

  it("enforces lobbyJuryMinApThreshold and maxAp cap in Lobby Jury", () => {
    const state = createTestMatch();
    state.config.juryType = "LOBBY";
    state.config.lobbyJuryVotesPerAp = 3;
    state.config.lobbyJuryMinApThreshold = 2;
    state.config.maxAp = 4;
    state.players.p1.ap = 2; // +1 base -> 3, +2 bonus capped at maxAp 4
    state.players.p2.ap = 0; // +1 base -> 1, 3 votes = 1 AP < threshold 2 -> +0 bonus

    for (let i = 1; i <= 9; i++) {
      const jId = `juror_${i}`;
      state.players[jId] = {
        id: jId,
        displayName: `Juror ${i}`,
        color: "#888",
        status: "DEAD",
        position: { x: 0, y: 0 },
        hearts: 0,
        ap: 0,
        range: 2,
        isHaunted: false,
      };
      state.juryVotes[jId] = i <= 6 ? "p1" : "p2";
    }

    const { state: ticked } = resolveTick(state, 2000, () => 0);
    expect(ticked.players.p1.ap).toBe(4);
    expect(ticked.players.p2.ap).toBe(1);
  });

  it("spawns loose hearts only every N ticks when heartSpawnEveryTicks is set", () => {
    const state = createTestMatch();
    state.config.enableHeartSpawns = true;
    state.config.heartSpawnEveryTicks = 2;

    const tick1 = resolveTick(state, 2000, () => 0);
    expect(tick1.state.tickCount).toBe(1);
    expect(tick1.state.heartPickups).toHaveLength(0);

    const tick2 = resolveTick(tick1.state, 3000, () => 0);
    expect(tick2.state.tickCount).toBe(2);
    expect(tick2.state.heartPickups).toHaveLength(1);
  });

  it("uses custom actionCosts when configured", () => {
    const state = createTestMatch();
    state.config.allowHeal = true;
    state.config.actionCosts = { move: 2, shoot: 2, heal: 1, upgradeRange: 4 };
    state.players.p1.ap = 9;
    state.players.p1.hearts = 2;

    const r1 = applyAction(state, {
      type: "MOVE",
      actorId: "p1",
      targetCoord: { x: 6, y: 5 },
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.state.players.p1.ap).toBe(7);

    const r2 = applyAction(r1.state, { type: "HEAL", actorId: "p1" });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.state.players.p1.ap).toBe(6);
    expect(r2.state.players.p1.hearts).toBe(3);

    const r3 = applyAction(
      { ...r2.state, config: { ...r2.state.config, lootApOnKill: true } },
      { type: "SHOOT", actorId: "p1", targetId: "p2" }
    );
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    // Spent 2 AP (6 -> 4), looted 2 AP from p2 -> 6 AP
    expect(r3.state.players.p1.ap).toBe(6);

    const r4 = applyAction(r3.state, { type: "UPGRADE_RANGE", actorId: "p1" });
    expect(r4.ok).toBe(true);
    if (!r4.ok) return;
    expect(r4.state.players.p1.ap).toBe(2);
    expect(r4.state.players.p1.range).toBe(3);
  });

  it("blocks heal, upgradeRange, giftAp, and giftHeart when disabled in config", () => {
    const state = createTestMatch();
    state.config.allowHeal = false;
    state.config.allowUpgradeRange = false;
    state.config.allowGiftAp = false;
    state.config.allowGiftHeart = false;

    const r1 = applyAction(state, { type: "HEAL", actorId: "p1" });
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.code).toBe("ACTION_DISABLED");

    const r2 = applyAction(state, { type: "UPGRADE_RANGE", actorId: "p1" });
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.code).toBe("ACTION_DISABLED");

    const r3 = applyAction(state, { type: "GIFT_AP", actorId: "p1", targetId: "p2", amount: 1 });
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(r3.code).toBe("ACTION_DISABLED");

    const r4 = applyAction(state, { type: "GIFT_HEART", actorId: "p1", targetId: "p2" });
    expect(r4.ok).toBe(false);
    if (!r4.ok) expect(r4.code).toBe("ACTION_DISABLED");
  });

  it("evaluates circular, square, and simple range shapes accurately", () => {
    const center = { x: 5, y: 5 };
    const corner = { x: 7, y: 7 }; // dx=2, dy=2 -> dist^2 = 8 > 4
    const knight = { x: 7, y: 6 }; // dx=2, dy=1 -> dist^2 = 5 > 4
    const edge = { x: 7, y: 5 };   // dx=2, dy=0 -> dist^2 = 4 <= 4
    const diag1 = { x: 6, y: 6 };  // dx=1, dy=1 -> dist^2 = 2 <= 4

    expect(isWithinRange(center, corner, 2, { allowDiagonals: true, rangeShape: "CIRCULAR" })).toBe(false);
    expect(isWithinRange(center, knight, 2, { allowDiagonals: true, rangeShape: "CIRCULAR" })).toBe(false);
    expect(isWithinRange(center, edge, 2, { allowDiagonals: true, rangeShape: "CIRCULAR" })).toBe(true);
    expect(isWithinRange(center, diag1, 2, { allowDiagonals: true, rangeShape: "CIRCULAR" })).toBe(true);

    expect(isWithinRange(center, corner, 2, { allowDiagonals: false, rangeShape: "SQUARE" })).toBe(true);
    expect(isWithinRange(center, corner, 2, { allowDiagonals: false, rangeShape: "SIMPLE" })).toBe(false);
    expect(isWithinRange(center, corner, 2, { allowDiagonals: true, rangeShape: "SIMPLE" })).toBe(true);
  });

  it("enforces maxRange and maxAp caps when configured", () => {
    const state = createTestMatch();
    state.config.maxRange = 3;
    state.config.maxAp = 4;
    state.players.p1.range = 3;
    state.players.p1.ap = 4;

    const upRes = applyAction(state, { type: "UPGRADE_RANGE", actorId: "p1" });
    expect(upRes.ok).toBe(false);
    if (!upRes.ok) expect(upRes.code).toBe("MAX_RANGE_REACHED");

    const { state: ticked } = resolveTick(state, 2000, () => 0);
    // p1 was already at maxAp=4, so stays at 4; p2 was at 2, so gains +1 -> 3
    expect(ticked.players.p1.ap).toBe(4);
    expect(ticked.players.p2.ap).toBe(3);
  });

  it("uses expected defaults for bodiesDisappear, heart spawns, and activity feed", () => {
    expect(DEFAULT_MATCH_CONFIG.bodiesDisappear).toBe(true);
    expect(DEFAULT_MATCH_CONFIG.heartSpawnEveryTicks).toBe(0);
    expect(DEFAULT_MATCH_CONFIG.enableHeartSpawns).toBe(false);
    expect(DEFAULT_MATCH_CONFIG.activityFeedVisibility).toBe("NONE");

    const state = createTestMatch();
    const { state: ticked } = resolveTick(state, 2000, () => 0);
    expect(ticked.heartPickups).toHaveLength(0);
  });

  it("allows moving onto a dead tank's tile when bodiesDisappear is true, and blocks when false", () => {
    const state = createTestMatch();
    state.players.p2.status = "DEAD";
    state.players.p2.hearts = 0;
    state.players.p2.position = { x: 6, y: 5 };

    // Default: bodiesDisappear is true, so tile is passable
    const moveThrough = applyAction(state, {
      type: "MOVE",
      actorId: "p1",
      targetCoord: { x: 6, y: 5 },
    });
    expect(moveThrough.ok).toBe(true);

    // When bodiesDisappear is false and deadTanksBlockTiles is true, tile is blocked
    state.config.bodiesDisappear = false;
    state.config.deadTanksBlockTiles = true;
    const blocked = applyAction(state, {
      type: "MOVE",
      actorId: "p1",
      targetCoord: { x: 6, y: 5 },
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.code).toBe("TILE_OCCUPIED");
  });

  it("schedules classic ticks at a configured UTC minute-of-day without drift", () => {
    const config = {
      ...DEFAULT_MATCH_CONFIG,
      tickIntervalMs: CLASSIC_TICK_INTERVAL_MS,
      tickMinuteOfDayUtc: 19 * 60, // 19:00 UTC
    };

    // Initial start before 19:00 UTC -> schedules 19:00 UTC same day
    const beforeTarget = Date.UTC(2026, 11, 4, 15, 30, 0);
    expect(computeNextTickAt(beforeTarget, 0, config)).toBe(
      Date.UTC(2026, 11, 4, 19, 0, 0)
    );

    // Initial start after 19:00 UTC -> schedules 19:00 UTC next day
    const afterTarget = Date.UTC(2026, 11, 4, 21, 0, 0);
    expect(computeNextTickAt(afterTarget, 0, config)).toBe(
      Date.UTC(2026, 11, 5, 19, 0, 0)
    );

    // Late tick resolution still snaps to 19:00 UTC next day instead of drifting
    const state = createTestMatch();
    state.config = config;
    state.nextTickAt = Date.UTC(2026, 11, 5, 19, 0, 0);
    const lateNow = Date.UTC(2026, 11, 5, 19, 12, 0);
    const { state: lateTicked } = resolveTick(state, lateNow, () => 0);
    expect(lateTicked.nextTickAt).toBe(Date.UTC(2026, 11, 6, 19, 0, 0));

    // Early forced tick pushes nextTickAt to the day after the scheduled tick
    const earlyNow = Date.UTC(2026, 11, 5, 10, 0, 0);
    const { state: earlyTicked } = resolveTick(state, earlyNow, () => 0);
    expect(earlyTicked.nextTickAt).toBe(Date.UTC(2026, 11, 6, 19, 0, 0));

    // Non-classic intervals ignore tickMinuteOfDayUtc
    const fastConfig = {
      ...config,
      tickIntervalMs: 3_600_000,
    };
    expect(computeNextTickAt(beforeTarget, 0, fastConfig)).toBe(
      beforeTarget + 3_600_000
    );
  });

  it("creates a mid-game sandbox snapshot preserving rules and hiding secret enemy data", () => {
    const state = createTestMatch();
    state.config.showEnemyAp = false;
    state.config.showEnemyRange = false;
    state.config.startingRange = 2;
    state.config.juryVoteVisibility = "NONE";
    state.config.allowDiagonals = true;
    state.players.p1.ap = 5;
    state.players.p1.range = 4;
    state.players.p2.ap = 7;
    state.players.p2.range = 5;
    state.juryVotes = { p3: "p2" };
    state.actionLog = [
      {
        id: "log-1",
        type: "SHOOT",
        actorId: "p2",
        targetId: "p1",
        summary: "secret",
        createdAt: 100,
      },
    ];

    const snap = createSandboxSnapshot(state, "p1");

    // Viewer keeps own data and all rules (with global log enabled in sandbox)
    expect(snap.config.allowDiagonals).toBe(true);
    expect(snap.config.activityFeedVisibility).toBe("GLOBAL");
    expect(snap.players.p1.ap).toBe(5);
    expect(snap.players.p1.range).toBe(4);

    // Hidden enemy data is stripped
    expect(snap.players.p2.ap).toBe(0);
    expect(snap.players.p2.range).toBe(2);
    expect(snap.juryVotes).toEqual({});
    expect(snap.actionLog).toEqual([]);

    // Original state is not mutated
    expect(state.players.p2.ap).toBe(7);
    expect(state.players.p2.range).toBe(5);

    // Visible enemy data is preserved when enabled
    state.config.showEnemyAp = true;
    state.config.showEnemyRange = true;
    state.config.juryVoteVisibility = "WHO_VOTED_WHO";
    const openSnap = createSandboxSnapshot(state, "p1");
    expect(openSnap.players.p2.ap).toBe(7);
    expect(openSnap.players.p2.range).toBe(5);
    expect(openSnap.juryVotes).toEqual({ p3: "p2" });
  });
});
