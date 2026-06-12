import { useEffect, useState } from "react";
import LightModeIcon from "@mui/icons-material/LightMode";
import DarkModeIcon from "@mui/icons-material/DarkMode";

type Theme = "dark" | "light";

const STORAGE_KEY = "arena-theme";

function getInitialTheme(): Theme {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") return attr;
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* ignore */
  }
  return "dark";
}

/**
 * Arcade-style segmented switch to flip between the dark "console" theme
 * and the light "arcade daylight" theme. Self-contained: writes the
 * `data-theme` attribute on <html> and persists the choice to localStorage.
 */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const isDark = theme === "dark";

  const segment = (active: boolean): React.CSSProperties => ({
    display: "flex",
    alignItems: "center",
    gap: 5,
    padding: "4px 10px",
    borderRadius: 8,
    fontFamily: "var(--display)",
    fontWeight: 700,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
    cursor: "pointer",
    userSelect: "none",
    transition: "all 0.2s ease",
    color: active ? "var(--on-accent)" : "var(--text-dim)",
    background: active
      ? "linear-gradient(135deg, var(--primary), var(--accent2))"
      : "transparent",
    boxShadow: active ? "0 0 12px var(--panel-glow)" : "none",
  });

  return (
    <div
      role="group"
      aria-label="Theme switcher"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: 4,
        borderRadius: 10,
        border: "1px solid var(--panel-border)",
        background: "var(--panel-bg)",
        boxShadow: "inset 0 0 14px var(--panel-glow)",
      }}
    >
      <div
        style={segment(isDark)}
        onClick={() => setTheme("dark")}
        aria-pressed={isDark}
        title="Night Mode"
      >
        <DarkModeIcon sx={{ fontSize: 14 }} />
        Night
      </div>
      <div
        style={segment(!isDark)}
        onClick={() => setTheme("light")}
        aria-pressed={!isDark}
        title="Day Mode"
      >
        <LightModeIcon sx={{ fontSize: 14 }} />
        Day
      </div>
    </div>
  );
}
