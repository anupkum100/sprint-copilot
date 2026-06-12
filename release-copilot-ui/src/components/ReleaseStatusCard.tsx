interface ReleaseInsights {
  sprint?: string;
  status?: string;
  score?: number;
  sprintStartDate?: string;
  sprintEndDate?: string;
}

export default function ReleaseStatusCard({ insights }: { insights?: ReleaseInsights }) {
  const { sprint, status, score, sprintStartDate, sprintEndDate } = insights || {};
  const sprintStart = sprintStartDate ? new Date(sprintStartDate).toLocaleDateString() : "—";
  const sprintEnd = sprintEndDate ? new Date(sprintEndDate).toLocaleDateString() : "—";

  // Map sprint status -> indicator state
  const stateMap: Record<string, { label: string; color: string }> = {
    Ready: { label: "● READY", color: "var(--good)" },
    Risk: { label: "▲ AT RISK", color: "var(--warn)" },
    "Not Ready": { label: "✖ NOT READY", color: "var(--danger)" },
  };
  const consoleState = stateMap[status ?? ""] || { label: "◌ NO DATA", color: "var(--primary)" };
  const pct = Math.max(0, Math.min(100, score || 0));

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "6px 14px",
        borderRadius: 12,
        border: "1px solid var(--panel-border)",
        background: "color-mix(in srgb, var(--primary) 6%, transparent)",
        boxShadow: "0 0 14px var(--panel-glow)",
        fontFamily: "var(--hud)",
        color: "var(--text-h)",
        minWidth: 260,
      }}
    >
      {/* Mission title + timeline */}
      <div style={{ textAlign: "left" }}>
        <p style={{ fontSize: 11, letterSpacing: 2, color: "var(--text-dim)", textTransform: "uppercase", marginBottom: 2 }}>
          ▸ Sprint
        </p>
        <p style={{
          fontFamily: "var(--display)",
          fontWeight: 700,
          fontSize: 14,
          letterSpacing: 1,
          color: "var(--text-h)",
          textShadow: "0 0 8px var(--panel-glow)",
          marginBottom: 2,
          maxWidth: 180,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}>
          {sprint || "—"}
        </p>
        <p style={{ fontSize: 12, color: "var(--text)", fontFamily: "var(--mono)" }}>
          {sprintStart} → {sprintEnd}
        </p>
      </div>

      {/* Power / health bar with score */}
      <div style={{ minWidth: 120 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
          <span style={{ fontSize: 10, letterSpacing: 1.5, color: "var(--text-dim)", textTransform: "uppercase" }}>Progress</span>
          <span style={{ fontSize: 12, fontWeight: 700, fontFamily: "var(--mono)", color: consoleState.color }}>{pct}%</span>
        </div>
        <div className="power-bar">
          <span
            style={{
              width: `${pct}%`,
              background: `linear-gradient(90deg, ${consoleState.color}, var(--primary))`,
              boxShadow: `0 0 10px ${consoleState.color}`,
            }}
          />
        </div>
        <div
          style={{
            marginTop: 6,
            display: "inline-block",
            padding: "2px 10px",
            borderRadius: 6,
            fontFamily: "var(--display)",
            fontWeight: 700,
            fontSize: 11,
            letterSpacing: 1,
            color: consoleState.color,
            border: `1px solid ${consoleState.color}`,
            background: "var(--badge-bg)",
            animation: "badgePulse 2s infinite",
          }}
        >
          {consoleState.label}
        </div>
      </div>
    </div>
  );
}