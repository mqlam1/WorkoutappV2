import { useCallback, useEffect, useState } from "react";
import { WorkoutSession } from "@/types";
import { getSessions, deleteSession as deleteSessionStorage } from "@/lib/storage";

export function useSessions() {
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setSessions(await getSessions());
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    getSessions().then(items => {
      if (active) {
        setSessions(items);
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  const removeSession = useCallback(
    async (id: string) => {
      await deleteSessionStorage(id);
      await refresh();
    },
    [refresh]
  );

  return { sessions, loading, refresh, removeSession };
}
