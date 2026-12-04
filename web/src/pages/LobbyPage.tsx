import React, { useEffect, useState } from "react";
import { User, signOut, updateProfile } from "firebase/auth";
import { Check, Gamepad2, LogOut, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { auth } from "../firebase";
import { BrandLogoSvg } from "../components/TacticalIcons";
import {
  MATCH_PRESETS,
  MatchSummary,
  createMatch,
  deleteMatch,
  joinMatch,
  localHourToUtcMinuteOfDay,
  subscribeMatches,
} from "../services/lobbyService";

interface LobbyPageProps {
  user: User;
  onOpenMatch: (matchId: string) => void;
  onOpenSandbox: () => void;
}

export const LobbyPage: React.FC<LobbyPageProps> = ({
  user,
  onOpenMatch,
  onOpenSandbox,
}) => {
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [matchName, setMatchName] = useState("");
  const [presetKey, setPresetKey] = useState<string>("BLITZ");
  const [classicTickHour, setClassicTickHour] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState(
    user.displayName?.trim() || `Tank-${user.uid.slice(0, 4).toUpperCase()}`
  );
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");

  useEffect(() => {
    setDisplayName(user.displayName?.trim() || `Tank-${user.uid.slice(0, 4).toUpperCase()}`);
  }, [user.uid, user.displayName]);

  useEffect(() => {
    const unsub = subscribeMatches(setMatches);
    return unsub;
  }, []);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameDraft.trim();
    if (clean.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updateProfile(user, { displayName: clean });
      setDisplayName(clean);
      setEditingName(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update name.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const preset = MATCH_PRESETS[presetKey] ?? MATCH_PRESETS.CLASSIC;
      const config =
        presetKey === "CLASSIC" && classicTickHour !== ""
          ? {
              ...preset.config,
              tickMinuteOfDayUtc: localHourToUtcMinuteOfDay(Number(classicTickHour)),
            }
          : preset.config;
      const id = await createMatch(matchName, config, user);
      setMatchName("");
      onOpenMatch(id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create match.");
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (m: MatchSummary) => {
    setBusy(true);
    setError(null);
    try {
      if (m.status === "LOBBY") {
        await joinMatch(m.matchId, user);
      }
      onOpenMatch(m.matchId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to join match.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (matchId: string) => {
    setBusy(true);
    setError(null);
    try {
      await deleteMatch(matchId);
      setConfirmDeleteId(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to erase match.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <BrandLogoSvg size={32} />
          <span>TANK TURN TACTICS</span>
          <span className="pill green">Online</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          {user.isAnonymous && editingName ? (
            <form
              onSubmit={handleSaveName}
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setEditingName(false);
                }}
                maxLength={24}
                autoFocus
                disabled={busy}
                aria-label="Guest name"
                style={{
                  width: 130,
                  padding: "4px 8px",
                  borderRadius: 6,
                  border: "1px solid var(--cyan)",
                  background: "var(--bg)",
                  color: "var(--text)",
                  fontSize: 12,
                }}
              />
              <button
                type="submit"
                className="btn primary"
                disabled={busy}
                title="Save name"
                style={{ minHeight: 28, padding: "0 8px" }}
              >
                <Check size={13} />
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy}
                title="Cancel"
                onClick={() => setEditingName(false)}
                style={{ minHeight: 28, padding: "0 8px" }}
              >
                <X size={13} />
              </button>
            </form>
          ) : (
            <span
              className="pill"
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <span>{displayName}</span>
              {user.isAnonymous && (
                <button
                  type="button"
                  title="Change guest name"
                  aria-label="Change guest name"
                  disabled={busy}
                  onClick={() => {
                    setNameDraft(displayName);
                    setEditingName(true);
                    setError(null);
                  }}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "var(--muted)",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  <Pencil size={12} />
                </button>
              )}
            </span>
          )}
          <button className="btn" onClick={onOpenSandbox}>
            <Gamepad2 size={14} /> Sandbox
          </button>
          <button className="btn" onClick={() => signOut(auth)}>
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </header>

      <main className="main-layout">
        <section className="panel">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 14,
            }}
          >
            <h2 style={{ margin: 0, fontSize: 16 }}>Matches</h2>
            <span style={{ fontSize: 12, color: "var(--muted)" }}>
              {matches.length} total
            </span>
          </div>

          {error && (
            <div className="pill red" style={{ marginBottom: 12 }}>
              {error}
            </div>
          )}

          {matches.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--muted)", padding: "20px 0" }}>
              No matches yet. Create one on the right and share the link with your friends!
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {matches.map((m) => (
                <div
                  key={m.matchId}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: 12,
                    borderRadius: 8,
                    background: "var(--surface-2)",
                    border: "1px solid var(--border)",
                    gap: 12,
                  }}
                >
                  <div style={{ minWidth: 0, flex: "1 1 160px" }}>
                    <div style={{ fontWeight: 600, fontSize: 14, overflowWrap: "anywhere" }}>{m.name}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
                      {m.config.gridWidth}×{m.config.gridHeight} • Tick #{m.tickCount}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span
                      className={`pill ${
                        m.status === "LOBBY"
                          ? "cyan"
                          : m.status === "ACTIVE"
                          ? "green"
                          : "gold"
                      }`}
                    >
                      {m.status}
                    </span>
                    <button
                      className="btn primary"
                      disabled={busy}
                      onClick={() => handleJoin(m)}
                    >
                      <Users size={14} />
                      {m.status === "LOBBY" ? "Join / Open" : "Open"}
                    </button>
                    {m.hostId === user.uid && (
                      confirmDeleteId === m.matchId ? (
                        <div style={{ display: "flex", gap: 4 }}>
                          <button
                            className="btn danger"
                            disabled={busy}
                            onClick={() => void handleDelete(m.matchId)}
                          >
                            Erase?
                          </button>
                          <button
                            className="btn"
                            disabled={busy}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          className="btn danger"
                          disabled={busy}
                          title="Erase game"
                          onClick={() => setConfirmDeleteId(m.matchId)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="sidebar">
          <div className="panel">
            <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Create Match</h2>
            <form
              onSubmit={handleCreate}
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
            >
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ color: "var(--muted)" }}>Match Name</span>
                <input
                  type="text"
                  placeholder="e.g. Friday Night Skirmish"
                  value={matchName}
                  onChange={(e) => setMatchName(e.target.value)}
                  disabled={busy}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    background: "var(--bg)",
                    color: "var(--text)",
                  }}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ color: "var(--muted)" }}>Speed Preset</span>
                <select
                  value={presetKey}
                  onChange={(e) => setPresetKey(e.target.value)}
                  disabled={busy}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    background: "var(--bg)",
                    color: "var(--text)",
                  }}
                >
                  {Object.entries(MATCH_PRESETS).map(([k, p]) => (
                    <option key={k} value={k}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>

              {presetKey === "CLASSIC" && (
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                  <span style={{ color: "var(--muted)" }}>Daily Tick Hour (Local)</span>
                  <select
                    value={classicTickHour}
                    onChange={(e) => setClassicTickHour(e.target.value)}
                    disabled={busy}
                    style={{
                      padding: "8px 10px",
                      borderRadius: 8,
                      border: "1px solid var(--border)",
                      background: "var(--bg)",
                      color: "var(--text)",
                    }}
                  >
                    <option value="">Same time as match start (24h)</option>
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={String(h)}>
                        {String(h).padStart(2, "0")}:00
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <button type="submit" className="btn primary" disabled={busy}>
                <Plus size={15} /> Create Match
              </button>
            </form>
          </div>
        </aside>
      </main>
    </div>
  );
};
