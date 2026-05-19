
type TeamMember = {
  name: string;
  tasks: number;
  link: string;
  storyPoints: number;
  completedStoryPoints: number
};

type TeamLoadProps = {
  team: TeamMember[];
};

export default function TeamLoad({ team }: TeamLoadProps) {
  return (
    <div>
      <h3>Team Load</h3>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 10,
        }}
      >
        {team?.sort((a, b) => b.storyPoints - a.storyPoints).map((member) => (
          <a
            key={member.name}
            href={member.link}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              textDecoration: "none",
              color: "inherit",
            }}
          >
            <div
              style={{
                border: "1px solid #666",
                borderRadius: 8,
                padding: 6,
              }}
            >
              <p style={{ fontWeight: 600, fontSize: 12 }}>
                {member.name.split(" ")[0]}
              </p>

              <p style={{ color: "#ccc", marginBottom: 8, fontSize: 12 }}>
                {member.tasks} Stories
              </p>

              {/* 🔥 Story Points Section */}
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 0,
                fontSize: 10,
                // color: "orange"
              }}>
                <p>Total SP:{member.storyPoints}</p>
                <p style={{ marginBottom: 0, color: member.completedStoryPoints === 0 ? "red" : "#0f0" }}>
                  Done:{member.completedStoryPoints || 0}
                </p>
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}