import { createContext, useContext, useMemo, useState, type PropsWithChildren } from "react";
import type { DashboardFilters } from "@bynder/shared-types";

interface FiltersContextValue {
  filters: DashboardFilters;
  setFilters: (filters: DashboardFilters) => void;
}

const FiltersContext = createContext<FiltersContextValue | null>(null);

export function FiltersProvider({ children }: PropsWithChildren) {
  const [filters, setFilters] = useState<DashboardFilters>(() => {
    const to = new Date();
    const from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
    return { from: from.toISOString(), to: to.toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, granularity: "day" };
  });
  const value = useMemo(() => ({ filters, setFilters }), [filters]);
  return <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>;
}

export function useFilters() {
  const value = useContext(FiltersContext);
  if (!value) throw new Error("useFilters must be used within FiltersProvider");
  return value;
}
