import React from "react";
import { Trophy, Eye, ArrowLeft } from "lucide-react";
import { MatchState, formatPlayerName } from "@ttt/shared";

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
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(11, 15, 23, 0.82)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        zIndex: 50,
      }}
    >
      <div
        className="panel"
        style={{
          maxWidth: 420,
          width: "100%",
          padding: 24,
          textAlign: "center",
          borderColor: "var(--gold)",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            padding: 12,
            borderRadius: "50%",
            background: "rgba(245, 158, 11, 0.15)",
            color: "var(--gold)",
            marginBottom: 12,
          }}
        >
          <Trophy size={32} />
        </div>

        <h2 style={{ margin: "0 0 6px", fontSize: 22 }}>
          {winner ? `${formatPlayerName(winner)} Wins!` : "Match Ended in a Draw"}
        </h2>
        <p style={{ margin: "0 0 18px", fontSize: 13, color: "var(--muted)" }}>
          Last tank standing out of {totalPlayers} players after {match.tickCount} ticks.
        </p>

        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onInspectBoard}>
            <Eye size={15} /> Inspect Board
          </button>
          <button className="btn primary" style={{ flex: 1 }} onClick={onBackToLobby}>
            <ArrowLeft size={15} /> Back to Lobby
          </button>
        </div>
      </div>
    </div>
  );
};
