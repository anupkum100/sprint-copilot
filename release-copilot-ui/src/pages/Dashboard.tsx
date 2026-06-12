import { Box, CircularProgress, MenuItem, Paper, Select, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import BlockersList from "../components/BlockersList";
import MissionStats from "../components/MissionStats";
import GamePanel from "../components/GamePanel";
import HudToggleBar, { type HudModule } from "../components/HudToggleBar";
import ReleaseStatusCard from "../components/ReleaseStatusCard";
import SprintCopilot from "../components/SprintCopilot";
import TeamLoad from "../components/TeamLoad";
import ThemeToggle from "../components/ThemeToggle";
import useDashboardData from "../hooks/useDashboardData";
import { useState } from "react";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import DashboardIcon from "@mui/icons-material/Dashboard";

const TEAMS = [
  "All",
  "Team Lightbringer",
  "Team Direwolves",
  "Team Winterfell",
  "Team Three-Eyed Ravens",
];


const Item = styled(Paper)(({ theme }) => ({
  height: "100%",
  minHeight: 0,
  background: "var(--panel-bg)",
  overflowY: "auto",
  border: "1px solid var(--panel-border)",
  borderRadius: 14,
  boxShadow:
    "0 0 0 1px var(--panel-glow), 0 0 22px var(--panel-glow), inset 0 0 24px color-mix(in srgb, var(--panel-glow) 35%, transparent)",
  backdropFilter: "blur(6px)",
  padding: theme.spacing(2),
  paddingBottom: 0,
  color: "var(--text-h)",
  transition: "background-color 0.35s ease, border-color 0.35s ease",
  [theme.breakpoints.down("md")]: {
    height: "70vh",
    minHeight: 320,
  },
}));

const MenuItemStyles = {
  fontSize: 14,
  fontFamily: "var(--hud)",
  letterSpacing: "0.5px",
  background: "var(--menu-bg)",
  color: "var(--text)",
  "&:hover": { background: "color-mix(in srgb, var(--primary) 12%, transparent)", color: "var(--primary)" },
  "&.Mui-selected": { color: "var(--primary)", background: "color-mix(in srgb, var(--primary) 18%, transparent)", "&:hover": { background: "color-mix(in srgb, var(--primary) 24%, transparent)" } }
}


export default function Dashboard() {
  const [team, setTeam] = useState("All");
  const [visible, setVisible] = useState<Record<string, boolean>>({
    stats: true,
    blockers: true,
    team: true,
    copilot: true,
  });
  const toggle = (key: string) =>
    setVisible((prev) => ({ ...prev, [key]: !prev[key] }));
  const { data, loading } = useDashboardData(team);

  if (!data) {
    return <Box sx={{
      color: "var(--neon-red)",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      height: "100vh",
      fontFamily: "var(--display)",
      letterSpacing: 2,
    }}>
      <WarningAmberIcon />
      <Typography sx={{ p: 1, fontFamily: "var(--display)", letterSpacing: 2, textTransform: "uppercase" }}>Failed to load dashboard</Typography>
    </Box>
  }

  const hasBlockers = data?.insights?.blockers?.length > 0;

  const modules: HudModule[] = [
    { key: "stats", label: "Stats", icon: <span>▦</span>, accent: "var(--primary)" },
    ...(hasBlockers
      ? [{ key: "blockers", label: "Blockers", icon: <span>⚠</span>, accent: "var(--danger)" } as HudModule]
      : []),
    { key: "team", label: "Team", icon: <span>👥</span>, accent: "var(--accent2)" },
    { key: "copilot", label: "Copilot", icon: <span>🤖</span>, accent: "var(--neon-cyan)" },
  ];

  return (

    <Box sx={{ display: "flex", flexDirection: "column", flexGrow: 1, minHeight: 0, boxSizing: "border-box", pb: { xs: 2, md: 4 } }}>
      {loading && <Box sx={{
        background: "var(--overlay-bg)",
        display: "flex",
        flexDirection: "column",
        gap: 2,
        justifyContent: "center",
        alignItems: "center",
        height: "100vh",
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9998,
        backdropFilter: "blur(3px)",
      }}>
        <CircularProgress sx={{ color: "var(--primary)" }} />
        <Typography sx={{ fontFamily: "var(--arcade)", fontSize: 12, color: "var(--primary)", animation: "blinker 1s linear infinite" }}>
          LOADING...
        </Typography>
      </Box>}

      {/* ===== Arcade Console Header ===== */}
      <Box
        className="hud-panel scanline-sweep"
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          px: { xs: 1.5, md: 3 },
          py: 1.5,
          mt: 2,
          mb: { xs: 2, md: 3 },
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <DashboardIcon sx={{ color: "var(--neon-magenta)", fontSize: 30, filter: "drop-shadow(0 0 8px rgba(255,0,229,0.7))" }} />
          <Box sx={{ textAlign: "left" }}>
            <Typography sx={{
              fontFamily: "var(--arcade)",
              fontSize: { xs: 12, md: 16 },
              color: "var(--neon-cyan)",
              lineHeight: 1.4,
              animation: "neonFlicker 5s infinite",
            }}>
              SPRINT&nbsp;DASHBOARD
            </Typography>
            <Typography sx={{ fontFamily: "var(--hud)", fontSize: 12, letterSpacing: 2, color: "var(--text-dim)", textTransform: "uppercase" }}>
              Sprint Overview
            </Typography>
          </Box>
        </Box>

        <ReleaseStatusCard insights={data?.insights} />

        <Box sx={{ display: "flex", alignItems: "flex-end", gap: 2 }}>
          <ThemeToggle />
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 0.5 }}>
            <Typography sx={{ fontFamily: "var(--hud)", fontSize: 11, letterSpacing: 2, color: "var(--neon-green)", textTransform: "uppercase" }}>
              ◉ Select Team
            </Typography>
            <Select
              size="small"
              sx={{
                background: "color-mix(in srgb, var(--primary) 8%, transparent)",
                color: "var(--neon-cyan)",
                border: "1px solid var(--panel-border)",
                borderRadius: 2,
                fontFamily: "var(--hud)",
                fontWeight: 600,
                letterSpacing: 1,
                fontSize: 14,
                boxShadow: "0 0 12px var(--panel-glow)",
                ".MuiSvgIcon-root": { color: "var(--neon-cyan)" },
                ".MuiOutlinedInput-notchedOutline": { border: "none" },
              }}
              MenuProps={{ slotProps: { paper: { sx: { background: "var(--menu-bg)", border: "1px solid var(--panel-border)" } } } }}
              value={team}
              onChange={(e) =>
                setTeam(e.target.value)
              }
            >
              {TEAMS.map((teamOption) => (
                <MenuItem key={teamOption} value={teamOption} sx={MenuItemStyles}>
                  {teamOption}
                </MenuItem>
              ))}
            </Select>
          </Box>
        </Box>
      </Box>

      {/* ===== Module control bar + stats (fixed height) ===== */}
      <Box sx={{ flexShrink: 0 }}>
        <HudToggleBar modules={modules} state={visible} onToggle={toggle} />

        <GamePanel open={visible.stats} accent="var(--primary)">
          <MissionStats insights={data?.insights} />
        </GamePanel>
      </Box>

      {/* ===== Main content deck (panels reflow width when siblings hide) ===== */}
      <div className="deck" style={{ marginTop: 12 }}>
        {hasBlockers && (
          <div className="deck-slot" data-on={visible.blockers} style={{ ["--w" as string]: "3" }}>
            <Item>
              <BlockersList blockers={data?.insights?.blockers} />
            </Item>
          </div>
        )}
        <div className="deck-slot" data-on={visible.team} style={{ ["--w" as string]: hasBlockers ? "5" : "7" }}>
          <Item>
            <TeamLoad team={data?.insights?.team} hasBlockers={hasBlockers} />
          </Item>
        </div>
        <div className="deck-slot" data-on={visible.copilot} style={{ ["--w" as string]: hasBlockers ? "4" : "5" }}>
          <SprintCopilot team={team} />
        </div>
      </div>
    </Box>
  );
}
