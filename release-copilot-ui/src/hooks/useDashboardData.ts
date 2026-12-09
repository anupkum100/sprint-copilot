import { useCallback, useEffect, useRef, useState } from "react";
import { fetchDashboard } from "../services/api";

/** Default auto-refresh cadence: 15 minutes. */
const DEFAULT_INTERVAL = 15 * 60 * 1000;

export default function useDashboardData(
  team: string,
  intervalMs: number = DEFAULT_INTERVAL,
) {
  const [data, setData] = useState({} as any);
  const [loading, setLoading] = useState(true); // initial load only (drives full-screen overlay)
  const [refreshing, setRefreshing] = useState(false); // silent background refresh
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [error, setError] = useState<unknown>(null);

  // Monotonic id so only the latest request's result is applied (race-safe on team switch).
  const requestIdRef = useRef(0);
  // Whether we've completed at least one load for the current team (initial vs. background).
  const hasLoadedRef = useRef(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      const reqId = ++requestIdRef.current;

      // First paint shows the overlay; subsequent polls refresh silently in the background.
      if (hasLoadedRef.current) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await fetchDashboard(team, signal);
        if (reqId !== requestIdRef.current) return; // a newer request superseded this one
        setData(res.data);
        setError(null);
        setLastUpdated(new Date());
        hasLoadedRef.current = true;
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name === "CanceledError" || name === "AbortError") return; // expected on unmount/team switch
        if (reqId !== requestIdRef.current) return;
        setError(err);
        console.error(err);
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [team],
  );

  /** Manual, on-demand refresh (e.g. a "refresh" button). */
  const refresh = useCallback(() => load(), [load]);

  useEffect(() => {
    // New team => behave like a fresh initial load (overlay, not silent refresh).
    hasLoadedRef.current = false;

    const controller = new AbortController();
    load(controller.signal);

    let intervalId: ReturnType<typeof setInterval> | undefined;
    const startPolling = () => {
      if (intervalId == null && intervalMs > 0) {
        intervalId = setInterval(() => load(), intervalMs);
      }
    };
    const stopPolling = () => {
      if (intervalId != null) {
        clearInterval(intervalId);
        intervalId = undefined;
      }
    };

    // Don't poll a hidden tab; catch up immediately when the user returns.
    const handleVisibility = () => {
      if (document.hidden) {
        stopPolling();
      } else {
        load();
        startPolling();
      }
    };

    if (!document.hidden) startPolling();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      controller.abort();
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [load, intervalMs]);

  return { data, loading, refreshing, lastUpdated, error, refresh };
}