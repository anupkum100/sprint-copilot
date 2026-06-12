import { type ReactNode } from "react";

export interface HudModule {
  /** Unique key matching the visibility-state map. */
  key: string;
  /** Short uppercase label shown on the chip. */
  label: string;
  /** Small icon/symbol. */
  icon: ReactNode;
  /** Accent color (drives glow + LED). */
  accent: string;
}

interface HudToggleBarProps {
  modules: HudModule[];
  /** Map of key -> visible. */
  state: Record<string, boolean>;
  onToggle: (key: string) => void;
}

/**
 * Compact "module control" strip — a single row of angular sci-fi toggle
 * chips, each with a status LED. Acts like the power switches on a game
 * console HUD: lit = section visible, dim = hidden. Replaces bulky
 * per-section header bars to save space.
 */
export default function HudToggleBar({ modules, state, onToggle }: HudToggleBarProps) {
  const liveCount = modules.filter((m) => state[m.key]).length;

  return (
    <div className="hud-modules" role="group" aria-label="Toggle dashboard sections">
      <span className="hud-modules-tag">
        ◈ MODULES <span className="hud-modules-count">{liveCount}/{modules.length}</span>
      </span>

      {modules.map((m) => {
        const on = !!state[m.key];
        return (
          <button
            key={m.key}
            type="button"
            className="hud-mod"
            data-on={on}
            aria-pressed={on}
            title={`${on ? "Hide" : "Show"} ${m.label}`}
            style={{ ["--mod-accent" as string]: m.accent }}
            onClick={() => onToggle(m.key)}
          >
            <span className="hud-mod-icon">{m.icon}</span>
            <span className="hud-mod-label">{m.label}</span>
            <span className="hud-mod-led" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
