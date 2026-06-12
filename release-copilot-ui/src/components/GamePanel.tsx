import { type ReactNode } from "react";

interface GamePanelProps {
  /** Whether the panel is powered on (visible). Controlled by parent. */
  open: boolean;
  /** Accent color used for the power-down glow flash. */
  accent?: string;
  children: ReactNode;
}

/**
 * A controlled, header-less section wrapper that powers its content
 * on/off with a CRT-style animation: on close the body squishes to a
 * glowing horizontal line and flashes out; on open it snaps back with a
 * springy overshoot. Collapsed panels reclaim their layout space.
 */
export default function GamePanel({ open, accent = "var(--primary)", children }: GamePanelProps) {
  return (
    <div
      className="gpanel-stage"
      data-open={open}
      style={{ ["--gpanel-accent" as string]: accent }}
    >
      <div className="gpanel-clip">
        <div className="gpanel-body">{children}</div>
      </div>
    </div>
  );
}
