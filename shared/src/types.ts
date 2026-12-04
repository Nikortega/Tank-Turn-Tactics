export interface Coord {
  x: number;
  y: number;
}

export type JuryType = "HAUNT" | "LOBBY";
export type JuryVoteVisibility = "WHO_VOTED_WHO" | "COUNTS_ONLY" | "NONE";
export type JuryTieRule = "NONE_HAUNTED" | "ALL_TIED_HAUNTED";
export type ActivityFeedVisibility = "NONE" | "OWN" | "GLOBAL";
export type RangeShape = "CIRCULAR" | "SQUARE" | "SIMPLE";

export interface ActionCosts {
  move: number;
  shoot: number;
  heal: number;
  upgradeRange: number;
}

export const DEFAULT_ACTION_COSTS: ActionCosts = {
  move: 1,
  shoot: 1,
  heal: 3,
  upgradeRange: 2,
};

export const CLASSIC_TICK_INTERVAL_MS = 86_400_000; // 24 hours

export interface MatchConfig {
  gridWidth: number;
  gridHeight: number;
  startingHearts: number;
  maxHearts: number | null;
  startingAp: number;
  maxAp: number | null;
  startingRange: number;
  maxRange: number | null;
  tickIntervalMs: number;
  /** Optional UTC minute-of-day (0..1439) for daily (24h) ticks. */
  tickMinuteOfDayUtc?: number | null;
  allowDiagonals: boolean;
  rangeShape: RangeShape;
  deadTanksBlockTiles: boolean;
  bodiesDisappear: boolean;
  enableHeartSpawns: boolean;
  heartSpawnEveryTicks: number; // 0 = never, N = every N ticks
  activityFeedVisibility: ActivityFeedVisibility;
  actionCosts: ActionCosts;
  allowHeal: boolean;
  allowUpgradeRange: boolean;
  allowGiftAp: boolean;
  allowGiftHeart: boolean;
  showEnemyRange: boolean;
  showEnemyAp: boolean;
  juryType: JuryType;
  juryVoteVisibility: JuryVoteVisibility;
  lobbyJuryVotesPerAp: number;
  lobbyJuryMinApThreshold: number;
  juryTieRule: JuryTieRule;
  allowSelfSacrificeGift: boolean;
  lootApOnKill: boolean;
}

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  gridWidth: 16,
  gridHeight: 16,
  startingHearts: 3,
  maxHearts: 3,
  startingAp: 2,
  maxAp: null,
  startingRange: 3,
  maxRange: 5,
  tickIntervalMs: CLASSIC_TICK_INTERVAL_MS,
  tickMinuteOfDayUtc: null,
  allowDiagonals: false,
  rangeShape: "CIRCULAR",
  deadTanksBlockTiles: true,
  bodiesDisappear: true,
  enableHeartSpawns: false,
  heartSpawnEveryTicks: 0,
  activityFeedVisibility: "NONE",
  actionCosts: { ...DEFAULT_ACTION_COSTS },
  allowHeal: false,
  allowUpgradeRange: true,
  allowGiftAp: true,
  allowGiftHeart: false,
  showEnemyRange: false,
  showEnemyAp: false,
  juryType: "LOBBY",
  juryVoteVisibility: "WHO_VOTED_WHO",
  lobbyJuryVotesPerAp: 3,
  lobbyJuryMinApThreshold: 1,
  juryTieRule: "NONE_HAUNTED",
  allowSelfSacrificeGift: false,
  lootApOnKill: false,
};

export type PlayerStatus = "ALIVE" | "DEAD";

export const ISO_COUNTRY_CODES = [
  "af", "ax", "al", "dz", "as", "ad", "ao", "ai", "aq", "ag", "ar", "am", "aw", "au", "at", "az",
  "bs", "bh", "bd", "bb", "by", "be", "bz", "bj", "bm", "bt", "bo", "bq", "ba", "bw", "bv", "br",
  "io", "bn", "bg", "bf", "bi", "cv", "kh", "cm", "ca", "ky", "cf", "td", "cl", "cn", "cx", "cc",
  "co", "km", "ck", "cr", "hr", "cu", "cw", "cy", "cz", "ci", "cd", "dk", "dj", "dm", "do", "ec",
  "eg", "sv", "gq", "er", "ee", "sz", "et", "fk", "fo", "fm", "fj", "fi", "fr", "gf", "pf", "tf",
  "ga", "gm", "ge", "de", "gh", "gi", "gr", "gl", "gd", "gp", "gu", "gt", "gg", "gn", "gw", "gy",
  "ht", "hm", "va", "hn", "hk", "hu", "is", "in", "id", "ir", "iq", "ie", "im", "il", "it", "jm",
  "jp", "je", "jo", "kz", "ke", "ki", "kw", "kg", "la", "lv", "lb", "ls", "lr", "ly", "li", "lt",
  "lu", "mo", "mg", "mw", "my", "mv", "ml", "mt", "mh", "mq", "mr", "mu", "yt", "mx", "md", "mc",
  "mn", "me", "ms", "ma", "mz", "mm", "na", "nr", "np", "nl", "nc", "nz", "ni", "ne", "ng", "nu",
  "nf", "kp", "mk", "mp", "no", "om", "pk", "pw", "pa", "pg", "py", "pe", "ph", "pn", "pl", "pt",
  "pr", "qa", "cg", "ro", "ru", "rw", "re", "bl", "sh", "kn", "lc", "mf", "pm", "vc", "ws", "sm",
  "st", "sa", "sn", "rs", "sc", "sl", "sg", "sx", "sk", "si", "sb", "so", "za", "gs", "kr", "ss",
  "es", "lk", "ps", "sd", "sr", "sj", "se", "ch", "sy", "tw", "tj", "tz", "th", "tl", "tg", "tk",
  "to", "tt", "tn", "tm", "tc", "tv", "tr", "ug", "ua", "ae", "gb", "um", "us", "uy", "uz", "vu",
  "ve", "vn", "vg", "vi", "wf", "eh", "ye", "zm", "zw",
] as const;

export function isoToFlagEmoji(code: string): string {
  const upper = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return "🏳️";
  return String.fromCodePoint(
    upper.charCodeAt(0) - 65 + 0x1f1e6,
    upper.charCodeAt(1) - 65 + 0x1f1e6
  );
}

export function flagEmojiToIso(flag: string): string | null {
  const cps = Array.from(flag).map((c) => c.codePointAt(0) ?? 0);
  if (cps.length === 2 && cps.every((cp) => cp >= 0x1f1e6 && cp <= 0x1f1ff)) {
    return String.fromCharCode(cps[0] - 0x1f1e6 + 97, cps[1] - 0x1f1e6 + 97);
  }
  return null;
}

export const PLAYER_FLAGS: readonly string[] = ISO_COUNTRY_CODES.map(isoToFlagEmoji);

export type PlayerFlag = string;

export interface Player {
  id: string;
  displayName: string;
  color: string;
  flag?: string;
  status: PlayerStatus;
  position: Coord;
  hearts: number;
  ap: number;
  range: number;
  isHaunted: boolean;
}

export function getPlayerFlag(player: Pick<Player, "flag">): string {
  return player.flag && PLAYER_FLAGS.includes(player.flag)
    ? player.flag
    : PLAYER_FLAGS[0];
}

export function formatPlayerName(player: Pick<Player, "displayName" | "flag">): string {
  return player.flag ? `${player.displayName} ${player.flag}` : player.displayName;
}

export type MatchStatus = "LOBBY" | "ACTIVE" | "ENDED";

export type ActionLogType =
  | "MOVE"
  | "SHOOT"
  | "ELIMINATION"
  | "HEAL"
  | "UPGRADE_RANGE"
  | "GIFT_AP"
  | "GIFT_HEART"
  | "REVIVE"
  | "HEART_PICKUP"
  | "TICK"
  | "HAUNTED"
  | "JURY_BONUS"
  | "MATCH_ENDED";

export interface ActionLogEntry {
  id: string;
  type: ActionLogType;
  actorId: string | null;
  targetId: string | null;
  summary: string;
  coords?: Coord[];
  createdAt: number;
}

export interface MatchState {
  matchId: string;
  name: string;
  status: MatchStatus;
  config: MatchConfig;
  tickCount: number;
  nextTickAt: number;
  winnerId: string | null;
  players: Record<string, Player>;
  heartPickups: string[]; // Serialized "x,y" coords
  juryVotes: Record<string, string>; // voterId -> targetId
  actionLog: ActionLogEntry[];
}

export type PlayerAction =
  | { type: "MOVE"; actorId: string; targetCoord: Coord }
  | { type: "SHOOT"; actorId: string; targetId: string }
  | { type: "HEAL"; actorId: string }
  | { type: "UPGRADE_RANGE"; actorId: string }
  | { type: "GIFT_AP"; actorId: string; targetId: string; amount: number }
  | { type: "GIFT_HEART"; actorId: string; targetId: string }
  | { type: "JURY_VOTE"; actorId: string; targetId: string };

export type ValidationErrorCode =
  | "MATCH_NOT_ACTIVE"
  | "PLAYER_NOT_FOUND"
  | "TARGET_NOT_FOUND"
  | "PLAYER_DEAD"
  | "PLAYER_ALIVE"
  | "TARGET_DEAD"
  | "SELF_TARGET"
  | "INSUFFICIENT_AP"
  | "INSUFFICIENT_HEARTS"
  | "MAX_HEARTS_REACHED"
  | "MAX_RANGE_REACHED"
  | "OUT_OF_BOUNDS"
  | "OUT_OF_RANGE"
  | "INVALID_MOVE_DISTANCE"
  | "TILE_OCCUPIED"
  | "INVALID_AMOUNT"
  | "ACTION_DISABLED";

export type EngineResult =
  | { ok: true; state: MatchState; events: ActionLogEntry[] }
  | { ok: false; code: ValidationErrorCode; message: string };
