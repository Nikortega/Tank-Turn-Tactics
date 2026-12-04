import {
  collection,
  doc,
  getDocs,
  runTransaction,
  setDoc,
} from "firebase/firestore";
import {
  DEFAULT_MATCH_CONFIG,
  MatchConfig,
  MatchState,
  Player,
  PlayerAction,
  applyAction,
  resolveTick,
} from "@ttt/shared";
import { db } from "../firebase";

function buildStateFromDocs(
  matchId: string,
  matchData: Record<string, unknown>,
  playerDocs: Array<{ id: string; data: Player }>,
  juryVotes: Record<string, string> = {}
): MatchState {
  const players: Record<string, Player> = {};
  for (const p of playerDocs) {
    players[p.id] = p.data;
  }
  return {
    matchId,
    name: (matchData.name as string) ?? "Match",
    status: (matchData.status as MatchState["status"]) ?? "LOBBY",
    config: (matchData.config as MatchConfig) ?? DEFAULT_MATCH_CONFIG,
    tickCount: (matchData.tickCount as number) ?? 0,
    nextTickAt: (matchData.nextTickAt as number) ?? 0,
    winnerId: (matchData.winnerId as string | null) ?? null,
    heartPickups: (matchData.heartPickups as string[]) ?? [],
    juryVotes,
    actionLog: [],
    players,
  };
}

/**
 * Executes a player action inside an atomic Firestore transaction using the shared engine.
 */
export async function submitAction(
  matchId: string,
  action: PlayerAction
): Promise<void> {
  const matchRef = doc(db, "matches", matchId);
  const playersSnap = await getDocs(collection(db, "matches", matchId, "players"));
  const playerRefs = playersSnap.docs.map((d) => d.ref);

  await runTransaction(db, async (tx) => {
    const matchSnap = await tx.get(matchRef);
    if (!matchSnap.exists()) throw new Error("Match not found.");

    const pSnaps = await Promise.all(playerRefs.map((ref) => tx.get(ref)));
    const playerDocs = pSnaps
      .filter((s) => s.exists())
      .map((s) => ({ id: s.id, data: s.data() as Player }));

    const currentState = buildStateFromDocs(matchId, matchSnap.data(), playerDocs);
    const now = Date.now();
    const result = applyAction(currentState, action, now);
    if (!result.ok) {
      throw new Error(result.message);
    }

    const next = result.state;
    // Update changed player documents
    for (const [id, nextPlayer] of Object.entries(next.players)) {
      const prevPlayer = currentState.players[id];
      if (JSON.stringify(prevPlayer) !== JSON.stringify(nextPlayer)) {
        tx.set(doc(db, "matches", matchId, "players", id), nextPlayer);
      }
    }

    // Update match document
    tx.update(matchRef, {
      status: next.status,
      winnerId: next.winnerId,
      heartPickups: next.heartPickups,
    });

    // Append action log entries
    for (const entry of result.events) {
      tx.set(doc(db, "matches", matchId, "actionLog", entry.id), entry);
    }
  });
}

/**
 * Runs a periodic tick inside a tickCount-guarded transaction if due (or forced).
 * Returns true if a tick was committed.
 */
export async function tryRunDueTick(
  matchId: string,
  expectedTickCount: number,
  force = false
): Promise<boolean> {
  const matchRef = doc(db, "matches", matchId);
  const playersSnap = await getDocs(collection(db, "matches", matchId, "players"));
  const votesSnap = await getDocs(collection(db, "matches", matchId, "juryVotes"));
  const playerRefs = playersSnap.docs.map((d) => d.ref);
  const voteRefs = votesSnap.docs.map((d) => d.ref);

  let committed = false;

  await runTransaction(db, async (tx) => {
    const matchSnap = await tx.get(matchRef);
    if (!matchSnap.exists()) return;
    const matchData = matchSnap.data();
    const now = Date.now();

    if (matchData.status !== "ACTIVE") return;
    if (matchData.tickCount !== expectedTickCount) return;
    if (!force && now < (matchData.nextTickAt as number)) return;

    const pSnaps = await Promise.all(playerRefs.map((ref) => tx.get(ref)));
    const vSnaps = await Promise.all(voteRefs.map((ref) => tx.get(ref)));

    const playerDocs = pSnaps
      .filter((s) => s.exists())
      .map((s) => ({ id: s.id, data: s.data() as Player }));

    const juryVotes: Record<string, string> = {};
    for (const v of vSnaps) {
      if (v.exists()) {
        const targetId = v.data().targetId as string | undefined;
        if (targetId) juryVotes[v.id] = targetId;
      }
    }

    const currentState = buildStateFromDocs(
      matchId,
      matchData,
      playerDocs,
      juryVotes
    );
    const { state: next, events } = resolveTick(currentState, now);

    for (const [id, nextPlayer] of Object.entries(next.players)) {
      const prevPlayer = currentState.players[id];
      if (JSON.stringify(prevPlayer) !== JSON.stringify(nextPlayer)) {
        tx.set(doc(db, "matches", matchId, "players", id), nextPlayer);
      }
    }

    tx.update(matchRef, {
      tickCount: next.tickCount,
      nextTickAt: next.nextTickAt,
      heartPickups: next.heartPickups,
    });

    for (const vRef of voteRefs) {
      tx.delete(vRef);
    }

    for (const entry of events) {
      tx.set(doc(db, "matches", matchId, "actionLog", entry.id), entry);
    }

    committed = true;
  });

  return committed;
}

/** Casts or updates a dead player's Jury vote to haunt a living player. */
export async function castJuryVote(
  matchId: string,
  voterId: string,
  targetId: string
): Promise<void> {
  await setDoc(doc(db, "matches", matchId, "juryVotes", voterId), {
    targetId,
    updatedAt: Date.now(),
  });
}
