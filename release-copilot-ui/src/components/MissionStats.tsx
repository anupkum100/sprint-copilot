import { useEffect, useRef, useState } from "react";

/* =========================================================
   Insights shape (only the fields this scoreboard reads)
========================================================= */
interface Insights {
  score?: number;
  deliveryProgress?: number;
  sprintTimeProgress?: number;
  executionGap?: number;
  totalStoryPoints?: number;
  completedStoryPoints?: number;
  pendingStoryPoints?: number;
  blockedStoryPoints?: number;
  blockedSPPercentage?: number;
  totalTickets?: number;
  completedTickets?: number;
  pendingTickets?: number;
  totalSprintDays?: number;
  elapsedSprintDays?: number;
  remainingSprintDays?: number;
  requiredDailyBurn?: number;
}

/* =========================================================
   Count-up hook — animates a number from 0 -> target
========================================================= */
function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0);
  const rafRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    const start = performance.now();
    const animate = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
      setValue(target * eased);
      if (t < 1) rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration]);

  return value;
}

/* =========================================================
   Circular progress ring (SVG)
========================================================= */
function Ring({
  value,
  color,
  size = 66,
  stroke = 6,
}: {
  value: number;
  color: string;
  size?: number;
  stroke?: number;
}) {
  const animated = useCountUp(value);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, animated));
  const offset = circ - (pct / 100) * circ;

  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--track)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ filter: `drop-shadow(0 0 5px ${color})` }}
        />
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "var(--mono)",
          fontWeight: 700,
          fontSize: 15,
          color,
          textShadow: `0 0 8px color-mix(in srgb, ${color} 40%, transparent)`,
        }}
      >
        {Math.round(animated)}%
      </div>
    </div>
  );
}

/* =========================================================
   Animated numeric value
========================================================= */
function CountValue({
  value,
  decimals = 0,
  color,
  size = 22,
}: {
  value: number;
  decimals?: number;
  color: string;
  size?: number;
}) {
  const animated = useCountUp(value);
  return (
    <span className="stat-value" style={{ color, fontSize: size, textShadow: `0 0 8px color-mix(in srgb, ${color} 33%, transparent)` }}>
      {animated.toFixed(decimals)}
    </span>
  );
}

/* =========================================================
   A single stat tile shell
========================================================= */
function Tile({
  label,
  accent,
  children,
}: {
  label: string;
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <div className="stat-tile" style={{ ["--tile-accent" as string]: accent }}>
      <div className="stat-label" style={{ marginBottom: 8 }}>
        {label}
      </div>
      {children}
    </div>
  );
}

/* =========================================================
   MissionStats scoreboard
========================================================= */
export default function MissionStats({ insights }: { insights?: Insights }) {
  const i = insights || {};

  const delivery = i.deliveryProgress ?? 0;
  const timeProgress = i.sprintTimeProgress ?? 0;
  const gap = i.executionGap ?? 0; // time% - delivery%  (>0 = behind)
  const totalSP = i.totalStoryPoints ?? 0;
  const doneSP = i.completedStoryPoints ?? 0;
  const totalTickets = i.totalTickets ?? 0;
  const doneTickets = i.completedTickets ?? 0;
  const blockedPct = i.blockedSPPercentage ?? 0;
  const blockedSP = i.blockedStoryPoints ?? 0;
  const daysLeft = i.remainingSprintDays ?? 0;
  const totalDays = i.totalSprintDays ?? 0;
  const burn = i.requiredDailyBurn ?? 0;

  const ticketPct = totalTickets > 0 ? (doneTickets / totalTickets) * 100 : 0;
  const ahead = gap <= 0;
  const gapColor = ahead ? "var(--good)" : Math.abs(gap) > 20 ? "var(--danger)" : "var(--warn)";
  const deliveryColor = delivery >= 70 ? "var(--good)" : delivery >= 40 ? "var(--warn)" : "var(--danger)";

  return (
    <div className="stat-strip" style={{ marginBottom: 18 }}>
      {/* Delivery progress ring */}
      <Tile label="▸ Delivery" accent={deliveryColor}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Ring value={delivery} color={deliveryColor} />
          <div style={{ textAlign: "left" }}>
            <div className="stat-value" style={{ color: "var(--text-h)", fontSize: 16 }}>
              {Math.round(doneSP)}/{Math.round(totalSP)}
            </div>
            <div style={{ fontSize: 10, color: "var(--text-dim)", letterSpacing: 1 }}>SP SHIPPED</div>
          </div>
        </div>
      </Tile>

      {/* Sprint timeline ring */}
      <Tile label="▸ Timeline" accent="var(--primary)">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Ring value={timeProgress} color="var(--primary)" />
          <div style={{ textAlign: "left" }}>
            <div className="stat-value" style={{ color: "var(--text-h)", fontSize: 16 }}>
              <CountValue value={daysLeft} color="var(--primary)" size={16} />d
            </div>
            <div style={{ fontSize: 10, color: "var(--text-dim)", letterSpacing: 1 }}>
              LEFT / {Math.round(totalDays)}d
            </div>
          </div>
        </div>
      </Tile>

      {/* Execution gap */}
      <Tile label="▸ Execution" accent={gapColor}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
          <CountValue value={Math.abs(gap)} color={gapColor} size={28} />
          <span style={{ fontSize: 12, color: gapColor, fontFamily: "var(--mono)" }}>pts</span>
        </div>
        <div
          style={{
            marginTop: 6,
            display: "inline-block",
            padding: "1px 8px",
            borderRadius: 5,
            fontFamily: "var(--display)",
            fontWeight: 700,
            fontSize: 10,
            letterSpacing: 1,
            color: gapColor,
            border: `1px solid ${gapColor}`,
            background: "var(--badge-bg)",
          }}
        >
          {ahead ? "▲ AHEAD" : "▼ BEHIND"}
        </div>
      </Tile>

      {/* Tickets */}
      <Tile label="▸ Tickets" accent="var(--accent2)">
        <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
          <CountValue value={doneTickets} color="var(--text-h)" size={28} />
          <span style={{ fontSize: 14, color: "var(--text-dim)", fontFamily: "var(--mono)" }}>
            / {Math.round(totalTickets)}
          </span>
        </div>
        <div className="power-bar" style={{ height: 6, marginTop: 8 }}>
          <span
            style={{
              width: `${ticketPct}%`,
              background: "linear-gradient(90deg,var(--accent2),var(--primary))",
              boxShadow: "0 0 8px var(--accent2)",
            }}
          />
        </div>
      </Tile>

      {/* Blocked SP */}
      <Tile label="▸ Blocked" accent="var(--danger)">
        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
          <CountValue value={blockedPct} color="var(--danger)" size={28} />
          <span style={{ fontSize: 14, color: "var(--danger)", fontFamily: "var(--mono)" }}>%</span>
        </div>
        <div style={{ marginTop: 6, fontSize: 11, color: "var(--text-dim)", fontFamily: "var(--mono)" }}>
          {Math.round(blockedSP)} SP locked
        </div>
      </Tile>

      {/* Daily burn rate */}
      <Tile label="▸ Burn Rate" accent="var(--warn)">
        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
          <CountValue value={burn} color="var(--warn)" size={28} />
          <span style={{ fontSize: 12, color: "var(--warn)", fontFamily: "var(--mono)" }}>SP/day</span>
        </div>
        <div style={{ marginTop: 6, fontSize: 11, color: "var(--text-dim)", fontFamily: "var(--mono)" }}>
          to clear backlog
        </div>
      </Tile>
    </div>
  );
}
