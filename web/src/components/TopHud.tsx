import React, { useEffect, useState } from "react";
import { Gamepad2, SlidersHorizontal } from "lucide-react";
import { MatchState, Player } from "@ttt/shared";
import {
  ApBlockIcon,
  EndTurnBlockIcon,
  GhostBlockIcon,
  HealthBlockIcon,
  RangeBlockIcon,
} from "./TacticalIcons";

interface TopHudProps {
  match: MatchState;
  currentPlayer: Player | null;
  isHost: boolean;
  onForceTick: () => void;
  onOpenConfig?: () => void;
  onOpenSandbox?: () => void;
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00";
  const totalSec = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hours > 0) return `${hours}h ${pad(mins)}m ${pad(secs)}s`;
  return `${pad(mins)}:${pad(secs)}`;
}

const BlockMeter: React.FC<{
  count: number;
  cap: number;
  variant: "red" | "orange";
}> = ({ count, cap, variant }) => {
  const slots = Math.max(0, cap);
  return (
    <span className="block-meter" aria-hidden="true">
      {Array.from({ length: slots }, (_, i) => (
        <span
          key={i}
          className={`block-pip ${i < count ? `filled-${variant}` : ""}`}
        />
      ))}
    </span>
  );
};

export const TopHud: React.FC<TopHudProps> = ({
  match,
  currentPlayer,
  isHost,
  onForceTick,
  onOpenConfig,
  onOpenSandbox,
}) => {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const players = Object.values(match.players);
  const aliveCount = players.filter((p) => p.status === "ALIVE").length;
  const remainingMs = Math.max(0, match.nextTickAt - now);

  return (
    <div className="hud-strip">
      <div className="hud-stat">
        <span className="label-caps">Tick</span>
        <span className="hud-stat-val">#{match.tickCount}</span>
        <span style={{ color: "var(--muted-sage)" }}>
          {formatCountdown(remainingMs)}
        </span>
      </div>

      <div className="hud-stat">
        <span className="label-caps">Alive</span>
        <span className="hud-stat-val">
          {aliveCount}/{players.length}
        </span>
      </div>

      {currentPlayer && (
        <>
          {currentPlayer.isHaunted && (
            <div className="hud-stat orange">
              <GhostBlockIcon size={14} color="var(--signal-orange)" />
              <span>Haunted</span>
            </div>
          )}

          <div className="hud-stat red">
            <HealthBlockIcon size={14} color="var(--alert-red)" />
            {match.config.maxHearts != null && (
              <BlockMeter
                count={currentPlayer.hearts}
                cap={match.config.maxHearts}
                variant="red"
              />
            )}
            <span className="hud-stat-val">{currentPlayer.hearts}</span>
          </div>

          <div className="hud-stat orange">
            <ApBlockIcon size={14} color="var(--signal-orange)" />
            {match.config.maxAp != null && (
              <BlockMeter
                count={currentPlayer.ap}
                cap={match.config.maxAp}
                variant="orange"
              />
            )}
            <span className="hud-stat-val">{currentPlayer.ap} AP</span>
          </div>

          <div className="hud-stat blue">
            <RangeBlockIcon size={14} color="var(--ally-blue)" />
            <span className="label-caps" style={{ color: "var(--ally-blue)" }}>
              Rng
            </span>
            <span className="hud-stat-val">{currentPlayer.range}</span>
          </div>
        </>
      )}

      {onOpenSandbox && match.status === "ACTIVE" && (
        <button
          type="button"
          className="btn"
          style={{ minHeight: 38, padding: "0 12px", fontSize: 13 }}
          onClick={onOpenSandbox}
          title="Open local sandbox of current board"
        >
          <Gamepad2 size={14} />
          <span>Sandbox</span>
        </button>
      )}

      {onOpenConfig && (
        <button
          type="button"
          className="btn"
          style={{ minHeight: 38, padding: "0 12px", fontSize: 13 }}
          onClick={onOpenConfig}
          title="View match configuration"
        >
          <SlidersHorizontal size={14} />
          <span>Config</span>
        </button>
      )}

      {isHost && match.status === "ACTIVE" && (
        <button
          className="btn primary"
          style={{ minHeight: 38, padding: "0 14px", fontSize: 13 }}
          onClick={onForceTick}
          title="Trigger next AP tick immediately"
        >
          <EndTurnBlockIcon size={14} color="var(--field-dark)" />
          <span>Force Tick</span>
        </button>
      )}
    </div>
  );
};
