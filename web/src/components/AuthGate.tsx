import React, { useState } from "react";
import { User, LogIn, UserPlus, Gamepad2 } from "lucide-react";
import {
  createUserWithEmailAndPassword,
  signInAnonymously,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { auth } from "../firebase";
import { ApBlockIcon, BrandLogoSvg } from "./TacticalIcons";

interface AuthGateProps {
  onOpenSandbox: () => void;
}

function usernameToEmail(username: string): string {
  const slug = username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");
  return `${slug}@ttt.local`;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onOpenSandbox }) => {
  const [mode, setMode] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = username.trim();
    if (cleanName.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setBusy(true);
    setError(null);
    const email = usernameToEmail(cleanName);

    try {
      if (mode === "REGISTER") {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(cred.user, { displayName: cleanName });
      } else {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        if (!cred.user.displayName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Authentication failed.";
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = async () => {
    setBusy(true);
    setError(null);
    try {
      const cred = await signInAnonymously(auth);
      const guestName = username.trim() || `Tank-${cred.user.uid.slice(0, 4).toUpperCase()}`;
      await updateProfile(cred.user, { displayName: guestName });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Guest sign-in failed.";
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="app-shell"
      style={{ alignItems: "center", justifyContent: "center", padding: 20 }}
    >
      <div className="panel" style={{ width: "100%", maxWidth: 400, padding: 24 }}>
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{ display: "inline-flex", marginBottom: 12 }}>
            <BrandLogoSvg size={56} />
          </div>
          <h1 style={{ margin: 0, fontSize: 24, lineHeight: "28px", letterSpacing: "0.04em" }}>
            TANK TURN TACTICS
          </h1>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--muted-sage)" }}>
            Sign in with a name & password or jump in as a guest.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          <button
            type="button"
            className={`btn ${mode === "LOGIN" ? "primary" : ""}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode("LOGIN");
              setError(null);
            }}
          >
            <LogIn size={14} /> Sign In
          </button>
          <button
            type="button"
            className={`btn ${mode === "REGISTER" ? "primary" : ""}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode("REGISTER");
              setError(null);
            }}
          >
            <UserPlus size={14} /> Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ color: "var(--muted)" }}>Player Name</span>
            <input
              type="text"
              placeholder="e.g. Alice"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={busy}
              style={{
                padding: "9px 12px",
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--bg)",
                color: "var(--text)",
              }}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ color: "var(--muted)" }}>Password (min 6 chars)</span>
            <input
              type="password"
              placeholder="••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={busy}
              style={{
                padding: "9px 12px",
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--bg)",
                color: "var(--text)",
              }}
            />
          </label>

          {error && (
            <div className="pill red" style={{ fontSize: 12, borderRadius: 8, padding: "6px 10px" }}>
              {error}
            </div>
          )}

          <button type="submit" className="btn primary" disabled={busy} style={{ padding: "10px 14px" }}>
            <User size={15} />
            {busy ? "Connecting..." : mode === "LOGIN" ? "Sign In" : "Create & Play"}
          </button>
        </form>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            marginTop: 16,
            paddingTop: 16,
            borderTop: "1px solid var(--border)",
          }}
        >
          <button type="button" className="btn" disabled={busy} onClick={handleGuest}>
            <ApBlockIcon size={15} /> Quick Guest Sign-In
          </button>
          <button type="button" className="btn" onClick={onOpenSandbox}>
            <Gamepad2 size={15} /> Open Local Sandbox (Offline)
          </button>
        </div>
      </div>
    </div>
  );
};
