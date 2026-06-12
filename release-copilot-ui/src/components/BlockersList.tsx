interface Blocker {
  id: string;
  text: string;
  link: string;
  status: string;
  storyPoints: number;
  allowedDays: number;
}

interface BlockersListProps {
  blockers: Blocker[];
}

type TierKey = "CRITICAL" | "HIGH" | "ELEVATED";

const TIER_META: Record<TierKey, { label: string; color: string }> = {
  CRITICAL: { label: "CRITICAL", color: "var(--danger)" },
  HIGH: { label: "HIGH", color: "var(--orange)" },
  ELEVATED: { label: "ELEVATED", color: "var(--warn)" },
};

const TIER_ORDER: TierKey[] = ["CRITICAL", "HIGH", "ELEVATED"];

/* The blocker `text` arrives as "<name> stuck for <N> days" — pull out N. */
const parseDaysStuck = (text: string): number => {
  const m = /(\d+)\s*day/i.exec(text || "");
  return m ? Number(m[1]) : 0;
};

/* Split "<name> stuck for N days" into the assignee name (hero) + the status detail. */
const splitBlockerText = (text: string): { name: string; detail: string } => {
  const idx = (text || "").toLowerCase().indexOf(" stuck for ");
  if (idx === -1) return { name: text || "", detail: "" };
  return { name: text.slice(0, idx).trim(), detail: text.slice(idx + 1).trim() };
};

/* Severity tier derived from how long a ticket has been stuck (days from text). */
const tierOf = (days: number): TierKey => (days >= 9 ? "CRITICAL" : days >= 5 ? "HIGH" : "ELEVATED");

/* Hazard warning-triangle icon (theme accent via currentColor) */
function HazardIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ display: "block" }}>
      <path d="M12 3 L22 20 H2 Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <rect x="11" y="9" width="2" height="6" rx="1" fill="currentColor" />
      <circle cx="12" cy="17.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

/* Per-card radial severity dial — a wheel that fills with threat % */
function SeverityDial({ pct, color, value, unit }: { pct: number; color: string; value: number; unit?: string }) {
  const r = 16;
  const c = 2 * Math.PI * r;
  const dash = (Math.min(100, Math.max(0, pct)) / 100) * c;
  return (
    <div className="threat-dial">
      <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r={r} fill="none" stroke="var(--track)" strokeWidth="5" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          transform="rotate(-90 22 22)"
          style={{ filter: `drop-shadow(0 0 4px ${color})`, transition: "stroke-dasharray 0.5s ease" }}
        />
      </svg>
      <span className="threat-dial-val" style={{ color }}>
        {value}
        {unit ? <span className="threat-dial-unit">{unit}</span> : null}
      </span>
    </div>
  );
}

/* Summary donut — stacked tier breakdown chart with a slow radar ring */
function ThreatDonut({ counts, total }: { counts: Record<TierKey, number>; total: number }) {
  const R = 38;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const arcs = TIER_ORDER.flatMap((k) => {
    const n = counts[k];
    if (!n) return [];
    const len = (n / total) * C;
    const seg = { k, color: TIER_META[k].color, dasharray: `${len} ${C - len}`, dashoffset: -offset };
    offset += len;
    return [seg];
  });
  return (
    <div className="threat-gauge">
      <svg width="90" height="90" viewBox="0 0 90 90" aria-hidden="true">
        <circle
          className="threat-radar-ring"
          cx="45"
          cy="45"
          r="42"
          fill="none"
          stroke="color-mix(in srgb, var(--danger) 30%, transparent)"
          strokeWidth="1"
          strokeDasharray="2 5"
        />
        <circle cx="45" cy="45" r={R} fill="none" stroke="var(--track)" strokeWidth="9" />
        {arcs.map((a) => (
          <circle
            key={a.k}
            cx="45"
            cy="45"
            r={R}
            fill="none"
            stroke={a.color}
            strokeWidth="6"
            strokeDasharray={a.dasharray}
            strokeDashoffset={a.dashoffset}
            transform="rotate(-90 45 45)"
            style={{ filter: `drop-shadow(0 0 2px ${a.color})`, transition: "stroke-dasharray 0.6s ease" }}
          />
        ))}
      </svg>
      <div className="threat-gauge-center">
        <span className="threat-gauge-num">{total}</span>
        <span className="threat-gauge-lbl">THREATS</span>
      </div>
    </div>
  );
}

export default function BlockersList({ blockers }: BlockersListProps) {
  const total = blockers.length;
  const totalSP = blockers.reduce((sum, b) => sum + (b.storyPoints || 0), 0);
  const counts: Record<TierKey, number> = { CRITICAL: 0, HIGH: 0, ELEVATED: 0 };
  blockers.forEach((b) => {
    counts[tierOf(parseDaysStuck(b.text))] += 1;
  });

  return (
    <div>
      <h3 className="hud-title" style={{ fontSize: 16 }}>
        <span style={{ color: "var(--danger)", textShadow: "0 0 10px color-mix(in srgb, var(--danger) 70%, transparent)" }}>⚠</span>
        BLOCKERS
        <span
          style={{
            fontFamily: "var(--mono)",
            fontSize: 12,
            color: "var(--danger)",
            border: "1px solid color-mix(in srgb, var(--danger) 50%, transparent)",
            borderRadius: 6,
            padding: "1px 8px",
            background: "color-mix(in srgb, var(--danger) 8%, transparent)",
          }}
        >
          {total}
        </span>
      </h3>

      {total === 0 ? (
        /* SECTOR CLEAR — no active threats */
        <div className="threat-clear">
          <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="26" fill="none" stroke="var(--good)" strokeWidth="3" style={{ filter: "drop-shadow(0 0 6px var(--good))" }} />
            <path
              d="M20 33 l8 8 l16 -18"
              fill="none"
              stroke="var(--good)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ filter: "drop-shadow(0 0 5px var(--good))" }}
            />
          </svg>
          <p className="threat-clear-title">SECTOR CLEAR</p>
          <p className="threat-clear-sub">NO ACTIVE THREATS DETECTED</p>
        </div>
      ) : (
        <>
          {/* Command summary: donut chart + tier legend */}
          <div className="threat-monitor">
            <ThreatDonut counts={counts} total={total} />
            <div className="threat-legend">
              {TIER_ORDER.map((k) => (
                <div
                  key={k}
                  className="threat-legend-row"
                  style={{ ["--threat-accent" as string]: TIER_META[k].color, opacity: counts[k] ? 1 : 0.4 }}
                >
                  <span className="threat-legend-dot" />
                  <span className="threat-legend-name">{TIER_META[k].label}</span>
                  <span className="threat-legend-count">{counts[k]}</span>
                </div>
              ))}
              <div className="threat-legend-foot">
                <HazardIcon size={11} /> {totalSP} SP AT RISK
              </div>
            </div>
          </div>

          {/* animated hazard divider */}
          <div className="hazard-strip" aria-hidden="true" />

          {/* Threat dossiers (highest severity first) */}
          <div className="threat-list">
            {blockers
              .slice()
              .sort((a, b) => parseDaysStuck(b.text) - parseDaysStuck(a.text))
              .map((blocker) => {
                const days = parseDaysStuck(blocker.text);
                const { name, detail } = splitBlockerText(blocker.text);
                const key = tierOf(days);
                const tier = TIER_META[key];
                const threatPct = Math.min(100, (days / 14) * 100);
                return (
                  <a
                    key={blocker.id}
                    href={blocker.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="threat-card"
                    style={{ ["--threat-accent" as string]: tier.color }}
                  >
                    {/* radial severity dial (wheel) — days stuck */}
                    <SeverityDial pct={threatPct} color={tier.color} value={days} unit="D" />

                    <div className="threat-body">
                      <div className="threat-top">
                        <span className="threat-id">▸ {blocker.id}</span>
                        <span className="threat-tier">
                          <span className="threat-tier-ico">
                            <HazardIcon size={10} />
                          </span>
                          {tier.label}
                        </span>
                      </div>

                      <div className="threat-text" title={blocker.text}>
                        <span className="threat-name">{name}</span>
                        {detail ? <span className="threat-detail">{detail}</span> : null}
                      </div>

                      <div className="threat-meta">
                        {blocker.status ? <span className="threat-status">{blocker.status}</span> : null}
                        {blocker.allowedDays ? <span className="threat-status">SLA {blocker.allowedDays}d</span> : null}
                        <span className="threat-sp">{blocker.storyPoints} SP</span>
                      </div>
                    </div>
                  </a>
                );
              })}
          </div>
        </>
      )}
    </div>
  );
}
