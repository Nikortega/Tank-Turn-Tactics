import React, { useMemo, useState } from "react";
import { Clock, Heart, Radar, RotateCcw, Users, Zap } from "lucide-react";
import {
  Coord,
  DEFAULT_MATCH_CONFIG,
  MatchState,
  PlayerAction,
  applyAction,
  coordKey,
  formatPlayerName,
  getValidMoveTargets,
  resolveTick,
} from "@ttt/shared";
import { TacticalGrid } from "../components/TacticalGrid";
import { ActionDock } from "../components/ActionDock";

function createInitialSandboxState(): MatchState {
  const now = Date.now();
  return {
    matchId: "sandbox",
    name: "Local Tactical Sandbox",
    status: "ACTIVE",
    config: { ...DEFAULT_MATCH_CONFIG },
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

export const SandboxPage: React.FC = () => {
  const [state, setState] = useState<MatchState>(createInitialSandboxState);
  const [activePlayerId, setActivePlayerId] = useState<string>("alice");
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
    setState(createInitialSandboxState());
    setActivePlayerId("alice");
    setSelectedPlayerId(null);
    setPendingMoveCoord(null);
    setActionMenuPlayerId(null);
    setErrorMsg(null);
  };

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <span>TANK TURN TACTICS</span>
          <span className="pill cyan">Sandbox Mode</span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <span className="pill">
            <Clock size={13} /> Tick #{state.tickCount}
          </span>
          <span className="pill">
            <Users size={13} /> {livingCount}/{Object.keys(state.players).length} Alive
          </span>
          {actor && (
            <>
              <span className="pill red">
                <Heart size={13} /> {actor.hearts}
              </span>
              <span className="pill gold">
                <Zap size={13} /> {actor.ap} AP
              </span>
              <span className="pill cyan">
                <Radar size={13} /> Range {actor.range}
              </span>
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
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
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
                }}
              >
                {Object.values(state.players).map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatPlayerName(p)} ({p.status === "DEAD" ? "DEAD" : `${p.hearts}♥ ${p.ap}AP`})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn" onClick={handleSimulateTick}>
                <Zap size={14} /> Simulate Tick (+1 AP)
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
            onSubmitAction={handleAction}
          />

          <div className="panel">
            <strong style={{ fontSize: 14, display: "block", marginBottom: 8 }}>
              Sandbox Log ({state.actionLog.length})
            </strong>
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
