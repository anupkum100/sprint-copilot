

type TeamMember = {
  name: string;
  tasks: number;
  link: string;
  storyPoints: number;
  completedStoryPoints: number
  pendingStoryPoints: number;
  inProgressStoryPoints?: number;
};

type TeamLoadProps = {
  team: TeamMember[];
  hasBlockers: boolean
};

// Rank tier accent by workload order (highest SP first)
const rankAccent = (index: number): string => {
  if (index === 0) return "var(--neon-yellow)";
  if (index === 1) return "var(--primary)";
  if (index === 2) return "var(--orange)";
  return "var(--accent2)";
};

export default function TeamLoad({ team, hasBlockers }: TeamLoadProps) {
  return (
    <div>
      <h3 className="hud-title" style={{ fontSize: 16 }}>
        Team
        <span
          style={{
            fontFamily: "var(--mono)",
            fontSize: 12,
            color: "var(--text-dim)",
            border: "none",
            borderRadius: 999,
            padding: "1px 8px",
            background: "var(--badge-bg)",
          }}
        >
          {team?.length || 0}
        </span>
      </h3>

      <div className="roster-grid" style={{ ["--roster-min" as string]: hasBlockers ? "190px" : "200px" }}>
        {team?.slice().sort((a, b) => b.storyPoints - a.storyPoints).map((member, index) => {
          const inProgress = member.inProgressStoryPoints ?? 0;
          const donePct = member.storyPoints > 0 ? (member.completedStoryPoints / member.storyPoints) * 100 : 0;
          const inProgPct = member.storyPoints > 0 ? (inProgress / member.storyPoints) * 100 : 0;
          const noProgress = inProgress === 0;
          const accent = rankAccent(index);
          return (
            <a
              key={member.name}
              href={member.link}
              target="_blank"
              rel="noopener noreferrer"
              className="roster-card"
              style={{ ["--rank-accent" as string]: accent }}
            >
              {/* Player header: hexagon avatar + name + load summary */}
              <div className="roster-head">
                <div className="roster-avatar">{member.name.charAt(0).toUpperCase()}</div>
                <div className="roster-id">
                  <p className="roster-name">{member.name.split(" ")[0]}</p>
                  <p className="roster-sub">{+member.storyPoints.toFixed(2)} SP · {member.tasks} tasks</p>
                </div>
                <span className="roster-rank">#{index + 1}</span>
              </div>

              {/* Stat bars */}
              <div className="roster-bars">
                {/* Done */}
                <div>
                  <div className="roster-bar-row">
                    <span className="roster-bar-label">Done</span>
                    <span className="roster-bar-val" style={{ color: member.completedStoryPoints === 0 ? "var(--danger)" : "var(--good)" }}>
                      {+(member.completedStoryPoints || 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="seg-bar">
                    <span style={{ width: `${donePct}%`, background: "linear-gradient(90deg,var(--good),var(--primary))" }} />
                  </div>
                </div>

                {/* In progress / Idle */}
                <div>
                  <div className="roster-bar-row">
                    <span className="roster-bar-label">{noProgress ? "Idle" : "Active"}</span>
                    <span
                      className="roster-bar-val"
                      style={{
                        color: noProgress ? "var(--danger)" : "var(--warn)",
                        
                      }}
                    >
                      {noProgress ? "0" : +inProgress.toFixed(2)}
                    </span>
                  </div>
                  <div className="seg-bar">
                    <span style={{
                      width: `${noProgress ? 100 : inProgPct}%`,
                      background: noProgress ? "linear-gradient(90deg,var(--danger),var(--orange))" : "linear-gradient(90deg,var(--warn),var(--orange))",
                    }} />
                  </div>
                </div>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}