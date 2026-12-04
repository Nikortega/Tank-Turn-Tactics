import React, { useState } from "react";
import {
  DEFAULT_ACTION_COSTS,
  MatchState,
  Player,
  PlayerAction,
} from "@ttt/shared";
import { EndTurnBlockIcon, HealthBlockIcon, RangeBlockIcon } from "./TacticalIcons";

interface ActionDockProps {
  state: MatchState;
  actor: Player | null;
  isSubmitting?: boolean;
  isUnknownAp?: boolean;
  isUnknownRange?: boolean;
  onSubmitAction: (action: PlayerAction) => void;
}

type PendingConfirm =
  | { kind: "HEAL" }
  | { kind: "UPGRADE_RANGE" };

export const ActionDock: React.FC<ActionDockProps> = ({
  state,
  actor,
  isSubmitting = false,
  isUnknownAp = false,
  isUnknownRange = false,
  onSubmitAction,
}) => {
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);

  if (!actor || state.status !== "ACTIVE") {
    return (
      <div className="panel">
        <div style={{ fontSize: 13, color: "var(--muted)" }}>
          {state.status === "ENDED"
            ? "Match ended — actions disabled."
            : "Select an active tank to act."}
        </div>
      </div>
    );
  }

  if (actor.status === "DEAD") {
    return (
      <div className="panel">
        <div className="pill red" style={{ marginBottom: 8 }}>
          Eliminated
        </div>
        <div style={{ fontSize: 13, color: "var(--muted)" }}>
          Your tank is down. A living ally within range can revive you by gifting 1 ♥.
        </div>
      </div>
    );
  }

  const costs = state.config.actionCosts ?? DEFAULT_ACTION_COSTS;
  const allowHeal = state.config.allowHeal ?? true;
  const allowUpgradeRange = state.config.allowUpgradeRange ?? true;

  const atMaxHearts =
    state.config.maxHearts != null && actor.hearts >= state.config.maxHearts;
  const atMaxRange =
    state.config.maxRange != null && actor.range >= state.config.maxRange;

  const executeConfirm = () => {
    if (!confirm) return;
    if (confirm.kind === "HEAL") {
      onSubmitAction({ type: "HEAL", actorId: actor.id });
    } else if (confirm.kind === "UPGRADE_RANGE") {
      onSubmitAction({ type: "UPGRADE_RANGE", actorId: actor.id });
    }
    setConfirm(null);
  };

  return (
    <div className="panel">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 10,
        }}
      >
        <span className="section-title">Command Deck</span>
        <span className="label-caps" style={{ fontVariantNumeric: "tabular-nums" }}>
          {isUnknownAp ? "?" : actor.ap} AP / RNG {isUnknownRange ? "?" : actor.range}
        </span>
      </div>

      {(allowHeal || allowUpgradeRange) && (
        <div className="action-grid">
          {allowHeal && (
            <button
              className="btn"
              disabled={actor.ap < costs.heal || atMaxHearts || isSubmitting}
              title={
                atMaxHearts
                  ? "Already at max hearts"
                  : `Add 1 heart for ${costs.heal} AP`
              }
              onClick={() => setConfirm({ kind: "HEAL" })}
            >
              <HealthBlockIcon size={15} />
              {atMaxHearts ? "Max HP" : `Heal (${costs.heal} AP)`}
            </button>
          )}

          {allowUpgradeRange && (
            <button
              className="btn"
              disabled={atMaxRange || actor.ap < costs.upgradeRange || isSubmitting}
              title={
                atMaxRange
                  ? "Already at max range"
                  : `Upgrade range for ${costs.upgradeRange} AP`
              }
              onClick={() => setConfirm({ kind: "UPGRADE_RANGE" })}
            >
              <RangeBlockIcon size={15} />
              {atMaxRange ? "Max Rng" : `Range +1 (${costs.upgradeRange} AP)`}
            </button>
          )}
        </div>
      )}

      {confirm && (
        <div className="confirm-box">
          <div style={{ fontSize: 13, fontWeight: 600 }}>
            {confirm.kind === "HEAL" &&
              `Spend ${costs.heal} AP to repair 1 ♥ (${actor.hearts} → ${actor.hearts + 1} ♥)?`}
            {confirm.kind === "UPGRADE_RANGE" &&
              `Spend ${costs.upgradeRange} AP to upgrade range (${actor.range} → ${actor.range + 1})?`}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="btn primary"
              style={{ flex: 1 }}
              disabled={isSubmitting}
              onClick={executeConfirm}
            >
              <EndTurnBlockIcon size={14} color="var(--field-dark)" />
              {isSubmitting ? "Sending..." : "Confirm"}
            </button>
            <button
              className="btn"
              disabled={isSubmitting}
              onClick={() => setConfirm(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 10, lineHeight: 1.45 }}>
        Click an adjacent tile twice to move ({costs.move} AP). Click any tank in range to Shoot or Give AP.
      </div>
    </div>
  );
};
