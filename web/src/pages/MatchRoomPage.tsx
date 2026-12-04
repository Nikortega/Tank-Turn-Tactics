import React, { useEffect, useMemo, useRef, useState } from "react";
import { User, updateProfile } from "firebase/auth";
import { ArrowLeft, Check, Copy, Flag, Pencil, Play, Trash2, Users, X } from "lucide-react";
import { BrandLogoSvg } from "../components/TacticalIcons";
import {
  ActivityFeedVisibility,
  CLASSIC_TICK_INTERVAL_MS,
  Coord,
  DEFAULT_ACTION_COSTS,
  JuryType,
  JuryVoteVisibility,
  MatchConfig,
  MatchState,
  PLAYER_FLAGS,
  PlayerAction,
  RangeShape,
  coordKey,
  createSandboxSnapshot,
  formatPlayerName,
  getValidMoveTargets,
} from "@ttt/shared";
import {
  RoomData,
  deleteMatch,
  joinMatch,
  localHourToUtcMinuteOfDay,
  startMatch,
  subscribeMatchRoom,
  updateMatchConfig,
  updatePlayerDisplayName,
  updatePlayerFlag,
  utcMinuteOfDayToLocalTime,
} from "../services/lobbyService";
import { submitAction, tryRunDueTick } from "../services/matchService";
import { TacticalGrid } from "../components/TacticalGrid";
import { ActionDock } from "../components/ActionDock";
import { TopHud } from "../components/TopHud";
import { ActivityFeed } from "../components/ActivityFeed";
import { VictoryOverlay } from "../components/VictoryOverlay";
import { JuryPanel } from "../components/JuryPanel";
import { FlagIcon, getFlagLabel } from "../components/FlagIcon";
import { GameConfigModal, GameConfigSummary } from "../components/GameConfigModal";
import { SandboxPage } from "./SandboxPage";

interface MatchRoomPageProps {
  matchId: string;
  user: User;
  onBackToLobby: () => void;
}

export const MatchRoomPage: React.FC<MatchRoomPageProps> = ({
  matchId,
  user,
  onBackToLobby,
}) => {
  const [room, setRoom] = useState<RoomData | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [pendingMoveCoord, setPendingMoveCoord] = useState<Coord | null>(null);
  const [actionMenuPlayerId, setActionMenuPlayerId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pingedKeys, setPingedKeys] = useState<Set<string>>(new Set());
  const [inspectingFinal, setInspectingFinal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [sandboxSnapshot, setSandboxSnapshot] = useState<MatchState | null>(null);
  const [flagMenuOpen, setFlagMenuOpen] = useState(false);
  const [flagSearch, setFlagSearch] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const flagMenuRef = useRef<HTMLDivElement>(null);

  const handleSaveGuestName = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameDraft.trim();
    if (clean.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updateProfile(user, { displayName: clean });
      await updatePlayerDisplayName(matchId, user.uid, clean);
      setEditingName(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update name.");
    } finally {
      setBusy(false);
    }
  };
  const tickInFlightRef = useRef(false);

  useEffect(() => {
    if (!flagMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFlagMenuOpen(false);
    };
    const handlePointer = (e: PointerEvent) => {
      if (flagMenuRef.current && !flagMenuRef.current.contains(e.target as Node)) {
        setFlagMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    window.addEventListener("pointerdown", handlePointer);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("pointerdown", handlePointer);
    };
  }, [flagMenuOpen]);

  useEffect(() => {
    const unsub = subscribeMatchRoom(matchId, setRoom);
    return unsub;
  }, [matchId]);

  const match = room?.match ?? null;
  const players = match ? Object.values(match.players) : [];
  const currentPlayer = match?.players[user.uid] ?? null;
  const isHost = room?.hostId === user.uid;

  // Trigger tick immediately when nextTickAt is reached
  useEffect(() => {
    if (!match || match.status !== "ACTIVE") return;

    const runIfDue = () => {
      if (tickInFlightRef.current) return;
      if (Date.now() < match.nextTickAt) return;
      tickInFlightRef.current = true;
      void tryRunDueTick(matchId, match.tickCount, false)
        .catch((err) => {
          setError(err instanceof Error ? err.message : "Tick failed.");
        })
        .finally(() => {
          tickInFlightRef.current = false;
        });
    };

    const delayMs = Math.max(0, match.nextTickAt - Date.now()) + 50;
    const timeoutId = setTimeout(runIfDue, delayMs);
    const intervalId = setInterval(runIfDue, 5000);
    const handleConfigChange = async (patch: Partial<MatchConfig>) => {
    if (!match || !isHost || match.status !== "LOBBY") return;
    setError(null);
    const nextConfig: MatchConfig = {
      ...match.config,
      ...patch,
      enableHeartSpawns:
        (patch.heartSpawnEveryTicks ?? match.config.heartSpawnEveryTicks ?? 0) > 0,
    };
    try {
      await updateMatchConfig(matchId, nextConfig);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update config.");
    }
  };

  return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, [matchId, match?.status, match?.nextTickAt, match?.tickCount]);

  const validMoveKeys = useMemo(() => {
    if (!match || match.status !== "ACTIVE") return new Set<string>();
    return new Set(getValidMoveTargets(match, user.uid).map(coordKey));
  }, [match, user.uid]);

  if (room === undefined) {
    const handleConfigChange = async (patch: Partial<MatchConfig>) => {
    if (!match || !isHost || match.status !== "LOBBY") return;
    setError(null);
    const nextConfig: MatchConfig = {
      ...match.config,
      ...patch,
      enableHeartSpawns:
        (patch.heartSpawnEveryTicks ?? match.config.heartSpawnEveryTicks ?? 0) > 0,
    };
    try {
      await updateMatchConfig(matchId, nextConfig);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update config.");
    }
  };

  return (
      <div className="app-shell" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="pill">Loading match...</div>
      </div>
    );
  }

  if (room === null || !match) {
    const handleConfigChange = async (patch: Partial<MatchConfig>) => {
    if (!match || !isHost || match.status !== "LOBBY") return;
    setError(null);
    const nextConfig: MatchConfig = {
      ...match.config,
      ...patch,
      enableHeartSpawns:
        (patch.heartSpawnEveryTicks ?? match.config.heartSpawnEveryTicks ?? 0) > 0,
    };
    try {
      await updateMatchConfig(matchId, nextConfig);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update config.");
    }
  };

  return (
      <div className="app-shell" style={{ alignItems: "center", justifyContent: "center", gap: 12 }}>
        <div className="pill red">Match not found.</div>
        <button className="btn" onClick={onBackToLobby}>
          <ArrowLeft size={14} /> Back to Lobby
        </button>
      </div>
    );
  }

  const handleCopyInvite = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleStart = async () => {
    setBusy(true);
    setError(null);
    try {
      await startMatch(matchId, user.uid);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not start match.");
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    setBusy(true);
    setError(null);
    try {
      await joinMatch(matchId, user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not join match.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfigChange = async (patch: Partial<MatchConfig>) => {
    if (!match || !isHost || match.status !== "LOBBY") return;
    setError(null);
    const nextConfig: MatchConfig = {
      ...match.config,
      ...patch,
      enableHeartSpawns:
        (patch.heartSpawnEveryTicks ?? match.config.heartSpawnEveryTicks ?? 0) > 0,
    };
    try {
      await updateMatchConfig(matchId, nextConfig);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update config.");
    }
  };

  const handleBoardAction = async (action: PlayerAction) => {
    setIsSubmitting(true);
    setError(null);
    try {
      await submitAction(matchId, action);
      setPendingMoveCoord(null);
      setActionMenuPlayerId(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (sandboxSnapshot) {
    return (
      <SandboxPage
        initialState={sandboxSnapshot}
        viewerPlayerId={user.uid}
        onBack={() => setSandboxSnapshot(null)}
        backLabel="Match"
      />
    );
  }

  return (
      <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <button className="btn" onClick={onBackToLobby} style={{ minHeight: 36, padding: "0 10px" }}>
            <ArrowLeft size={14} /> Lobby
          </button>
          <BrandLogoSvg size={28} />
          <span>{match.name}</span>
          <span className={`pill ${match.status === "LOBBY" ? "cyan" : "green"}`}>
            {match.status}
          </span>
        </div>

        {match.status === "LOBBY" ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span className="pill">
              <Users size={13} /> {players.length} Players
            </span>
            <button className="btn" onClick={handleCopyInvite}>
              <Copy size={14} /> {copied ? "Link Copied!" : "Share Link"}
            </button>
          </div>
        ) : (
          <TopHud
            match={match}
            currentPlayer={currentPlayer}
            isHost={isHost}
            onForceTick={() => {
              if (!isHost) return;
              void tryRunDueTick(matchId, match.tickCount, true).catch((err) =>
                setError(err instanceof Error ? err.message : "Tick failed.")
              );
            }}
            onOpenConfig={() => setConfigModalOpen(true)}
            onOpenSandbox={() =>
              setSandboxSnapshot(createSandboxSnapshot(match, user.uid))
            }
          />
        )}
      </header>

      {match.status === "LOBBY" ? (
        <main className="main-layout">
          <section className="panel">
            <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>
              Waiting Room ({players.length} joined)
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {players.map((p) => {
                const isMe = p.id === user.uid;
                const takenByOthers = new Set(
                  players.filter((other) => other.id !== user.uid && other.flag).map((other) => other.flag!)
                );
                const query = flagSearch.trim().toLowerCase();
                const filteredFlags = query
                  ? PLAYER_FLAGS.filter((f) =>
                      getFlagLabel(f).toLowerCase().includes(query) || f.includes(query)
                    )
                  : PLAYER_FLAGS;

                const flagSquare = p.flag ? (
                  <FlagIcon flag={p.flag} size={22} />
                ) : (
                  <Flag size={13} color="var(--muted)" />
                );

                return (
                  <div
                    key={p.id}
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 10,
                      padding: 10,
                      borderRadius: 8,
                      background: "var(--surface-2)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    {isMe ? (
                      <div ref={flagMenuRef} style={{ position: "relative", flexShrink: 0 }}>
                        <button
                          type="button"
                          title={p.flag ? `Flag: ${getFlagLabel(p.flag)} (click to change)` : "Click to choose a flag"}
                          disabled={busy}
                          onClick={() => setFlagMenuOpen((prev) => !prev)}
                          style={{
                            width: 24,
                            height: 24,
                            padding: 0,
                            borderRadius: 5,
                            border: p.flag ? "1px solid var(--cyan)" : "1px dashed var(--muted)",
                            background: "var(--surface)",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            overflow: "hidden",
                          }}
                        >
                          {flagSquare}
                        </button>

                        {flagMenuOpen && (
                          <div
                            style={{
                              position: "absolute",
                              top: "calc(100% + 6px)",
                              left: 0,
                              width: 276,
                              maxWidth: "calc(100vw - 48px)",
                              background: "var(--surface)",
                              border: "1px solid var(--cyan)",
                              borderRadius: 10,
                              padding: 10,
                              boxShadow: "0 14px 32px rgba(0, 0, 0, 0.7)",
                              zIndex: 60,
                            }}
                          >
                            <input
                              type="text"
                              value={flagSearch}
                              onChange={(e) => setFlagSearch(e.target.value)}
                              placeholder="Search country..."
                              autoFocus
                              style={{
                                width: "100%",
                                boxSizing: "border-box",
                                marginBottom: 8,
                                padding: "6px 8px",
                                borderRadius: 6,
                                border: "1px solid var(--border)",
                                background: "var(--surface-2)",
                                color: "var(--text)",
                                fontSize: 12,
                              }}
                            />
                            <div
                              style={{
                                maxHeight: 220,
                                overflowY: "auto",
                                display: "grid",
                                gridTemplateColumns: "repeat(7, 1fr)",
                                gap: 4,
                              }}
                            >
                              {filteredFlags.map((flag) => {
                                const isSelected = p.flag === flag;
                                const isTaken = takenByOthers.has(flag);
                                const label = getFlagLabel(flag);
                                return (
                                  <button
                                    key={flag}
                                    type="button"
                                    title={isTaken ? `${label} (taken)` : label}
                                    disabled={busy || isTaken}
                                    onClick={() => {
                                      setError(null);
                                      setFlagMenuOpen(false);
                                      updatePlayerFlag(match.matchId, user.uid, flag).catch((err) =>
                                        setError(err instanceof Error ? err.message : "Failed to update flag.")
                                      );
                                    }}
                                    style={{
                                      width: 32,
                                      height: 32,
                                      padding: 4,
                                      borderRadius: 6,
                                      border: isSelected
                                        ? "2px solid var(--cyan)"
                                        : "1px solid transparent",
                                      background: isSelected
                                        ? "rgba(56, 189, 248, 0.16)"
                                        : "var(--surface-2)",
                                      opacity: isTaken ? 0.25 : 1,
                                      cursor: isTaken ? "not-allowed" : "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                    }}
                                  >
                                    <span style={{ width: 22, height: 22, borderRadius: 4, display: "block" }}>
                                      <FlagIcon flag={flag} size={22} />
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <span
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 5,
                          border: p.flag ? "none" : "1px dashed var(--border)",
                          background: p.flag ? "transparent" : "var(--surface)",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                          overflow: "hidden",
                        }}
                      >
                        {flagSquare}
                      </span>
                    )}
                    {isMe && user.isAnonymous && editingName ? (
                      <form
                        onSubmit={handleSaveGuestName}
                        style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                      >
                        <input
                          type="text"
                          value={nameDraft}
                          onChange={(e) => setNameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") setEditingName(false);
                          }}
                          maxLength={24}
                          autoFocus
                          disabled={busy}
                          aria-label="Guest name"
                          style={{
                            width: 140,
                            padding: "4px 8px",
                            borderRadius: 6,
                            border: "1px solid var(--cyan)",
                            background: "var(--bg)",
                            color: "var(--text)",
                            fontSize: 13,
                          }}
                        />
                        <button
                          type="submit"
                          className="btn primary"
                          disabled={busy}
                          title="Save name"
                          style={{ minHeight: 28, padding: "0 8px" }}
                        >
                          <Check size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={busy}
                          title="Cancel"
                          onClick={() => setEditingName(false)}
                          style={{ minHeight: 28, padding: "0 8px" }}
                        >
                          <X size={13} />
                        </button>
                      </form>
                    ) : (
                      <>
                        <strong style={{ fontSize: 14 }}>{formatPlayerName(p)}</strong>
                        {isMe && user.isAnonymous && (
                          <button
                            type="button"
                            title="Change guest name"
                            aria-label="Change guest name"
                            disabled={busy}
                            onClick={() => {
                              setNameDraft(p.displayName);
                              setEditingName(true);
                              setError(null);
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              padding: 2,
                              color: "var(--muted)",
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                            }}
                          >
                            <Pencil size={12} />
                          </button>
                        )}
                      </>
                    )}
                    {p.id === room.hostId && <span className="pill cyan">Host</span>}
                    {isMe && <span className="pill orange">You</span>}
                  </div>
                );
              })}
            </div>
          </section>

          <aside className="sidebar">
            <div className="panel" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <strong style={{ fontSize: 14 }}>Game Config</strong>
                <span className="pill" style={{ fontSize: 11 }}>
                  {isHost ? "Host Editable" : "Read-Only (Host Sets Rules)"}
                </span>
              </div>

              {isHost ? (
                <>
                  {match.config.tickIntervalMs === CLASSIC_TICK_INTERVAL_MS && (() => {
                    const tickMin = match.config.tickMinuteOfDayUtc;
                    const localTime =
                      tickMin != null ? utcMinuteOfDayToLocalTime(tickMin) : null;
                    const selectValue =
                      localTime == null
                        ? ""
                        : localTime.minute === 0
                        ? String(localTime.hour)
                        : "custom";
                    return (
                      <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                        <span style={{ color: "var(--muted)" }}>Daily Tick Hour (Local)</span>
                        <select
                          value={selectValue}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "custom") return;
                            void handleConfigChange({
                              tickMinuteOfDayUtc:
                                val === "" ? null : localHourToUtcMinuteOfDay(Number(val)),
                            });
                          }}
                          style={{
                            padding: "6px 8px",
                            borderRadius: 6,
                            border: "1px solid var(--border)",
                            background: "var(--bg)",
                            color: "var(--text)",
                          }}
                        >
                          <option value="">Same time as match start (24h)</option>
                          {localTime != null && localTime.minute !== 0 && (
                            <option value="custom">{localTime.label} (Custom)</option>
                          )}
                          {Array.from({ length: 24 }, (_, h) => (
                            <option key={h} value={String(h)}>
                              {String(h).padStart(2, "0")}:00
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  })()}

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: 13,
                      gap: 8,
                    }}
                  >
                    <span>Allow Diagonal Movement</span>
                    <input
                      type="checkbox"
                      checked={match.config.allowDiagonals}
                      onChange={(e) =>
                        void handleConfigChange({ allowDiagonals: e.target.checked })
                      }
                    />
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                    <span style={{ color: "var(--muted)" }}>Range Area Shape</span>
                    <select
                      value={match.config.rangeShape ?? "CIRCULAR"}
                      onChange={(e) =>
                        void handleConfigChange({
                          rangeShape: e.target.value as RangeShape,
                        })
                      }
                      style={{
                        padding: "6px 8px",
                        borderRadius: 6,
                        border: "1px solid var(--border)",
                        background: "var(--bg)",
                        color: "var(--text)",
                      }}
                    >
                      <option value="CIRCULAR">Circular (Radius)</option>
                      <option value="SQUARE">Square (2×Range + 1)</option>
                      <option value="SIMPLE">Simple (Follows Diagonals)</option>
                    </select>
                  </label>

                  <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>
                      Starting Stats
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(84px, 1fr))", gap: 6 }}>
                      {(
                        [
                          ["startingHearts", "Start HP", 1, 99, 3],
                          ["startingAp", "Start AP", 0, 99, 2],
                          ["startingRange", "Start Range", 1, 15, 3],
                        ] as const
                      ).map(([key, label, min, max, fallback]) => (
                        <label
                          key={key}
                          style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11 }}
                        >
                          <span style={{ color: "var(--muted)" }}>{label}</span>
                          <input
                            type="number"
                            min={min}
                            max={max}
                            value={match.config[key] ?? fallback}
                            onChange={(e) => {
                              const parsed = Number(e.target.value);
                              const val = Number.isNaN(parsed)
                                ? min
                                : Math.max(min, Math.min(max, Math.floor(parsed)));
                              void handleConfigChange({ [key]: val });
                            }}
                            style={{
                              padding: "5px 6px",
                              borderRadius: 6,
                              border: "1px solid var(--border)",
                              background: "var(--bg)",
                              color: "var(--text)",
                            }}
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>
                      Caps (0 = No Cap)
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(84px, 1fr))", gap: 6 }}>
                      {(
                        [
                          ["maxRange", "Max Range", 5],
                          ["maxHearts", "Max HP", 3],
                          ["maxAp", "Max AP", 0],
                        ] as const
                      ).map(([key, label, fallback]) => {
                        const raw = match.config[key];
                        const val = raw === undefined ? fallback : raw ?? 0;
                        return (
                          <label
                            key={key}
                            style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11 }}
                          >
                            <span style={{ color: "var(--muted)" }}>{label}</span>
                            <input
                              type="number"
                              min={0}
                              max={99}
                              value={val}
                              onChange={(e) => {
                                const n = Math.max(0, Math.min(99, Number(e.target.value) || 0));
                                void handleConfigChange({ [key]: n === 0 ? null : n });
                              }}
                              style={{
                                padding: "5px 6px",
                                borderRadius: 6,
                                border: "1px solid var(--border)",
                                background: "var(--bg)",
                                color: "var(--text)",
                              }}
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                    <span style={{ color: "var(--muted)" }}>
                      Spawn Heart Every X Ticks (0 = Off)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={match.config.heartSpawnEveryTicks ?? (match.config.enableHeartSpawns ? 1 : 0)}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(50, Number(e.target.value) || 0));
                        void handleConfigChange({ heartSpawnEveryTicks: val });
                      }}
                      style={{
                        padding: "6px 8px",
                        borderRadius: 6,
                        border: "1px solid var(--border)",
                        background: "var(--bg)",
                        color: "var(--text)",
                      }}
                    />
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                    <span style={{ color: "var(--muted)" }}>Activity Feed Visibility</span>
                    <select
                      value={match.config.activityFeedVisibility ?? "NONE"}
                      onChange={(e) =>
                        void handleConfigChange({
                          activityFeedVisibility: e.target.value as ActivityFeedVisibility,
                        })
                      }
                      style={{
                        padding: "6px 8px",
                        borderRadius: 6,
                        border: "1px solid var(--border)",
                        background: "var(--bg)",
                        color: "var(--text)",
                      }}
                    >
                      <option value="GLOBAL">Global (All Actions)</option>
                      <option value="OWN">Own Actions Only</option>
                      <option value="NONE">None (Hidden)</option>
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                    <span style={{ color: "var(--muted)" }}>Jury System</span>
                    <select
                      value={match.config.juryType ?? "LOBBY"}
                      onChange={(e) =>
                        void handleConfigChange({
                          juryType: e.target.value as JuryType,
                        })
                      }
                      style={{
                        padding: "6px 8px",
                        borderRadius: 6,
                        border: "1px solid var(--border)",
                        background: "var(--bg)",
                        color: "var(--text)",
                      }}
                    >
                      <option value="LOBBY">Lobby Jury (Bonus AP)</option>
                      <option value="HAUNT">Haunt Jury (Deny AP)</option>
                    </select>
                  </label>

                  {(match.config.juryType ?? "LOBBY") === "LOBBY" && (
                    <>
                      <div className="action-grid">
                        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11 }}>
                          <span style={{ color: "var(--muted)" }}>Votes per +1 AP</span>
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={match.config.lobbyJuryVotesPerAp ?? 3}
                            onChange={(e) => {
                              const val = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                              void handleConfigChange({ lobbyJuryVotesPerAp: val });
                            }}
                            style={{
                              padding: "6px 8px",
                              borderRadius: 6,
                              border: "1px solid var(--border)",
                              background: "var(--bg)",
                              color: "var(--text)",
                            }}
                          />
                        </label>
                        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11 }}>
                          <span style={{ color: "var(--muted)" }}>Min AP Threshold</span>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={match.config.lobbyJuryMinApThreshold ?? 1}
                            onChange={(e) => {
                              const val = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                              void handleConfigChange({ lobbyJuryMinApThreshold: val });
                            }}
                            style={{
                              padding: "6px 8px",
                              borderRadius: 6,
                              border: "1px solid var(--border)",
                              background: "var(--bg)",
                              color: "var(--text)",
                            }}
                          />
                        </label>
                      </div>
                      <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                        <span style={{ color: "var(--muted)" }}>Lobby Jury Vote Visibility</span>
                        <select
                          value={match.config.juryVoteVisibility ?? "WHO_VOTED_WHO"}
                          onChange={(e) =>
                            void handleConfigChange({
                              juryVoteVisibility: e.target.value as JuryVoteVisibility,
                            })
                          }
                          style={{
                            padding: "6px 8px",
                            borderRadius: 6,
                            border: "1px solid var(--border)",
                            background: "var(--bg)",
                            color: "var(--text)",
                          }}
                        >
                          <option value="WHO_VOTED_WHO">Who Voted Who</option>
                          <option value="COUNTS_ONLY">Vote Counts Only</option>
                          <option value="NONE">Hidden (Nothing Seen)</option>
                        </select>
                      </label>
                    </>
                  )}

                  <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>
                      Action Costs (AP)
                    </div>
                    <div className="action-grid">
                      {(
                        [
                          ["move", "Move"],
                          ["shoot", "Shoot"],
                          ["heal", "Heal"],
                          ["upgradeRange", "Range +1"],
                        ] as const
                      ).map(([key, label]) => {
                        const costs = match.config.actionCosts ?? DEFAULT_ACTION_COSTS;
                        return (
                          <label
                            key={key}
                            style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11 }}
                          >
                            <span style={{ color: "var(--muted)" }}>{label}</span>
                            <input
                              type="number"
                              min={0}
                              max={20}
                              value={costs[key]}
                              onChange={(e) => {
                                const val = Math.max(0, Math.min(20, Number(e.target.value) || 0));
                                void handleConfigChange({
                                  actionCosts: { ...costs, [key]: val },
                                });
                              }}
                              style={{
                                padding: "5px 8px",
                                borderRadius: 6,
                                border: "1px solid var(--border)",
                                background: "var(--bg)",
                                color: "var(--text)",
                              }}
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    style={{
                      borderTop: "1px solid var(--border)",
                      paddingTop: 10,
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 2 }}>
                      Enabled Actions
                    </div>
                    {(
                      [
                        ["allowHeal", "Allow Heal"],
                        ["allowUpgradeRange", "Allow Range Upgrade"],
                        ["allowGiftAp", "Allow Gift AP"],
                        ["allowGiftHeart", "Allow Gift Life / Revive"],
                        ["showEnemyRange", "See Others' Range"],
                        ["showEnemyAp", "See Others' AP"],
                        ["bodiesDisappear", "Bodies Disappear"],
                        ["lootApOnKill", "Loot Victim AP on Kill"],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          fontSize: 13,
                        }}
                      >
                        <span>{label}</span>
                        <input
                          type="checkbox"
                          checked={
                            match.config[key] ??
                            (key.startsWith("showEnemy") || key === "lootApOnKill" ? false : true)
                          }
                          onChange={(e) =>
                            void handleConfigChange({ [key]: e.target.checked })
                          }
                        />
                      </label>
                    ))}
                  </div>
                </>
              ) : (
                <GameConfigSummary config={match.config} />
              )}
            </div>

            <div className="panel" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <strong style={{ fontSize: 14 }}>Match Controls</strong>
              {error && <div className="pill red">{error}</div>}
              {!currentPlayer && (
                <button className="btn primary" disabled={busy} onClick={handleJoin}>
                  Join This Match
                </button>
              )}
              {isHost ? (
                <>
                  <button
                    className="btn primary"
                    disabled={busy || players.length < 2}
                    onClick={handleStart}
                  >
                    <Play size={15} />
                    {players.length < 2 ? "Need 2+ Players" : "Start Match"}
                  </button>
                  {confirmDelete ? (
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        className="btn danger"
                        style={{ flex: 1 }}
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await deleteMatch(matchId);
                            onBackToLobby();
                          } catch (err: unknown) {
                            setError(err instanceof Error ? err.message : "Erase failed.");
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Confirm Erase
                      </button>
                      <button
                        className="btn"
                        disabled={busy}
                        onClick={() => setConfirmDelete(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      className="btn danger"
                      disabled={busy}
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 size={14} /> Erase Game
                    </button>
                  )}
                </>
              ) : (
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  Waiting for host to start the match...
                </div>
              )}
            </div>
          </aside>
        </main>
      ) : (
        <main className="main-layout">
          <section className="panel board-wrapper">
            {error && (
              <div className="pill red" style={{ fontSize: 12 }}>
                {error}
              </div>
            )}
            <TacticalGrid
              state={match}
              currentPlayerId={user.uid}
              selectedPlayerId={selectedPlayerId}
              pendingMoveCoord={pendingMoveCoord}
              actionMenuPlayerId={actionMenuPlayerId}
              validMoveKeys={validMoveKeys}
              pingedKeys={pingedKeys}
              isSubmitting={isSubmitting}
              onSelectTile={(coord) => {
                setActionMenuPlayerId(null);
                setSelectedPlayerId(null);
                const key = coordKey(coord);
                if (!validMoveKeys.has(key) || isSubmitting) {
                  setPendingMoveCoord(null);
                  return;
                }
                if (pendingMoveCoord && coordKey(pendingMoveCoord) === key) {
                  void handleBoardAction({
                    type: "MOVE",
                    actorId: user.uid,
                    targetCoord: coord,
                  });
                } else {
                  setPendingMoveCoord(coord);
                }
              }}
              onSelectPlayer={(player) => {
                setPendingMoveCoord(null);
                if (player.id === user.uid) {
                  setActionMenuPlayerId(null);
                  setSelectedPlayerId((prev) => (prev === player.id ? null : player.id));
                  return;
                }
                const closing = actionMenuPlayerId === player.id;
                setActionMenuPlayerId(closing ? null : player.id);
                setSelectedPlayerId(closing ? null : player.id);
              }}
              onCloseActionMenu={() => setActionMenuPlayerId(null)}
              onSubmitAction={handleBoardAction}
            />
          </section>

          <aside className="sidebar">
            <ActionDock
              state={match}
              actor={currentPlayer}
              isSubmitting={isSubmitting}
              onSubmitAction={handleBoardAction}
            />

            <ActivityFeed
              matchId={matchId}
              currentUserId={user.uid}
              visibility={match.config.activityFeedVisibility ?? "NONE"}
              onPingCoords={(coords) => {
                setPingedKeys(new Set(coords.map(coordKey)));
                setTimeout(() => setPingedKeys(new Set()), 1400);
              }}
            />

            {currentPlayer?.status === "DEAD" && match.status === "ACTIVE" && (
              <JuryPanel match={match} voterId={user.uid} />
            )}
          </aside>
        </main>
      )}

      {configModalOpen && (
        <GameConfigModal
          config={match.config}
          onClose={() => setConfigModalOpen(false)}
        />
      )}

      {match.status === "ENDED" && !inspectingFinal && (
        <VictoryOverlay
          match={match}
          onInspectBoard={() => setInspectingFinal(true)}
          onBackToLobby={onBackToLobby}
        />
      )}
    </div>
  );
};
