import { useCallback, useEffect, useState } from "react";
import { WorkoutPlan } from "@/types";
import { getAllPlans, saveCustomPlan, deleteCustomPlan } from "@/lib/storage";

export function usePlans() {
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setPlans(await getAllPlans());
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    getAllPlans().then(items => {
      if (active) {
        setPlans(items);
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  const createPlan = useCallback(
    async (plan: WorkoutPlan) => {
      await saveCustomPlan(plan);
      await refresh();
    },
    [refresh]
  );

  const removePlan = useCallback(
    async (id: string) => {
      await deleteCustomPlan(id);
      await refresh();
    },
    [refresh]
  );

  return { plans, loading, refresh, createPlan, removePlan };
}
