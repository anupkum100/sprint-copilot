interface Blocker {
  id: string;
  text: string;
  link: string;
  status: string;
}

interface BlockersListProps {
  blockers: Blocker[];
}

export default function BlockersList({ blockers }: BlockersListProps) {
  return (
    <div>
      <h3>Blockers</h3>
      {blockers.length === 0 ? (
        <p style={{ color: "#666" }}>No blockers identified.</p>
      ) : null}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: "1rem",
        }}
      >
        {blockers.map((blocker) => (
          <a
            key={blocker.id}
            href={blocker.link}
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
                borderRadius: "8px",
                padding: "1.2rem 1rem",
                boxShadow: "0 2px 4px rgba(0,0,0,0.05)",
                width: "100%",
                boxSizing: "border-box",
                color: "#fff",
                cursor: "pointer",
                position: "relative",
              }}
            >
                <span style={{
                animation: blocker.status === "In Progress" ? "blinker 1s linear infinite" : "none",
                fontWeight: 600,
                fontSize: 10,
                position: "absolute",
                top: 0,
                right: 2,
                color: blocker.status !== "New" ? "#d42b2bff" : "#59b86fff"
                }}>{blocker.status.substring(0,20)}</span>
              <div style={{ fontWeight: 600, fontSize: 12 }}>
                {blocker.id}
              </div>
              <div style={{ color: "#d42b2bff", marginBottom: 4, fontSize: 10, lineHeight: "12px", height: 24, overflow: "hidden", textOverflow: "ellipsis" }}>
                {blocker.text}
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}