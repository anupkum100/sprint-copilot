import { Box, CircularProgress, Grid, MenuItem, Paper, Select, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import BlockersList from "../components/BlockersList";
import ReleaseStatusCard from "../components/ReleaseStatusCard";
import SprintCopilot from "../components/SprintCopilot";
import TeamLoad from "../components/TeamLoad";
import useDashboardData from "../hooks/useDashboardData";
import { useState } from "react";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";


const Item = styled(Paper)(({ theme }) => ({
  height: "calc(100vh - 200px)",
  background: "linear-gradient(180deg, #111827 0%, #0d1117 100%)",
  overflowY: "auto",
  border: "1px solid rgba(255,255,255,0.06)",
  borderRadius: 24,
  boxShadow: "0 10px 40px rgba(0,0,0,0.35)",
  padding: theme.spacing(2),
  paddingBottom: 0,
  color: "#fff",
}));

const MenuItemStyles = {
  fontSize: 14,
  background: "#111827",
  color: "#999",
  "&:hover": { background: "#1f2937" },
  "&.Mui-selected": { color: "#fff", background: "#1e293b", "&:hover": { background: "#1f2937" } }
}


export default function Dashboard() {
  const [team, setTeam] = useState("All");
  const { data, loading } = useDashboardData(team);

  if (!data) {
    return <Box sx={{
      color: "red",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      height: "100vh",
    }}>
      <WarningAmberIcon />
      <Typography sx={{ p: 1 }}>Error loading Dashboard </Typography>
    </Box>
  }

  const hasBlockers = data?.insights?.blockers?.length > 0;

  return (

    <Box sx={{ background: "#0a0c11ff", minHeight: "100vh" }}>
      {loading && <Box sx={{
        background: "#0c0f19ff",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        height: "100vh",
        opacity: 0.8,
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999
      }}>
        <CircularProgress />
      </Box>}
      <p style={{ fontSize: 12, color: "#ccc", marginBottom: 4 }}>
        <span style={{ textDecoration: "line-through" }}>Monitoring tool</span> — Sprint Execution Support Tool
      </p>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2, mb: 3 }}>
        <ReleaseStatusCard status={data?.insights?.status} score={data?.insights?.score} sprint={data?.insights?.sprint} />
        <Select
          size="small"
          sx={{
            background: "linear-gradient(180deg, #111827 0%, #0d1117 100%)",
            color: "#fff",
            border: "1px solid #666",
            borderRadius: 24,
            marginBottom: 2,
            fontSize: 14,
            ".MuiSvgIcon-root": {
              color: "#fff",
            }
          }}
          value={team}
          onChange={(e) =>
            setTeam(e.target.value)
          }
        >
          <MenuItem value="All" sx={MenuItemStyles}>
            All Team
          </MenuItem>
          <MenuItem value="Team Lightbringer" sx={MenuItemStyles}>
            Team Lightbringer
          </MenuItem>
          <MenuItem value="Team Direwolves" sx={MenuItemStyles}>
            Team Direwolves
          </MenuItem>
          <MenuItem value="Team Winterfell" sx={MenuItemStyles}>
            Team Winterfell
          </MenuItem>
        </Select>
      </Box>

      <Grid container spacing={2}>
        {hasBlockers && (
          <Grid size={4}>
            <Item>
              <BlockersList blockers={data?.insights?.blockers} />
            </Item>
          </Grid>
        )}
        <Grid size={hasBlockers ? 4 : 6}>
          <Item>
            <TeamLoad team={data?.insights?.team} />
          </Item>
        </Grid>
        <Grid size={hasBlockers ? 4 : 6}>
          <SprintCopilot team={team} />
        </Grid>
      </Grid>
    </Box>
  );
}
