import React, { useEffect, useRef, useState } from "react";
import { Check, Crosshair, Ghost, Heart, Minus, Plus, Skull, X, Zap } from "lucide-react";
import {
  Coord,
  DEFAULT_ACTION_COSTS,
  MatchState,
  Player,
  PlayerAction,
  coordKey,
  formatPlayerName,
  getPlayerFlag,
  isWithinRange,
} from "@ttt/shared";
import { FlagIcon } from "./FlagIcon";

interface TacticalGridProps {
  state: MatchState;
  currentPlayerId: string;
  selectedPlayerId: string | null;
  pendingMoveCoord: Coord | null;
  actionMenuPlayerId: string | null;
  validMoveKeys: Set<string>;
  pingedKeys?: Set<string>;
  isSubmitting?: boolean;
  onSelectTile: (coord: Coord) => void;
  onSelectPlayer: (player: Player) => void;
  onCloseActionMenu: () => void;
  onSubmitAction: (action: PlayerAction) => void;
}

export const TacticalGrid: React.FC<TacticalGridProps> = ({
  state,
  currentPlayerId,
  selectedPlayerId,
  pendingMoveCoord,
  actionMenuPlayerId,
  validMoveKeys,
  pingedKeys = new Set(),
  isSubmitting = false,
  onSelectTile,
  onSelectPlayer,
  onCloseActionMenu,
  onSubmitAction,
}) => {
  const { gridWidth, gridHeight } = state.config;
  const gridRef = useRef<HTMLDivElement>(null);
  const [giftApAmount, setGiftApAmount] = useState(1);

  useEffect(() => {
    setGiftApAmount(1);
  }, [actionMenuPlayerId]);

  useEffect(() => {
    if (!actionMenuPlayerId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseActionMenu();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (gridRef.current && !gridRef.current.contains(e.target as Node)) {
        onCloseActionMenu();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [actionMenuPlayerId, onCloseActionMenu]);

  const actor = state.players[currentPlayerId] ?? null;
  const costs = state.config.actionCosts ?? DEFAULT_ACTION_COSTS;
  const allowGiftAp = state.config.allowGiftAp ?? true;
  const allowGiftHeart = state.config.allowGiftHeart ?? true;
  const pendingMoveKey = pendingMoveCoord ? coordKey(pendingMoveCoord) : null;

  // Determine whose range overlay to display (selected tank if allowed, else current player)
  const selectedOwner = selectedPlayerId ? state.players[selectedPlayerId] ?? null : null;
  const canInspectSelectedRange =
    selectedOwner !== null &&
    (selectedOwner.id === currentPlayerId || state.config.showEnemyRange === true);
  const rangeOwner =
    (canInspectSelectedRange ? selectedOwner : null) ??
    actor;

  const isEnemyRange = rangeOwner !== null && rangeOwner.id !== currentPlayerId;

  // Index players by coordinate key for O(1) lookup per cell
  const bodiesDisappear = state.config.bodiesDisappear ?? true;
  const playerByCoord = new Map<string, Player>();
  for (const player of Object.values(state.players)) {
    if (player.status === "DEAD" && bodiesDisappear) {
      continue;
    }
    const key = coordKey(player.position);
    const existing = playerByCoord.get(key);
    if (!existing || (existing.status === "DEAD" && player.status === "ALIVE")) {
      playerByCoord.set(key, player);
    }
  }
  const pickupSet = new Set(state.heartPickups);

  const cells: React.ReactNode[] = [];
  for (let y = 0; y < gridHeight; y++) {
    for (let x = 0; x < gridWidth; x++) {
      const coord = { x, y };
      const key = coordKey(coord);
      const occupant = playerByCoord.get(key);
      const hasPickup = pickupSet.has(key);
      const isValidMove = validMoveKeys.has(key);
      const isPendingMove = pendingMoveKey === key;
      const isPinged = pingedKeys.has(key);
      const isSelected = occupant?.id === selectedPlayerId;

      const showSubmenu =
        Boolean(occupant) &&
        occupant!.id === actionMenuPlayerId &&
        occupant!.id !== currentPlayerId;

      const inTargetRange =
        showSubmenu &&
        state.status === "ACTIVE" &&
        actor !== null &&
        actor.status === "ALIVE" &&
        isWithinRange(actor.position, occupant!.position, actor.range, state.config);

      let inRange = false;
      if (rangeOwner && rangeOwner.status === "ALIVE") {
        inRange = isWithinRange(rangeOwner.position, coord, rangeOwner.range, state.config);
      }

      const classes = [
        "grid-cell",
        (x + y) % 2 === 1 ? "alt" : "",
        inRange ? (isEnemyRange ? "enemy-range" : "in-range") : "",
        isValidMove ? "valid-move" : "",
        isPendingMove ? "pending-move" : "",
        isSelected ? "selected" : "",
        isPinged ? "pinged" : "",
        showSubmenu ? "has-submenu" : "",
      ]
        .filter(Boolean)
        .join(" ");

      const tileTitle = isPendingMove
        ? `(${x}, ${y}) — Click again to confirm move (-${costs.move} AP)`
        : isValidMove
        ? `(${x}, ${y}) — Click to select move`
        : `(${x}, ${y})${occupant ? ` — ${formatPlayerName(occupant)}` : ""}`;

      const clampedApAmount = actor ? Math.max(1, Math.min(actor.ap, giftApAmount)) : 1;
      const canShoot =
        inTargetRange && occupant!.status === "ALIVE" && actor!.ap >= costs.shoot;
      const canGiftAp =
        inTargetRange && allowGiftAp && occupant!.status === "ALIVE" && actor!.ap >= 1;

      const minHeartsForGift = state.config.allowSelfSacrificeGift ? 1 : 2;
      const targetAtMaxHearts =
        occupant?.status === "ALIVE" &&
        state.config.maxHearts !== null &&
        occupant.hearts >= state.config.maxHearts;
      const canGiftHeart =
        inTargetRange &&
        allowGiftHeart &&
        actor!.hearts >= minHeartsForGift &&
        !targetAtMaxHearts;

      const submenuPosClasses = [
        "tank-submenu",
        y < 4 ? "pos-bottom" : "pos-top",
        x < 3 ? "align-left" : x > gridWidth - 4 ? "align-right" : "align-center",
      ].join(" ");

      cells.push(
        <div
          key={key}
          className={classes}
          title={tileTitle}
          onClick={() => {
            if (occupant) {
              onSelectPlayer(occupant);
            } else {
              onSelectTile(coord);
            }
          }}
        >
          {occupant ? (
            <div
              className={[
                "tank-token",
                occupant.status === "DEAD" ? "dead" : "",
                occupant.isHaunted ? "haunted" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {occupant.status === "DEAD" ? (
                <Skull size={14} />
              ) : occupant.isHaunted ? (
                <Ghost size={14} />
              ) : (
                <FlagIcon flag={getPlayerFlag(occupant)} />
              )}
              {occupant.status === "ALIVE" && (
                <>
                  <span className="token-hp">{occupant.hearts}</span>
                  {(occupant.id === currentPlayerId || state.config.showEnemyAp === true) && (
                    <span className="token-ap">{occupant.ap}</span>
                  )}
                </>
              )}
            </div>
          ) : (
            <>
              {hasPickup && <Heart size={16} className="heart-pickup" fill="currentColor" />}
              {isPendingMove && (
                <span className="move-confirm-badge" aria-label="Click again to confirm move">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </>
          )}

          {showSubmenu && occupant && (
            <div
              className={submenuPosClasses}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="tank-submenu-header">
                <div className="tank-submenu-title">
                  <span
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 4,
                      display: "inline-flex",
                      flexShrink: 0,
                      opacity: occupant.status === "DEAD" ? 0.5 : 1,
                    }}
                  >
                    <FlagIcon flag={getPlayerFlag(occupant)} size={16} />
                  </span>
                  <span>{formatPlayerName(occupant)}</span>
                </div>
                <button
                  type="button"
                  className="tank-submenu-close"
                  onClick={onCloseActionMenu}
                  title="Close"
                >
                  <X size={12} />
                </button>
              </div>

              <div className="tank-submenu-meta">
                {occupant.status === "DEAD"
                  ? "Dead Wreckage"
                  : `${occupant.hearts} ♥${
                      state.config.showEnemyAp === true ? ` • ${occupant.ap} AP` : ""
                    }`}
                {!inTargetRange && " • Out of range"}
              </div>

              {inTargetRange && (
                <div className="tank-submenu-actions">
                  {occupant.status === "ALIVE" && (
                    <button
                      type="button"
                      className="btn danger submenu-btn"
                      disabled={!canShoot || isSubmitting}
                      onClick={() => {
                        onSubmitAction({
                          type: "SHOOT",
                          actorId: actor!.id,
                          targetId: occupant.id,
                        });
                        onCloseActionMenu();
                      }}
                    >
                      <Crosshair size={13} />
                      <span>Shoot ({costs.shoot} AP)</span>
                    </button>
                  )}

                  {allowGiftAp && occupant.status === "ALIVE" && (
                    <div className="submenu-ap-row">
                      {actor!.ap > 1 && (
                        <div className="submenu-stepper">
                          <button
                            type="button"
                            className="stepper-btn"
                            disabled={clampedApAmount <= 1 || isSubmitting}
                            onClick={() => setGiftApAmount((v) => Math.max(1, v - 1))}
                            aria-label="Decrease AP"
                          >
                            <Minus size={11} />
                          </button>
                          <span className="stepper-val">{clampedApAmount}</span>
                          <button
                            type="button"
                            className="stepper-btn"
                            disabled={clampedApAmount >= actor!.ap || isSubmitting}
                            onClick={() => setGiftApAmount((v) => Math.min(actor!.ap, v + 1))}
                            aria-label="Increase AP"
                          >
                            <Plus size={11} />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        className="btn submenu-btn"
                        style={{ flex: 1 }}
                        disabled={!canGiftAp || isSubmitting}
                        onClick={() => {
                          onSubmitAction({
                            type: "GIFT_AP",
                            actorId: actor!.id,
                            targetId: occupant.id,
                            amount: clampedApAmount,
                          });
                          onCloseActionMenu();
                        }}
                      >
                        <Zap size={13} />
                        <span>Give {clampedApAmount} AP</span>
                      </button>
                    </div>
                  )}

                  {allowGiftHeart && (
                    <button
                      type="button"
                      className="btn success submenu-btn"
                      disabled={!canGiftHeart || isSubmitting}
                      onClick={() => {
                        onSubmitAction({
                          type: "GIFT_HEART",
                          actorId: actor!.id,
                          targetId: occupant.id,
                        });
                        onCloseActionMenu();
                      }}
                    >
                      <Heart size={13} />
                      <span>{occupant.status === "DEAD" ? "Revive (1 ♥)" : "Gift 1 ♥"}</span>
                    </button>
                  )}

                  {occupant.status === "DEAD" && !allowGiftHeart && (
                    <div style={{ fontSize: 11, color: "var(--muted)", textAlign: "center", padding: "2px 0" }}>
                      No actions available
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      );
    }
  }

  return (
    <div
      ref={gridRef}
      className="tactical-grid"
      style={{
        gridTemplateColumns: `repeat(${gridWidth}, 34px)`,
      }}
    >
      {cells}
    </div>
  );
};
