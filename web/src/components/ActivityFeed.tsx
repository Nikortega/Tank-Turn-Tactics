import React, { useEffect, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { ActionLogEntry, ActivityFeedVisibility, Coord } from "@ttt/shared";
import { db } from "../firebase";

interface ActivityFeedProps {
  matchId: string;
  currentUserId: string;
  visibility?: ActivityFeedVisibility;
  onPingCoords: (coords: Coord[]) => void;
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({
  matchId,
  currentUserId,
  visibility = "NONE",
  onPingCoords,
}) => {
  const [entries, setEntries] = useState<ActionLogEntry[]>([]);

  useEffect(() => {
    if (visibility === "NONE") {
      setEntries([]);
      return;
    }
    const q = query(
      collection(db, "matches", matchId, "actionLog"),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const unsub = onSnapshot(q, (snap) => {
      setEntries(snap.docs.map((d) => d.data() as ActionLogEntry));
    });
    return unsub;
  }, [matchId, visibility]);

  const visibleEntries =
    visibility === "OWN"
      ? entries.filter(
          (e) =>
            e.actorId === currentUserId ||
            e.targetId === currentUserId ||
            e.type === "TICK" ||
            e.type === "MATCH_ENDED"
        )
      : entries;

  if (visibility === "NONE") {
    return null;
  }

  return (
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
          Activity Feed ({visibleEntries.length})
        </strong>
        <span style={{ fontSize: 11, color: "var(--muted)" }}>
          {visibility === "OWN" ? "Own Only" : "Global"}
        </span>
      </div>

      <div className="log-list">
        {visibleEntries.length === 0 ? (
          <div style={{ fontSize: 12, color: "var(--muted)" }}>
            No actions logged yet.
          </div>
        ) : (
          visibleEntries.map((entry) => (
            <div
              key={entry.id}
              className={`log-item ${entry.type}`}
              title={entry.coords?.length ? "Click to highlight on board" : undefined}
              onClick={() => {
                if (entry.coords && entry.coords.length > 0) {
                  onPingCoords(entry.coords);
                }
              }}
            >
              <div>{entry.summary}</div>
              <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 2 }}>
                {new Date(entry.createdAt).toLocaleTimeString()}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
