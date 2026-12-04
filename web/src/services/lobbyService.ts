import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { User } from "firebase/auth";
import {
  CLASSIC_TICK_INTERVAL_MS,
  DEFAULT_MATCH_CONFIG,
  MatchConfig,
  MatchState,
  PLAYER_FLAGS,
  Player,
  computeNextTickAt,
  coordKey,
} from "@ttt/shared";
import { db } from "../firebase";

const TANK_COLORS = [
  "#38bdf8",
  "#f43f5e",
  "#a855f7",
  "#f59e0b",
  "#22c55e",
  "#ec4899",
  "#14b8a6",
  "#eab308",
  "#6366f1",
  "#fb7185",
  "#2dd4bf",
  "#f97316",
];

export interface MatchSummary {
  matchId: string;
  name: string;
  hostId: string;
  status: MatchState["status"];
  tickCount: number;
  nextTickAt: number;
  winnerId: string | null;
  config: MatchConfig;
}

export const MATCH_PRESETS: Record<string, { label: string; config: MatchConfig }> = {
  CLASSIC: {
    label: "Classic (24h Tick)",
    config: { ...DEFAULT_MATCH_CONFIG, tickIntervalMs: CLASSIC_TICK_INTERVAL_MS },
  },
  FAST: {
    label: "Fast (1h Tick)",
    config: { ...DEFAULT_MATCH_CONFIG, tickIntervalMs: 3_600_000 },
  },
  BLITZ: {
    label: "Blitz (2m Tick)",
    config: { ...DEFAULT_MATCH_CONFIG, tickIntervalMs: 120_000, startingAp: 2 },
  },
};

/** Converts a local hour (0..23) to UTC minute-of-day (0..1439). */
export function localHourToUtcMinuteOfDay(localHour: number): number {
  const d = new Date();
  d.setHours(localHour, 0, 0, 0);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** Converts a UTC minute-of-day (0..1439) to the viewer's local hour, minute, and HH:MM label. */
export function utcMinuteOfDayToLocalTime(minuteOfDayUtc: number): {
  hour: number;
  minute: number;
  label: string;
} {
  const normalized = ((Math.floor(minuteOfDayUtc) % 1440) + 1440) % 1440;
  const d = new Date();
  d.setUTCHours(Math.floor(normalized / 60), normalized % 60, 0, 0);
  const hour = d.getHours();
  const minute = d.getMinutes();
  const label = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return { hour, minute, label };
}

function getPlayerName(user: User): string {
  return user.displayName?.trim() || `Tank-${user.uid.slice(0, 4).toUpperCase()}`;
}

/** Subscribes to the list of all matches ordered by creation time. */
export function subscribeMatches(cb: (matches: MatchSummary[]) => void): () => void {
  const q = query(collection(db, "matches"), orderBy("createdAt", "desc"));
  return onSnapshot(q, (snap) => {
    const items: MatchSummary[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        matchId: d.id,
        name: data.name ?? "Untitled Match",
        hostId: data.hostId ?? "",
        status: data.status ?? "LOBBY",
        tickCount: data.tickCount ?? 0,
        nextTickAt: data.nextTickAt ?? 0,
        winnerId: data.winnerId ?? null,
        config: data.config ?? DEFAULT_MATCH_CONFIG,
      };
    });
    cb(items);
  });
}

function clampToCap(value: number, cap: number | null): number {
  return cap != null ? Math.min(value, cap) : value;
}

/** Creates a new match in LOBBY status and adds the host as the first player. */
export async function createMatch(
  name: string,
  config: MatchConfig,
  user: User
): Promise<string> {
  const matchRef = doc(collection(db, "matches"));
  const matchId = matchRef.id;

  await setDoc(matchRef, {
    name: name.trim() || "Tank Skirmish",
    hostId: user.uid,
    status: "LOBBY",
    config,
    tickCount: 0,
    nextTickAt: 0,
    winnerId: null,
    heartPickups: [],
    createdAt: serverTimestamp(),
  });

  const playerRef = doc(db, "matches", matchId, "players", user.uid);
  const hostPlayer: Player = {
    id: user.uid,
    displayName: getPlayerName(user),
    color: TANK_COLORS[0],
    status: "ALIVE",
    position: { x: 0, y: 0 },
    hearts: config.startingHearts,
    ap: config.startingAp,
    range: config.startingRange,
    isHaunted: false,
  };
  await setDoc(playerRef, hostPlayer);
  return matchId;
}

/** Joins an existing LOBBY match if not already present. */
export async function joinMatch(matchId: string, user: User): Promise<void> {
  const matchRef = doc(db, "matches", matchId);
  const playersCol = collection(db, "matches", matchId, "players");
  const existingSnap = await getDocs(playersCol);
  if (existingSnap.docs.some((d) => d.id === user.uid)) {
    return;
  }

  const color = TANK_COLORS[existingSnap.size % TANK_COLORS.length];

  await runTransaction(db, async (tx) => {
    const matchSnap = await tx.get(matchRef);
    if (!matchSnap.exists()) throw new Error("Match not found.");
    const data = matchSnap.data();
    if (data.status !== "LOBBY") throw new Error("Match has already started.");
    const config: MatchConfig = data.config ?? DEFAULT_MATCH_CONFIG;

    const playerRef = doc(db, "matches", matchId, "players", user.uid);
    const pSnap = await tx.get(playerRef);
    if (pSnap.exists()) return;

    const newPlayer: Player = {
      id: user.uid,
      displayName: getPlayerName(user),
      color,
      status: "ALIVE",
      position: { x: 0, y: 0 },
      hearts: config.startingHearts,
      ap: config.startingAp,
      range: config.startingRange,
      isHaunted: false,
    };
    tx.set(playerRef, newPlayer);
  });
}

/** Updates a player's chosen flag in the lobby if not already taken. */
export async function updatePlayerFlag(
  matchId: string,
  playerId: string,
  flag: string
): Promise<void> {
  const playersCol = collection(db, "matches", matchId, "players");
  const existingSnap = await getDocs(playersCol);
  const taken = existingSnap.docs.some(
    (d) => d.id !== playerId && d.data().flag === flag
  );
  if (taken) {
    throw new Error("That flag is already taken by another player.");
  }

  const playerRef = doc(db, "matches", matchId, "players", playerId);
  await updateDoc(playerRef, { flag });
}

/** Updates a player's displayName in the lobby. */
export async function updatePlayerDisplayName(
  matchId: string,
  playerId: string,
  displayName: string
): Promise<void> {
  const clean = displayName.trim();
  if (clean.length < 2) {
    throw new Error("Name must be at least 2 characters.");
  }

  const playerRef = doc(db, "matches", matchId, "players", playerId);
  await updateDoc(playerRef, { displayName: clean });
}

/** Starts a LOBBY match by assigning random non-overlapping spawn positions and missing flags. */
export async function startMatch(matchId: string, callerUid: string): Promise<void> {
  const matchRef = doc(db, "matches", matchId);
  const playersCol = collection(db, "matches", matchId, "players");
  const playerSnaps = await getDocs(playersCol);
  if (playerSnaps.size < 2) {
    throw new Error("Need at least 2 players to start.");
  }

  await runTransaction(db, async (tx) => {
    const matchSnap = await tx.get(matchRef);
    if (!matchSnap.exists()) throw new Error("Match not found.");
    const data = matchSnap.data();
    if (data.hostId !== callerUid) throw new Error("Only the host can start.");
    if (data.status !== "LOBBY") throw new Error("Match already started.");

    const freshPlayers = await Promise.all(
      playerSnaps.docs.map((d) => tx.get(doc(db, "matches", matchId, "players", d.id)))
    );

    const usedFlags = new Set<string>();
    for (const pSnap of freshPlayers) {
      const f = pSnap.data()?.flag as string | undefined;
      if (f) usedFlags.add(f);
    }

    const config: MatchConfig = data.config ?? DEFAULT_MATCH_CONFIG;
    const usedCoords = new Set<string>();

    for (const pSnap of freshPlayers) {
      let x = 0;
      let y = 0;
      let attempts = 0;
      do {
        x = Math.floor(Math.random() * config.gridWidth);
        y = Math.floor(Math.random() * config.gridHeight);
        attempts++;
      } while (usedCoords.has(coordKey({ x, y })) && attempts < 500);

      usedCoords.add(coordKey({ x, y }));

      let assignedFlag = pSnap.data()?.flag as string | undefined;
      if (!assignedFlag) {
        const available = PLAYER_FLAGS.filter((f) => !usedFlags.has(f));
        const pool = available.length > 0 ? available : PLAYER_FLAGS;
        assignedFlag = pool[Math.floor(Math.random() * pool.length)];
        usedFlags.add(assignedFlag);
      }

      tx.update(pSnap.ref, {
        position: { x, y },
        flag: assignedFlag,
        hearts: clampToCap(config.startingHearts, config.maxHearts),
        ap: clampToCap(config.startingAp, config.maxAp),
        range: clampToCap(config.startingRange, config.maxRange),
        status: "ALIVE",
        isHaunted: false,
      });
    }

    const now = Date.now();
    tx.update(matchRef, {
      status: "ACTIVE",
      tickCount: 1,
      nextTickAt: computeNextTickAt(now, 0, config),
    });
  });
}

export interface RoomData {
  match: MatchState;
  hostId: string;
}

/** Subscribes to a single match document and its players subcollection. */
export function subscribeMatchRoom(
  matchId: string,
  cb: (room: RoomData | null) => void
): () => void {
  let matchDocData: Record<string, unknown> | null = null;
  let playersMap: Record<string, Player> = {};
  let hasMatch = false;
  let hasPlayers = false;

  const emit = () => {
    if (!hasMatch || !hasPlayers) return;
    if (!matchDocData) {
      cb(null);
      return;
    }
    const config = (matchDocData.config as MatchConfig) ?? DEFAULT_MATCH_CONFIG;
    cb({
      hostId: (matchDocData.hostId as string) ?? "",
      match: {
        matchId,
        name: (matchDocData.name as string) ?? "Match",
        status: (matchDocData.status as MatchState["status"]) ?? "LOBBY",
        config,
        tickCount: (matchDocData.tickCount as number) ?? 0,
        nextTickAt: (matchDocData.nextTickAt as number) ?? 0,
        winnerId: (matchDocData.winnerId as string | null) ?? null,
        heartPickups: (matchDocData.heartPickups as string[]) ?? [],
        juryVotes: {},
        actionLog: [],
        players: playersMap,
      },
    });
  };

  const unsubMatch = onSnapshot(doc(db, "matches", matchId), (snap) => {
    hasMatch = true;
    matchDocData = snap.exists() ? snap.data() : null;
    emit();
  });

  const unsubPlayers = onSnapshot(
    collection(db, "matches", matchId, "players"),
    (snap) => {
      hasPlayers = true;
      const next: Record<string, Player> = {};
      for (const d of snap.docs) {
        next[d.id] = d.data() as Player;
      }
      playersMap = next;
      emit();
    }
  );

  return () => {
    unsubMatch();
    unsubPlayers();
  };
}

/** Updates match config fields while the match is still in LOBBY. */
export async function updateMatchConfig(
  matchId: string,
  config: MatchConfig
): Promise<void> {
  await updateDoc(doc(db, "matches", matchId), { config });
}

/** Deletes a match and its subcollections (host only). */
export async function deleteMatch(matchId: string): Promise<void> {
  const subcollections = ["players", "actionLog", "juryVotes"] as const;
  const refsToDelete = [];

  for (const sub of subcollections) {
    const snap = await getDocs(collection(db, "matches", matchId, sub));
    for (const d of snap.docs) {
      refsToDelete.push(d.ref);
    }
  }
  refsToDelete.push(doc(db, "matches", matchId));

  // Commit in chunks of 450 to stay safely below Firestore's 500-op batch limit
  for (let i = 0; i < refsToDelete.length; i += 450) {
    const batch = writeBatch(db);
    for (const ref of refsToDelete.slice(i, i + 450)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}
