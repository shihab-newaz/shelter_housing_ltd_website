"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface CrumbState {
  page: string | null;
  setPage(page: string | null): void;
}

const CrumbContext = createContext<CrumbState>({ page: null, setPage: () => {} });

export function CrumbProvider({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<string | null>(null);
  return <CrumbContext.Provider value={{ page, setPage }}>{children}</CrumbContext.Provider>;
}

export const useCrumb = () => useContext(CrumbContext).page;

/** Renders nothing; names the current page in the header breadcrumb (e.g. the inquirer's name). */
export function Crumb({ label }: { label: string }) {
  const { setPage } = useContext(CrumbContext);
  useEffect(() => {
    setPage(label);
    return () => setPage(null);
  }, [label, setPage]);
  return null;
}
