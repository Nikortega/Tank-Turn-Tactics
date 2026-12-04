import React, { useEffect } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import {
  CLASSIC_TICK_INTERVAL_MS,
  DEFAULT_ACTION_COSTS,
  MatchConfig,
} from "@ttt/shared";
import { utcMinuteOfDayToLocalTime } from "../services/lobbyService";

function formatTickInterval(ms: number): string {
  if (ms >= 3_600_000 && ms % 3_600_000 === 0) {
    return `${ms / 3_600_000}h`;
  }
  if (ms >= 60_000 && ms % 60_000 === 0) {
    return `${ms / 60_000}m`;
  }
  if (ms >= 1000) {
    return `${Math.round(ms / 1000)}s`;
  }
  return `${ms}ms`;
}

export const GameConfigSummary: React.FC<{ config: MatchConfig }> = ({ config }) => {
  const costs = config.actionCosts ?? DEFAULT_ACTION_COSTS;
  const heartEvery =
    config.heartSpawnEveryTicks ?? (config.enableHeartSpawns ? 1 : 0);
  const feedVis = config.activityFeedVisibility ?? "NONE";
  const shape = config.rangeShape ?? "CIRCULAR";
  const juryType = config.juryType ?? "HAUNT";
  const votesPerAp = config.lobbyJuryVotesPerAp ?? 3;
  const minThreshold = config.lobbyJuryMinApThreshold ?? 1;
  const juryVis = config.juryVoteVisibility ?? "WHO_VOTED_WHO";

  const rows: Array<[string, string]> = [
    ["Grid Size", `${config.gridWidth}×${config.gridHeight}`],
    ["Tick Interval", formatTickInterval(config.tickIntervalMs)],
    ...(config.tickIntervalMs === CLASSIC_TICK_INTERVAL_MS
      ? [
          [
            "Daily Tick Time",
            config.tickMinuteOfDayUtc != null
              ? `${utcMinuteOfDayToLocalTime(config.tickMinuteOfDayUtc).label} (Local)`
              : "24h from start",
          ] as [string, string],
        ]
      : []),
    ["Starting HP / AP", `${config.startingHearts} HP / ${config.startingAp} AP`],
    ["Diagonal Movement", config.allowDiagonals ? "Allowed" : "Disabled"],
    [
      "Range Shape",
      shape === "CIRCULAR"
        ? "Circular (Radius)"
        : shape === "SQUARE"
        ? "Square (2×Range + 1)"
        : "Simple (Diagonals)",
    ],
    ["Starting Range", `${config.startingRange}`],
    [
      "Max Range / HP / AP",
      `${config.maxRange ?? "∞"} / ${config.maxHearts ?? "∞"} / ${config.maxAp ?? "∞"}`,
    ],
    ["See Others' Range", config.showEnemyRange ? "Visible" : "Hidden"],
    ["See Others' AP", config.showEnemyAp ? "Visible" : "Hidden"],
    ["Bodies Disappear", (config.bodiesDisappear ?? true) ? "Enabled" : "Disabled"],
    ["Heart Spawn", heartEvery > 0 ? `Every ${heartEvery} tick(s)` : "Off"],
    [
      "Activity Feed",
      feedVis === "NONE" ? "Hidden" : feedVis === "OWN" ? "Own Only" : "Global",
    ],
    [
      "Jury System",
      juryType === "LOBBY"
        ? `Lobby (${votesPerAp} votes/AP, min ${minThreshold})`
        : "Haunt Jury",
    ],
    ...(juryType === "LOBBY"
      ? [
          [
            "Jury Vote Visibility",
            juryVis === "WHO_VOTED_WHO"
              ? "Who Voted Who"
              : juryVis === "COUNTS_ONLY"
              ? "Vote Counts Only"
              : "Hidden",
          ] as [string, string],
        ]
      : []),
    ["Move / Shoot Cost", `${costs.move} AP / ${costs.shoot} AP`],
    ["Heal", (config.allowHeal ?? true) ? `${costs.heal} AP` : "Disabled"],
    [
      "Range +1",
      (config.allowUpgradeRange ?? true) ? `${costs.upgradeRange} AP` : "Disabled",
    ],
    ["Gift AP", (config.allowGiftAp ?? true) ? "Enabled" : "Disabled"],
    ["Gift Life / Revive", (config.allowGiftHeart ?? true) ? "Enabled" : "Disabled"],
    ["Loot AP on Kill", config.lootApOnKill ? "Enabled" : "Disabled"],
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12 }}>
      {rows.map(([label, value]) => (
        <div
          key={label}
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            padding: "4px 0",
            borderBottom: "1px solid rgba(38, 50, 72, 0.5)",
          }}
        >
          <span style={{ color: "var(--muted)" }}>{label}</span>
          <strong style={{ color: "var(--text)", textAlign: "right" }}>{value}</strong>
        </div>
      ))}
    </div>
  );
};

interface GameConfigModalProps {
  config: MatchConfig;
  onClose: () => void;
}

export const GameConfigModal: React.FC<GameConfigModalProps> = ({
  config,
  onClose,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div className="modal-scrim" onClick={onClose}>
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-config-modal-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxHeight: "85vh",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <SlidersHorizontal size={16} color="var(--signal-orange)" />
            <h2 id="game-config-modal-title" style={{ fontSize: 16, lineHeight: "20px" }}>
              Match Config
            </h2>
          </div>
          <button
            type="button"
            className="btn"
            onClick={onClose}
            aria-label="Close config"
            style={{ minHeight: 32, padding: "0 10px", fontSize: 12 }}
          >
            <X size={14} />
            <span>Close</span>
          </button>
        </div>

        <div style={{ overflowY: "auto", paddingRight: 4 }}>
          <GameConfigSummary config={config} />
        </div>
      </div>
    </div>
  );
};
