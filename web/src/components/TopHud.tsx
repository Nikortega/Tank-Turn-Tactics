import React, { useEffect, useState } from "react";
import { Clock, Ghost, Heart, Radar, Users, Zap } from "lucide-react";
import { MatchState, Player } from "@ttt/shared";

interface TopHudProps {
  match: MatchState;
  currentPlayer: Player | null;
  isHost: boolean;
  onForceTick: () => void;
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

export const TopHud: React.FC<TopHudProps> = ({
  match,
  currentPlayer,
  isHost,
  onForceTick,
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
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
      <span className="pill">
        <Clock size={13} /> Tick #{match.tickCount} ({formatCountdown(remainingMs)})
      </span>
      <span className="pill">
        <Users size={13} /> {aliveCount}/{players.length} Alive
      </span>
      {currentPlayer && (
        <>
          {currentPlayer.isHaunted && (
            <span className="pill purple">
              <Ghost size={13} /> Haunted
            </span>
          )}
          <span className="pill red">
            <Heart size={13} /> {currentPlayer.hearts}
          </span>
          <span className="pill gold">
            <Zap size={13} /> {currentPlayer.ap} AP
          </span>
          <span className="pill cyan">
            <Radar size={13} /> Range {currentPlayer.range}
          </span>
        </>
      )}
      {isHost && match.status === "ACTIVE" && (
        <button className="btn" onClick={onForceTick} title="Trigger next AP tick immediately">
          <Zap size={13} /> Force Tick
        </button>
      )}
    </div>
  );
};
