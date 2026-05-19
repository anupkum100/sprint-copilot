import { useEffect, useState } from "react";
import { fetchDashboard } from "../services/api";

export default function useDashboardData(team: string) {
  const [data, setData] = useState({} as any);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchDashboard(team)
      .then((res) => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [team]);

  return { data, loading };
}