import React from "react";
import { MatchState, formatPlayerName } from "@ttt/shared";
import { EndTurnBlockIcon, TrophyBlockIcon } from "./TacticalIcons";

interface VictoryOverlayProps {
  match: MatchState;
  onInspectBoard: () => void;
  onBackToLobby: () => void;
}

export const VictoryOverlay: React.FC<VictoryOverlayProps> = ({
  match,
  onInspectBoard,
  onBackToLobby,
}) => {
  const winner = match.winnerId ? match.players[match.winnerId] : null;
  const totalPlayers = Object.keys(match.players).length;

  return (
    <div className="modal-scrim">
      <div
        className="modal-box"
        style={{
          textAlign: "center",
          borderColor: "var(--signal-orange)",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            padding: 12,
            background: "var(--field-dark)",
            border: "2px solid var(--signal-orange)",
            marginBottom: 16,
          }}
        >
          <TrophyBlockIcon size={28} color="var(--signal-orange)" />
        </div>

        <h2 style={{ margin: "0 0 8px", fontSize: 24, lineHeight: "28px" }}>
          {winner ? `${formatPlayerName(winner)} Wins` : "Match Draw"}
        </h2>
        <p style={{ margin: "0 0 24px", fontSize: 14, color: "var(--muted-sage)" }}>
          Last tank standing out of {totalPlayers} units after {match.tickCount} ticks.
        </p>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button className="btn" style={{ flex: 1 }} onClick={onInspectBoard}>
            Inspect Board
          </button>
          <button className="btn primary" style={{ flex: 1 }} onClick={onBackToLobby}>
            <EndTurnBlockIcon size={14} color="var(--field-dark)" />
            <span>Lobby</span>
          </button>
        </div>
      </div>
    </div>
  );
};
