import React, { useEffect, useState } from "react";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { JuryVoteVisibility, MatchState, formatPlayerName } from "@ttt/shared";
import { db } from "../firebase";
import { castJuryVote } from "../services/matchService";
import { GhostBlockIcon, VoteBlockIcon } from "./TacticalIcons";

interface JuryPanelProps {
  match: MatchState;
  voterId: string;
  canVote?: boolean;
}

export const JuryPanel: React.FC<JuryPanelProps> = ({
  match,
  voterId,
  canVote = true,
}) => {
  const [votedTargetId, setVotedTargetId] = useState<string | null>(null);
  const [allVotes, setAllVotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const juryType = match.config.juryType ?? "HAUNT";
  const visibility: JuryVoteVisibility =
    juryType === "LOBBY"
      ? (match.config.juryVoteVisibility ?? "WHO_VOTED_WHO")
      : "NONE";

  useEffect(() => {
    if (visibility === "NONE") {
      setAllVotes({});
      if (!canVote) {
        setVotedTargetId(null);
        return;
      }
      const unsub = onSnapshot(
        doc(db, "matches", match.matchId, "juryVotes", voterId),
        (snap) => {
          setVotedTargetId(snap.exists() ? (snap.data().targetId as string) : null);
        }
      );
      return unsub;
    }

    const unsub = onSnapshot(
      collection(db, "matches", match.matchId, "juryVotes"),
      (snap) => {
        const next: Record<string, string> = {};
        for (const d of snap.docs) {
          const targetId = d.data().targetId as string | undefined;
          if (targetId) next[d.id] = targetId;
        }
        setAllVotes(next);
        setVotedTargetId(next[voterId] ?? null);
      }
    );
    return unsub;
  }, [match.matchId, voterId, visibility, canVote]);

  const livingTargets = Object.values(match.players).filter(
    (p) => p.status === "ALIVE"
  );

  const handleVote = async (targetId: string) => {
    setBusy(true);
    try {
      await castJuryVote(match.matchId, voterId, targetId);
    } finally {
      setBusy(false);
    }
  };

  const votesPerAp = Math.max(1, Math.floor(match.config.lobbyJuryVotesPerAp ?? 3));
  const minThreshold = Math.max(1, Math.floor(match.config.lobbyJuryMinApThreshold ?? 1));

  // Build per-target vote tally from dead jurors when visibility != NONE
  const votersByTarget: Record<string, string[]> = {};
  if (visibility !== "NONE") {
    for (const [jId, targetId] of Object.entries(allVotes)) {
      const juror = match.players[jId];
      if (juror?.status === "DEAD") {
        if (!votersByTarget[targetId]) votersByTarget[targetId] = [];
        votersByTarget[targetId].push(formatPlayerName(juror));
      }
    }
  }

  return (
    <div
      className="panel"
      style={{
        borderColor: "var(--signal-orange)",
        borderWidth: 2,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 8,
        }}
      >
        {juryType === "LOBBY" ? (
          <VoteBlockIcon size={16} color="var(--signal-orange)" />
        ) : (
          <GhostBlockIcon size={16} color="var(--signal-orange)" />
        )}
        <span className="section-title">
          {juryType === "LOBBY"
            ? "Lobby Jury — Bonus AP"
            : "Haunt Jury — Haunt Vote"}
        </span>
      </div>

      <p style={{ margin: "0 0 10px", fontSize: 12, color: "var(--muted)" }}>
        {juryType === "LOBBY"
          ? `Vote for a living player. Every ${votesPerAp} vote${votesPerAp === 1 ? "" : "s"} awards +1 bonus AP on the next tick (min ${minThreshold} AP).`
          : "Vote for a living player. The top-voted target is haunted on the next tick and receives 0 AP."}
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {livingTargets.map((target) => {
          const isVoted = votedTargetId === target.id;
          const voterNames = votersByTarget[target.id] ?? [];
          const voteCount = voterNames.length;
          return (
            <div
              key={target.id}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
                padding: "6px 8px",
                borderRadius: 6,
                background: "var(--field-dark)",
                border: "1px solid var(--grid-green)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 600 }}>
                  {formatPlayerName(target)}{" "}
                  <span style={{ fontSize: 11, color: "var(--muted)" }}>
                    ({target.hearts} ♥)
                  </span>
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {visibility !== "NONE" && (
                    <span className="pill gold" style={{ fontSize: 11 }}>
                      {voteCount} {voteCount === 1 ? "vote" : "votes"}
                    </span>
                  )}
                  {canVote && (
                    <button
                      className={`btn ${isVoted ? "primary" : ""}`}
                      disabled={busy}
                      onClick={() => void handleVote(target.id)}
                    >
                      {isVoted ? "Voted" : juryType === "LOBBY" ? "Support" : "Haunt"}
                    </button>
                  )}
                </div>
              </div>
              {visibility === "WHO_VOTED_WHO" && voterNames.length > 0 && (
                <div style={{ fontSize: 11, color: "var(--muted)" }}>
                  Voted by: {voterNames.join(", ")}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
