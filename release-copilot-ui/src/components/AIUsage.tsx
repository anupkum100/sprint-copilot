import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  fetchAIUsage,
  fetchAIUsageHistory,
  type AIUsageData,
  type AIUsageTopResource,
  type AIUsageHistory,
  type AIUsageSprint,
} from "../services/api";

/* =========================================================
   AI Usage & Time Saved
   All values come STRICTLY from developer-supplied Jira fields:
   - AI Empowered (Yes/No)
   - AI Saved SP
   - Story Points
   - FRAML Original Story Point
   Story points are man-hours, so Hours Saved == SP Saved.

   Design notes:
   - Compact spacing/typography (nothing oversized).
   - Cohesive palette: cyan (primary), green (positive), blue & purple
     (secondary). No rainbow, no heavy glows.
   - NO text truncation anywhere — names and labels wrap in full.
========================================================= */

/* Cohesive accent palette (kept intentionally small) */
const C = {
  primary: "var(--neon-cyan)",
  green: "var(--neon-green)",
  blue: "var(--neon-blue)",
  purple: "var(--neon-purple)",
};

type Column = { label: string; value: number; sub?: string };

/* ---------- Info icon with hover popover (methodology) ---------- */
function InfoIcon({ methodology }: { methodology?: Record<string, string> }) {
  const [open, setOpen] = useState(false);

  const rows: [string, string][] = [
    ["Hours Saved", methodology?.hoursSaved || "Equal to AI Saved SP (1 SP = 1 man-hour)."],
    ["AI Empowered", methodology?.aiEmpowered || "Jira field 'AI Empowered = Yes'."],
    ["AI Saved SP", methodology?.aiSavedSP || "Jira field 'AI Saved SP'."],
    ["Original SP", methodology?.originalSP || "Jira field 'FRAML Original Story Point'."],
    ["AI Adoption", methodology?.usagePct || "AI-empowered tickets ÷ total tickets."],
    ["Efficiency", methodology?.savedSPRatio || "AI Saved SP ÷ FRAML Original SP."],
  ];

  return (
    <span
      style={{ position: "relative", display: "inline-flex", marginLeft: 8 }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <span
        role="img"
        aria-label="How these numbers are calculated"
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: 15,
          height: 15,
          borderRadius: "50%",
          border: `1px solid color-mix(in srgb, ${C.primary} 55%, transparent)`,
          color: C.primary,
          fontFamily: "var(--mono)",
          fontSize: 9,
          fontWeight: 700,
          cursor: "help",
          lineHeight: 1,
        }}
      >
        i
      </span>

      {open && (
        <div
          style={{
            position: "absolute",
            top: 20,
            left: 0,
            zIndex: 20,
            width: 300,
            padding: 12,
            borderRadius: 10,
            background: "var(--menu-bg, #0d1117)",
            border: "1px solid var(--panel-border)",
            boxShadow: "0 6px 20px rgba(0,0,0,0.35)",
            textAlign: "left",
          }}
        >
          <div
            style={{
              fontFamily: "var(--hud)",
              fontSize: 10,
              letterSpacing: 1.4,
              textTransform: "uppercase",
              color: C.primary,
              marginBottom: 8,
            }}
          >
            How this is calculated (from Jira)
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            {rows.map(([k, v]) => (
              <div key={k} style={{ display: "grid", gap: 1 }}>
                <span
                  style={{
                    fontFamily: "var(--mono)",
                    fontSize: 10,
                    fontWeight: 700,
                    color: "var(--text-h)",
                  }}
                >
                  {k}
                </span>
                <span
                  style={{
                    fontFamily: "var(--mono)",
                    fontSize: 10,
                    color: "var(--text-dim)",
                    lineHeight: 1.4,
                  }}
                >
                  {v}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </span>
  );
}

/* ---------- KPI tile ---------- */
function Kpi({
  label,
  value,
  accent,
  suffix,
}: {
  label: string;
  value: string | number;
  accent: string;
  suffix?: string;
}) {
  return (
    <div
      style={{
        flex: "1 1 104px",
        minWidth: 104,
        padding: "8px 10px",
        borderRadius: 8,
        border: `1px solid color-mix(in srgb, ${accent} 32%, transparent)`,
        background: `color-mix(in srgb, ${accent} 6%, transparent)`,
      }}
    >
      <div
        style={{
          fontFamily: "var(--hud)",
          fontSize: 9,
          letterSpacing: 1.3,
          textTransform: "uppercase",
          color: "var(--text-dim)",
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontFamily: "var(--display)",
          fontWeight: 700,
          fontSize: 17,
          color: accent,
          marginTop: 2,
        }}
      >
        {value}
        {suffix ? (
          <span style={{ fontSize: 10, marginLeft: 3, color: "var(--text-dim)" }}>
            {suffix}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* Wrap a label into multiple short lines (never truncates). */
function wrapLabel(label: string, maxChars = 9): string[] {
  const words = label.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if ((cur + " " + w).length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  // Hard-wrap any single word longer than maxChars (still no ellipsis).
  const out: string[] = [];
  for (const l of lines) {
    if (l.length <= maxChars) {
      out.push(l);
    } else {
      for (let i = 0; i < l.length; i += maxChars) out.push(l.slice(i, i + maxChars));
    }
  }
  return out.length ? out : [label];
}

/* Measure a container's width so charts can stretch to fill it. */
function useContainerWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) setWidth(e.contentRect.width);
    });
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/* =========================================================
   Vertical column chart (Highcharts-style, pure SVG).
   - Stretches columns to fill the panel width (no dead space).
   - Falls back to horizontal scroll only when there are too many
     bars to fit at a readable minimum width.
   - Labels wrap to multiple lines — text is never trimmed.
========================================================= */
function ColumnChart({
  columns,
  accent = C.primary,
  height = 160,
  unit = "",
}: {
  columns: Column[];
  accent?: string;
  height?: number;
  unit?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [wrapRef, containerW] = useContainerWidth<HTMLDivElement>();

  const n = Math.max(1, columns.length);

  // Wrap all labels first so we can size the bottom margin to fit them fully.
  const maxChars = 9;
  const wrapped = columns.map((c) => wrapLabel(c.label, maxChars));
  const hasSub = columns.some((c) => c.sub);
  const maxLines = Math.max(1, ...wrapped.map((w) => w.length)) + (hasSub ? 1 : 0);

  const padL = 34;
  const padR = 14;
  const padT = 14;
  const lineH = 10;
  const padB = 22 + maxLines * lineH;
  const plotH = height;
  const h = padT + plotH + padB;

  // Column sizing: stretch to fill available width, but keep a readable range.
  const MIN_SLOT = 44;
  const MAX_SLOT = 96;
  const avail = Math.max(0, (containerW || 0) - padL - padR);
  const fitSlot = avail > 0 ? avail / n : MIN_SLOT;
  const slot = Math.max(MIN_SLOT, Math.min(MAX_SLOT, fitSlot));
  // If even MIN_SLOT can't fit, the SVG grows past the container → scroll.
  const w = padL + padR + slot * n;

  const maxVal = Math.max(1, ...columns.map((c) => c.value));
  const niceMax = niceCeil(maxVal);

  const ticks = 4;
  const gridVals = Array.from({ length: ticks + 1 }, (_, i) =>
    Math.round((niceMax / ticks) * i * 10) / 10,
  );

  const barW = Math.min(38, slot * 0.5);
  const y = (v: number) => padT + plotH - (v / niceMax) * plotH;

  const gid = `colFill-${accent.replace(/\W/g, "")}`;

  return (
    <div
      ref={wrapRef}
      style={{
        width: "100%",
        overflowX: "auto",
        overflowY: "hidden",
      }}
    >
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ display: "block" }}
      >
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.9" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.28" />
          </linearGradient>
        </defs>

        {gridVals.map((gv, i) => {
          const gy = y(gv);
          return (
            <g key={i}>
              <line
                x1={padL}
                x2={w - padR}
                y1={gy}
                y2={gy}
                stroke="color-mix(in srgb, var(--text-dim) 18%, transparent)"
                strokeWidth={1}
                strokeDasharray={i === 0 ? "0" : "3 4"}
              />
              <text
                x={padL - 6}
                y={gy + 3}
                textAnchor="end"
                style={{ fontFamily: "var(--mono)", fontSize: 9, fill: "var(--text-dim)" }}
              >
                {gv}
              </text>
            </g>
          );
        })}

        {columns.map((c, i) => {
          const cx = padL + slot * i + slot / 2;
          const bx = cx - barW / 2;
          const by = y(c.value);
          const bh = padT + plotH - by;
          const active = hover === i;
          const lines = wrapped[i];
          return (
            <g
              key={c.label + i}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <title>
                {`${c.label}: ${c.value}${unit}${c.sub ? ` (${c.sub})` : ""}`}
              </title>

              {active && (
                <rect
                  x={padL + slot * i}
                  y={padT}
                  width={slot}
                  height={plotH}
                  fill="color-mix(in srgb, var(--text-dim) 7%, transparent)"
                />
              )}

              <rect
                x={bx}
                y={by}
                width={barW}
                height={Math.max(0, bh)}
                rx={4}
                fill={`url(#${gid})`}
                stroke={accent}
                strokeWidth={active ? 1.3 : 0.6}
                style={{ transition: "all 0.15s ease" }}
              />

              <text
                x={cx}
                y={by - 4}
                textAnchor="middle"
                style={{
                  fontFamily: "var(--mono)",
                  fontSize: 9,
                  fill: active ? accent : "var(--text-dim)",
                  fontWeight: active ? 700 : 400,
                }}
              >
                {c.value}
              </text>

              {/* Multi-line label — full text, wrapped, never trimmed */}
              <text
                textAnchor="middle"
                style={{ fontFamily: "var(--mono)", fontSize: 9, fill: "var(--text-h)" }}
              >
                {lines.map((ln, li) => (
                  <tspan key={li} x={cx} y={padT + plotH + 12 + li * lineH}>
                    {ln}
                  </tspan>
                ))}
                {c.sub && (
                  <tspan
                    x={cx}
                    y={padT + plotH + 12 + lines.length * lineH}
                    style={{ fill: "var(--text-dim)", fontSize: 8 }}
                  >
                    {c.sub}
                  </tspan>
                )}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function niceCeil(v: number): number {
  if (v <= 5) return Math.ceil(v);
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return nice * pow;
}

function ChartTitle({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontFamily: "var(--hud)",
        fontSize: 10,
        letterSpacing: 1.3,
        textTransform: "uppercase",
        color: "var(--text-dim)",
        marginBottom: 6,
      }}
    >
      {children}
    </div>
  );
}

/* ---------- Dashboard panel (card) ---------- */
function Panel({
  title,
  span = 1,
  accent = C.primary,
  right,
  children,
}: {
  title: string;
  span?: 1 | 2;
  accent?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      style={{
        gridColumn: span === 2 ? "1 / -1" : "auto",
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
        padding: 14,
        borderRadius: 12,
        background: "color-mix(in srgb, var(--panel-bg) 55%, transparent)",
        border: "1px solid var(--panel-border)",
        boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--panel-glow) 40%, transparent)",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          marginBottom: 10,
          paddingBottom: 8,
          borderBottom: "1px solid color-mix(in srgb, var(--panel-border) 60%, transparent)",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            fontFamily: "var(--hud)",
            fontSize: 11,
            letterSpacing: 1.4,
            textTransform: "uppercase",
            color: "var(--text-h)",
          }}
        >
          <span
            style={{
              width: 3,
              height: 14,
              borderRadius: 2,
              background: accent,
              boxShadow: `0 0 8px color-mix(in srgb, ${accent} 60%, transparent)`,
            }}
          />
          {title}
        </span>
        {right}
      </header>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </section>
  );
}


function TopResources({ resources }: { resources: AIUsageTopResource[] }) {
  const medal = ["🥇", "🥈", "🥉"];
  // Cohesive: gold / silver / bronze for the podium, nothing clashing.
  const accents = ["var(--neon-yellow)", "#c3ccdd", "var(--orange)"];

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {resources.map((r, i) => {
        const accent = accents[i] || C.primary;
        return (
          <div
            key={r.name}
            title={`${r.name}: ${r.hoursSaved}h saved across ${r.aiTickets} AI-empowered tickets (${r.usagePct}% adoption, ${r.savedSPRatio}% efficiency)`}
            style={{
              flex: "1 1 150px",
              minWidth: 150,
              padding: "9px 11px",
              borderRadius: 8,
              border: `1px solid color-mix(in srgb, ${accent} 38%, transparent)`,
              background: `color-mix(in srgb, ${accent} 6%, transparent)`,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 6,
                marginBottom: 4,
              }}
            >
              {/* Full name — wraps, never truncated */}
              <span
                style={{
                  fontFamily: "var(--mono)",
                  fontSize: 12,
                  fontWeight: 700,
                  color: "var(--text-h)",
                  lineHeight: 1.25,
                  wordBreak: "break-word",
                }}
              >
                {r.name}
              </span>
              <span style={{ fontSize: 15, flexShrink: 0 }}>
                {medal[i] || `#${r.rank}`}
              </span>
            </div>
            <div
              style={{
                fontFamily: "var(--display)",
                fontWeight: 700,
                fontSize: 18,
                color: accent,
              }}
            >
              {r.hoursSaved}
              <span style={{ fontSize: 10, marginLeft: 3, color: "var(--text-dim)" }}>
                h saved
              </span>
            </div>
            <div
              style={{
                fontFamily: "var(--mono)",
                fontSize: 10,
                color: "var(--text-dim)",
                marginTop: 2,
                lineHeight: 1.35,
              }}
            >
              {r.aiSavedSP} SP · {r.usagePct}% adoption · {r.aiTickets} tickets
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Delta chip (sprint-over-sprint change) ---------- */
function DeltaChip({ label, value, unit }: { label: string; value: number; unit: string }) {
  const up = value > 0;
  const flat = value === 0;
  const color = flat ? "var(--text-dim)" : up ? C.green : "var(--danger)";
  const arrow = flat ? "→" : up ? "▲" : "▼";
  return (
    <div
      style={{
        flex: "1 1 120px",
        minWidth: 120,
        padding: "7px 9px",
        borderRadius: 8,
        border: `1px solid color-mix(in srgb, ${color} 32%, transparent)`,
        background: `color-mix(in srgb, ${color} 5%, transparent)`,
      }}
    >
      <div
        style={{
          fontFamily: "var(--hud)",
          fontSize: 9,
          letterSpacing: 1.1,
          textTransform: "uppercase",
          color: "var(--text-dim)",
          marginBottom: 2,
        }}
      >
        {label}
      </div>
      <div style={{ fontFamily: "var(--mono)", fontSize: 14, fontWeight: 700, color }}>
        {arrow} {Math.abs(value)}
        <span style={{ fontSize: 10, marginLeft: 2, color: "var(--text-dim)" }}>{unit}</span>
      </div>
    </div>
  );
}

/* ---------- Sprint-wise AI usage history ---------- */
function SprintHistory({ history }: { history: AIUsageHistory }) {
  const sprints = history.sprints;
  if (!sprints.length) return null;

  // Shorten ONLY when a clean sprint number is present; otherwise keep the full
  // name (no ellipsis, no trimming).
  const chartName = (s: AIUsageSprint) => {
    const m = s.sprintName.match(/(\d+[.\d]*)\s*$/);
    return m ? `Sprint ${m[1]}` : s.sprintName;
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {history.delta && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
            gap: 8,
          }}
        >
          <DeltaChip label="Hours Saved" value={history.delta.hoursSavedPct} unit="%" />
          <DeltaChip label="SP Saved" value={history.delta.savedSPPct} unit="%" />
          <DeltaChip label="Adoption" value={history.delta.usagePctPoints} unit="pp" />
          <DeltaChip label="Efficiency" value={history.delta.efficiencyPctPoints} unit="pp" />
        </div>
      )}

      {/* Grid: chart 50% (left) · sprint cards 50% (right) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 14,
          alignItems: "start",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <ChartTitle>▸ Hours Saved per Sprint</ChartTitle>
          <ColumnChart
            accent={C.purple}
            height={150}
            unit="h"
            columns={sprints.map((s) => ({
              label: chartName(s),
              value: s.totalHoursSaved,
              sub: `${s.avgUsagePct}%`,
            }))}
          />
        </div>

        <div style={{ minWidth: 0 }}>
          <ChartTitle>▸ Per-Sprint Breakdown</ChartTitle>
          <div style={{ display: "grid", gap: 8 }}>
            {[...sprints].reverse().map((s, i) => {
              const isCurrent = i === 0;
              const accent = isCurrent ? C.primary : "var(--text-dim)";
              return (
                <div
                  key={s.sprintId}
                  style={{
                    padding: "9px 11px",
                    borderRadius: 8,
                    border: `1px solid color-mix(in srgb, ${accent} 32%, transparent)`,
                    background: `color-mix(in srgb, ${accent} 5%, transparent)`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 6,
                      marginBottom: 6,
                    }}
                  >
                    {/* Full sprint name — wraps, never truncated */}
                    <span
                      style={{
                        fontFamily: "var(--mono)",
                        fontSize: 12,
                        fontWeight: 700,
                        color: "var(--text-h)",
                        lineHeight: 1.25,
                        wordBreak: "break-word",
                      }}
                    >
                      {s.sprintName}
                    </span>
                    <span
                      style={{
                        fontFamily: "var(--hud)",
                        fontSize: 8,
                        letterSpacing: 1,
                        textTransform: "uppercase",
                        padding: "2px 6px",
                        borderRadius: 6,
                        flexShrink: 0,
                        color: isCurrent ? C.primary : "var(--text-dim)",
                        border: `1px solid color-mix(in srgb, ${accent} 32%, transparent)`,
                      }}
                    >
                      {s.state}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 14 }}>
                    <div>
                      <div style={{ fontFamily: "var(--display)", fontWeight: 700, fontSize: 16, color: C.primary }}>
                        {s.totalHoursSaved}
                        <span style={{ fontSize: 10, marginLeft: 2, color: "var(--text-dim)" }}>h</span>
                      </div>
                      <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)" }}>saved</div>
                    </div>
                    <div>
                      <div style={{ fontFamily: "var(--display)", fontWeight: 700, fontSize: 16, color: C.purple }}>
                        {s.avgUsagePct}
                        <span style={{ fontSize: 10, marginLeft: 2, color: "var(--text-dim)" }}>%</span>
                      </div>
                      <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)" }}>adoption</div>
                    </div>
                    <div>
                      <div style={{ fontFamily: "var(--display)", fontWeight: 700, fontSize: 16, color: C.green }}>
                        {s.savedSPRatio}
                        <span style={{ fontSize: 10, marginLeft: 2, color: "var(--text-dim)" }}>%</span>
                      </div>
                      <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)" }}>efficiency</div>
                    </div>
                  </div>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)", marginTop: 6, lineHeight: 1.4 }}>
                    {s.aiTickets}/{s.totalTickets} tickets · {s.totalSavedSP} SP
                    {s.topResources && s.topResources[0]
                      ? ` · top: ${s.topResources[0].name}`
                      : ""}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AIUsage({ team }: { team: string }) {
  const [data, setData] = useState<AIUsageData | null>(null);
  const [history, setHistory] = useState<AIUsageHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchAIUsage(team, controller.signal)
      .then((res) => setData(res.data))
      .catch((err) => {
        if (err?.name !== "CanceledError") setError("Failed to load AI usage");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [team]);

  // Sprint-wise history (last 2 sprints) — loaded independently so a slow/failed
  // history call never blocks the primary current-sprint view.
  useEffect(() => {
    const controller = new AbortController();
    setHistory(null);
    fetchAIUsageHistory(team, 3, controller.signal)
      .then((res) => setHistory(res.data))
      .catch(() => {
        /* history is best-effort; ignore failures */
      });
    return () => controller.abort();
  }, [team]);

  const weekLabels = (n: number) =>
    Array.from({ length: n }, (_, i) => (i === n - 1 ? "This wk" : `-${n - 1 - i}w`));

  return (
    <div style={{ paddingBottom: 20 }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          marginBottom: 14,
        }}
      >
        <h3
          className="hud-title"
          style={{ fontSize: 15, display: "flex", alignItems: "center", gap: 8, margin: 0 }}
        >
          <span style={{ color: C.primary }}>✨</span>
          AI USAGE &amp; TIME SAVED
          <InfoIcon methodology={data?.methodology} />
        </h3>
        {data && !loading && (
          <span
            style={{
              fontFamily: "var(--hud)",
              fontSize: 10,
              letterSpacing: 1,
              textTransform: "uppercase",
              color: "var(--text-dim)",
              border: "1px solid var(--panel-border)",
              borderRadius: 999,
              padding: "3px 10px",
              whiteSpace: "nowrap",
            }}
          >
            {data.summary.engineerCount} engineers · {data.team}
          </span>
        )}
      </header>

      {loading && (
        <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-dim)", padding: "10px 0" }}>
          Loading AI usage…
        </div>
      )}

      {error && (
        <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--danger)", padding: "10px 0" }}>
          {error}
        </div>
      )}

      {data && !loading && (
        <div style={{ display: "grid", gap: 14 }}>
          {/* KPI band — headline metrics */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
              gap: 10,
            }}
          >
            <Kpi label="Hours Saved" value={data.summary.totalHoursSaved} suffix="h" accent={C.primary} />
            <Kpi label="SP Saved" value={data.summary.totalSavedSP} suffix="SP" accent={C.green} />
            <Kpi label="AI Adoption" value={data.summary.avgUsagePct} suffix="%" accent={C.purple} />
            <Kpi label="Efficiency" value={data.summary.savedSPRatio} suffix="%" accent={C.blue} />
          </div>

          <div
            style={{
              fontFamily: "var(--mono)",
              fontSize: 11,
              color: "var(--text-dim)",
              lineHeight: 1.5,
              padding: "2px 2px 0",
            }}
          >
            {data.summary.aiTickets} of {data.summary.totalTickets} tickets AI-empowered ·{" "}
            {data.summary.totalOriginalSP} original SP → {data.summary.totalSavedSP} SP saved
          </div>

          {/* Top 3 resources — full-width highlight */}
          {data.topResources && data.topResources.length > 0 && (
            <Panel title="Top 3 Resources · AI Time Saved" accent="var(--neon-yellow)" span={2}>
              <TopResources resources={data.topResources} />
            </Panel>
          )}

          {/* Two-up chart row — each chart stretches to fill its half */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
              gap: 14,
              alignItems: "stretch",
            }}
          >
            <Panel title="Hours Saved by Engineer" accent={C.primary}>
              <ColumnChart
                accent={C.primary}
                height={170}
                unit="h"
                columns={data.engineers.slice(0, 10).map((e) => ({
                  label: e.name,
                  value: e.hoursSaved,
                  sub: `${e.usagePct}%`,
                }))}
              />
            </Panel>

            <Panel title="Weekly Hours Saved" accent={C.green}>
              <ColumnChart
                accent={C.green}
                height={170}
                unit="h"
                columns={
                  history?.weeklyTrend && history.weeklyTrend.length > 0
                    ? history.weeklyTrend.map((v, i) => ({
                        label: history.weekLabels?.[i] ?? `${i + 1}`,
                        value: v,
                      }))
                    : data.weeklyTrend.map((v, i) => ({
                        label: weekLabels(data.weeklyTrend.length)[i],
                        value: v,
                      }))
                }
              />
            </Panel>
          </div>

          {/* Sprint-wise history — full width */}
          {history && history.sprints.length > 0 && (
            <Panel
              title={`Sprint History · last ${history.sprints.length} sprints`}
              accent={C.purple}
              span={2}
            >
              <SprintHistory history={history} />
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
