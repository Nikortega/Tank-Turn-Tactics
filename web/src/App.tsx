import React, { useEffect, useState } from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
import { AuthGate } from "./components/AuthGate";
import { LobbyPage } from "./pages/LobbyPage";
import { MatchRoomPage } from "./pages/MatchRoomPage";
import { SandboxPage } from "./pages/SandboxPage";

function getHashRoute(): { view: "LOBBY" | "MATCH" | "SANDBOX"; matchId?: string } {
  const hash = window.location.hash;
  if (hash === "#/sandbox") return { view: "SANDBOX" };
  const match = hash.match(/^#\/match\/([^/]+)$/);
  if (match) return { view: "MATCH", matchId: match[1] };
  return { view: "LOBBY" };
}

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [route, setRoute] = useState(getHashRoute);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return unsub;
  }, []);

  useEffect(() => {
    const onHashChange = () => setRoute(getHashRoute());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const navigate = (hash: string) => {
    window.location.hash = hash;
  };

  if (route.view === "SANDBOX") {
    return <SandboxPage onBack={() => navigate("#/")} backLabel="Lobby" />;
  }

  if (user === undefined) {
    return (
      <div className="app-shell" style={{ alignItems: "center", justifyContent: "center" }}>
        <div className="pill">Connecting...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onOpenSandbox={() => navigate("#/sandbox")} />;
  }

  if (route.view === "MATCH" && route.matchId) {
    return (
      <MatchRoomPage
        matchId={route.matchId}
        user={user}
        onBackToLobby={() => navigate("#/")}
      />
    );
  }

  return (
    <LobbyPage
      user={user}
      onOpenMatch={(id) => navigate(`#/match/${id}`)}
      onOpenSandbox={() => navigate("#/sandbox")}
    />
  );
};

export default App;
