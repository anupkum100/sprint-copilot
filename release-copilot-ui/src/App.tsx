import { useState } from "react";
import Dashboard from "./pages/Dashboard";
import ProfessionalismAssessment from "./pages/ProfessionalismAssessment";

type View = "dashboard" | "professionalism";

function App() {
  const [view, setView] = useState<View>("dashboard");

  const navBtn = (active: boolean): React.CSSProperties => ({
    border: 0,
    borderRadius: 6,
    padding: "6px 12px",
    fontWeight: 500,
    fontSize: 13,
    fontFamily: "inherit",
    cursor: "pointer",
    background: active ? "var(--primary)" : "transparent",
    color: active ? "var(--on-accent)" : "var(--text-dim)",
    transition: "background 0.15s ease, color 0.15s ease",
  });

  return (
    <>
      <nav
        style={{
          flexShrink: 0,
          alignSelf: "center",
          display: "flex",
          gap: 4,
          padding: 4,
          margin: "12px 0 0",
          borderRadius: 10,
          background: "var(--panel-bg)",
          border: "1px solid var(--panel-border)",
        }}
      >
        <button style={navBtn(view === "dashboard")} onClick={() => setView("dashboard")}>
          Dashboard
        </button>
        <button
          style={navBtn(view === "professionalism")}
          onClick={() => setView("professionalism")}
        >
          Professionalism 1:1
        </button>
      </nav>

      {view === "dashboard" ? <Dashboard /> : <ProfessionalismAssessment />}
    </>
  );
}

export default App;