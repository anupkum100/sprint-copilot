export default function ReleaseStatusCard({ status, score, sprint }) {
  const color =
    status === "Ready" ? "green" :
      status === "Risk" ? "orange" : "red";

  return (
    <div style={{ padding: 2, color: "#fff", textAlign: "center", fontFamily: "Arial, sans-serif" }}>
      <p style={{ color: "#fff", fontWeight: "bold", marginBottom: 0 }}>{sprint}</p>
      <p style={{ color, marginBottom: 0, fontSize: 14 }}>
        {status} ({score || 0}%)
      </p>
    </div>
  );
}