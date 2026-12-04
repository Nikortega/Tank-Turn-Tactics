import React, { useMemo, useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import {
  Coord,
  DEFAULT_MATCH_CONFIG,
  MatchState,
  PlayerAction,
  applyAction,
  coordKey,
  createSandboxSnapshot,
  formatPlayerName,
  getValidMoveTargets,
  resolveTick,
} from "@ttt/shared";
import { TacticalGrid } from "../components/TacticalGrid";
import { ActionDock } from "../components/ActionDock";
import {
  ApBlockIcon,
  BrandLogoSvg,
  HealthBlockIcon,
  RangeBlockIcon,
} from "../components/TacticalIcons";

function createInitialSandboxState(): MatchState {
  const now = Date.now();
  return {
    matchId: "sandbox",
    name: "Local Tactical Sandbox",
    status: "ACTIVE",
    config: { ...DEFAULT_MATCH_CONFIG, activityFeedVisibility: "GLOBAL" },
    tickCount: 1,
    nextTickAt: now + DEFAULT_MATCH_CONFIG.tickIntervalMs,
    winnerId: null,
    heartPickups: [coordKey({ x: 7, y: 7 })],
    juryVotes: {},
    actionLog: [],
    players: {
      alice: {
        id: "alice",
        displayName: "Alice",
        color: "#38bdf8",
        flag: "🇯🇵",
        status: "ALIVE",
        position: { x: 4, y: 5 },
        hearts: 3,
        ap: 4,
        range: 2,
        isHaunted: false,
      },
      bob: {
        id: "bob",
        displayName: "Bob",
        color: "#f43f5e",
        flag: "🇺🇸",
        status: "ALIVE",
        position: { x: 6, y: 6 },
        hearts: 2,
        ap: 2,
        range: 2,
        isHaunted: false,
      },
      cara: {
        id: "cara",
        displayName: "Cara",
        color: "#a855f7",
        flag: "🇫🇷",
        status: "ALIVE",
        position: { x: 10, y: 9 },
        hearts: 3,
        ap: 3,
        range: 2,
        isHaunted: false,
      },
      dave: {
        id: "dave",
        displayName: "Dave",
        color: "#f59e0b",
        flag: "🇩🇪",
        status: "ALIVE",
        position: { x: 11, y: 4 },
        hearts: 3,
        ap: 1,
        range: 2,
        isHaunted: false,
      },
    },
  };
}

export interface SandboxPageProps {
  initialState?: MatchState;
  viewerPlayerId?: string;
  onBack?: () => void;
  backLabel?: string;
}

function buildStartingState(
  initialState?: MatchState,
  viewerPlayerId?: string
): MatchState {
  if (!initialState) return createInitialSandboxState();
  return createSandboxSnapshot(initialState, viewerPlayerId ?? "");
}

function resolveDefaultActivePlayerId(
  state: MatchState,
  viewerPlayerId?: string
): string {
  if (viewerPlayerId && state.players[viewerPlayerId]) {
    return viewerPlayerId;
  }
  return Object.keys(state.players)[0] ?? "";
}

function buildInitialUnknownApIds(
  state: MatchState,
  viewerPlayerId?: string
): Set<string> {
  if (!viewerPlayerId || state.config.showEnemyAp === true) {
    return new Set();
  }
  return new Set(
    Object.values(state.players)
      .filter((p) => p.id !== viewerPlayerId)
      .map((p) => p.id)
  );
}

function buildInitialUnknownRangeIds(
  state: MatchState,
  viewerPlayerId?: string
): Set<string> {
  if (!viewerPlayerId || state.config.showEnemyRange === true) {
    return new Set();
  }
  return new Set(
    Object.values(state.players)
      .filter((p) => p.id !== viewerPlayerId)
      .map((p) => p.id)
  );
}

export const SandboxPage: React.FC<SandboxPageProps> = ({
  initialState,
  viewerPlayerId,
  onBack,
  backLabel = "Back",
}) => {
  const [state, setState] = useState<MatchState>(() =>
    buildStartingState(initialState, viewerPlayerId)
  );
  const [activePlayerId, setActivePlayerId] = useState<string>(() =>
    resolveDefaultActivePlayerId(
      buildStartingState(initialState, viewerPlayerId),
      viewerPlayerId
    )
  );
  const [unknownApPlayerIds, setUnknownApPlayerIds] = useState<Set<string>>(() =>
    buildInitialUnknownApIds(
      buildStartingState(initialState, viewerPlayerId),
      viewerPlayerId
    )
  );
  const [unknownRangePlayerIds, setUnknownRangePlayerIds] = useState<Set<string>>(() =>
    buildInitialUnknownRangeIds(
      buildStartingState(initialState, viewerPlayerId),
      viewerPlayerId
    )
  );
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [pendingMoveCoord, setPendingMoveCoord] = useState<Coord | null>(null);
  const [actionMenuPlayerId, setActionMenuPlayerId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const actor = state.players[activePlayerId] ?? null;

  const validMoveKeys = useMemo(() => {
    if (state.status !== "ACTIVE") return new Set<string>();
    return new Set(getValidMoveTargets(state, activePlayerId).map(coordKey));
  }, [state, activePlayerId]);

  const livingCount = Object.values(state.players).filter((p) => p.status === "ALIVE").length;

  const handleAction = (action: PlayerAction) => {
    const res = applyAction(state, action);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setErrorMsg(null);
    setState(res.state);
    setPendingMoveCoord(null);
    setActionMenuPlayerId(null);
  };

  const handleSimulateTick = () => {
    const { state: next } = resolveTick(state);
    setErrorMsg(null);
    setState(next);
  };

  const handleReset = () => {
    const fresh = buildStartingState(initialState, viewerPlayerId);
    setState(fresh);
    setActivePlayerId(resolveDefaultActivePlayerId(fresh, viewerPlayerId));
    setUnknownApPlayerIds(buildInitialUnknownApIds(fresh, viewerPlayerId));
    setUnknownRangePlayerIds(buildInitialUnknownRangeIds(fresh, viewerPlayerId));
    setSelectedPlayerId(null);
    setPendingMoveCoord(null);
    setActionMenuPlayerId(null);
    setErrorMsg(null);
  };

  const handleSetActorAp = (rawValue: string) => {
    if (!actor) return;
    if (rawValue.trim() === "") {
      setState((prev) => ({
        ...prev,
        players: {
          ...prev.players,
          [actor.id]: { ...prev.players[actor.id], ap: 0 },
        },
      }));
      setUnknownApPlayerIds((prev) => {
        const next = new Set(prev);
        next.add(actor.id);
        return next;
      });
      return;
    }
    const parsed = Math.floor(Number(rawValue));
    if (!Number.isFinite(parsed)) return;
    const maxAp = state.config.maxAp;
    const clamped = Math.max(0, maxAp != null ? Math.min(maxAp, parsed) : parsed);
    setState((prev) => ({
      ...prev,
      players: {
        ...prev.players,
        [actor.id]: { ...prev.players[actor.id], ap: clamped },
      },
    }));
    setUnknownApPlayerIds((prev) => {
      if (!prev.has(actor.id)) return prev;
      const next = new Set(prev);
      next.delete(actor.id);
      return next;
    });
  };

  const handleSetActorRange = (rawValue: string) => {
    if (!actor) return;
    const minRange = state.config.startingRange;
    if (rawValue.trim() === "") {
      setState((prev) => ({
        ...prev,
        players: {
          ...prev.players,
          [actor.id]: { ...prev.players[actor.id], range: minRange },
        },
      }));
      setUnknownRangePlayerIds((prev) => {
        const next = new Set(prev);
        next.add(actor.id);
        return next;
      });
      return;
    }
    const parsed = Math.floor(Number(rawValue));
    if (!Number.isFinite(parsed)) return;
    const maxRange = state.config.maxRange;
    const clamped = Math.max(
      minRange,
      maxRange != null ? Math.min(maxRange, parsed) : parsed
    );
    setState((prev) => ({
      ...prev,
      players: {
        ...prev.players,
        [actor.id]: { ...prev.players[actor.id], range: clamped },
      },
    }));
    setUnknownRangePlayerIds((prev) => {
      if (!prev.has(actor.id)) return prev;
      const next = new Set(prev);
      next.delete(actor.id);
      return next;
    });
  };

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          {onBack && (
            <button
              type="button"
              className="btn"
              onClick={onBack}
              style={{ minHeight: 36, padding: "0 10px" }}
            >
              <ArrowLeft size={14} /> {backLabel}
            </button>
          )}
          <BrandLogoSvg size={32} />
          <span>{initialState ? state.name : "TANK TURN TACTICS"}</span>
          <span className="pill cyan">Sandbox</span>
        </div>

        <div className="hud-strip">
          <div className="hud-stat">
            <span className="label-caps">Tick</span>
            <span className="hud-stat-val">#{state.tickCount}</span>
          </div>
          <div className="hud-stat">
            <span className="label-caps">Alive</span>
            <span className="hud-stat-val">
              {livingCount}/{Object.keys(state.players).length}
            </span>
          </div>
          {actor && (
            <>
              <div className="hud-stat red">
                <HealthBlockIcon size={14} color="var(--alert-red)" />
                <span className="hud-stat-val">{actor.hearts}</span>
              </div>
              <div className="hud-stat orange">
                <ApBlockIcon size={14} color="var(--signal-orange)" />
                <span className="hud-stat-val">
                  {unknownApPlayerIds.has(actor.id) ? "?" : actor.ap} AP
                </span>
              </div>
              <div className="hud-stat blue">
                <RangeBlockIcon size={14} color="var(--ally-blue)" />
                <span className="hud-stat-val">
                  RNG {unknownRangePlayerIds.has(actor.id) ? "?" : actor.range}
                </span>
              </div>
            </>
          )}
        </div>
      </header>

      <main className="main-layout">
        <section className="panel board-wrapper">
          <div
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", maxWidth: "100%" }}>
              <label style={{ fontSize: 12, color: "var(--muted)" }}>
                Controlling:
              </label>
              <select
                value={activePlayerId}
                onChange={(e) => {
                  setActivePlayerId(e.target.value);
                  setSelectedPlayerId(null);
                  setPendingMoveCoord(null);
                  setActionMenuPlayerId(null);
                }}
                style={{
                  background: "var(--surface-2)",
                  color: "var(--text)",
                  border: "1px solid var(--border)",
                  borderRadius: 6,
                  padding: "4px 8px",
                  fontSize: 13,
                  maxWidth: "100%",
                }}
              >
                {Object.values(state.players).map((p) => {
                  const isUnknownAp = unknownApPlayerIds.has(p.id);
                  return (
                    <option key={p.id} value={p.id}>
                      {formatPlayerName(p)} (
                      {p.status === "DEAD"
                        ? "DEAD"
                        : `${p.hearts}♥ ${isUnknownAp ? "?" : p.ap}AP`}
                      )
                    </option>
                  );
                })}
              </select>

              {actor &&
                actor.status === "ALIVE" &&
                (!viewerPlayerId || activePlayerId !== viewerPlayerId) && (
                  <>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 12,
                        color: "var(--muted)",
                      }}
                    >
                      <span>Set AP:</span>
                      <input
                        type="number"
                        min={0}
                        max={state.config.maxAp ?? undefined}
                        value={unknownApPlayerIds.has(actor.id) ? "" : actor.ap}
                        placeholder="?"
                        onChange={(e) => handleSetActorAp(e.target.value)}
                        style={{
                          width: 64,
                          background: "var(--surface-2)",
                          color: "var(--text)",
                          border: "1px solid var(--border)",
                          borderRadius: 6,
                          padding: "4px 8px",
                          fontSize: 13,
                        }}
                      />
                    </label>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 12,
                        color: "var(--muted)",
                      }}
                    >
                      <span>Set RNG:</span>
                      <input
                        type="number"
                        min={state.config.startingRange}
                        max={state.config.maxRange ?? undefined}
                        value={unknownRangePlayerIds.has(actor.id) ? "" : actor.range}
                        placeholder={`${state.config.startingRange}?`}
                        onChange={(e) => handleSetActorRange(e.target.value)}
                        style={{
                          width: 64,
                          background: "var(--surface-2)",
                          color: "var(--text)",
                          border: "1px solid var(--border)",
                          borderRadius: 6,
                          padding: "4px 8px",
                          fontSize: 13,
                        }}
                      />
                    </label>
                  </>
                )}
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="btn" onClick={handleSimulateTick}>
                <ApBlockIcon size={14} /> Simulate Tick (+1 AP)
              </button>
              <button className="btn" onClick={handleReset}>
                <RotateCcw size={14} /> Reset
              </button>
            </div>
          </div>

          {state.status === "ENDED" && (
            <div className="pill green" style={{ fontSize: 14, padding: "6px 14px" }}>
              Winner:{" "}
              {state.winnerId && state.players[state.winnerId]
                ? formatPlayerName(state.players[state.winnerId])
                : "Draw"}
              !
            </div>
          )}

          {errorMsg && (
            <div className="pill red" style={{ fontSize: 12 }}>
              {errorMsg}
            </div>
          )}

          <TacticalGrid
            state={state}
            currentPlayerId={activePlayerId}
            selectedPlayerId={selectedPlayerId}
            pendingMoveCoord={pendingMoveCoord}
            actionMenuPlayerId={actionMenuPlayerId}
            validMoveKeys={validMoveKeys}
            unknownApPlayerIds={unknownApPlayerIds}
            onSelectTile={(coord) => {
              setActionMenuPlayerId(null);
              setSelectedPlayerId(null);
              const key = coordKey(coord);
              if (!validMoveKeys.has(key)) {
                setPendingMoveCoord(null);
                return;
              }
              if (pendingMoveCoord && coordKey(pendingMoveCoord) === key) {
                handleAction({
                  type: "MOVE",
                  actorId: activePlayerId,
                  targetCoord: coord,
                });
              } else {
                setPendingMoveCoord(coord);
              }
            }}
            onSelectPlayer={(player) => {
              setPendingMoveCoord(null);
              if (player.id === activePlayerId) {
                setActionMenuPlayerId(null);
                setSelectedPlayerId((prev) => (prev === player.id ? null : player.id));
                return;
              }
              const closing = actionMenuPlayerId === player.id;
              setActionMenuPlayerId(closing ? null : player.id);
              setSelectedPlayerId(closing ? null : player.id);
            }}
            onCloseActionMenu={() => setActionMenuPlayerId(null)}
            onSubmitAction={handleAction}
          />

          <div style={{ fontSize: 12, color: "var(--muted)" }}>
            Tip: Click an adjacent highlighted tile twice to move. Click a tank in range to Shoot or Give AP.
          </div>
        </section>

        <aside className="sidebar">
          <ActionDock
            state={state}
            actor={actor}
            isUnknownAp={actor ? unknownApPlayerIds.has(actor.id) : false}
            isUnknownRange={actor ? unknownRangePlayerIds.has(actor.id) : false}
            onSubmitAction={handleAction}
          />

          <div className="panel">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <strong style={{ fontSize: 14 }}>
                Sandbox Log ({state.actionLog.length})
              </strong>
              <span className="label-caps">Global</span>
            </div>
            <div className="log-list">
              {state.actionLog.length === 0 ? (
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  No actions yet. Try moving, shooting, or simulating a tick!
                </div>
              ) : (
                state.actionLog.map((entry) => (
                  <div key={entry.id} className={`log-item ${entry.type}`}>
                    {entry.summary}
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
};
