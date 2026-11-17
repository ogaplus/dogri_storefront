"use client";

import { createContext, useContext, useMemo } from "react";

const ReadyToShipContext = createContext<ReadonlySet<string>>(new Set());

/** Handles of the products in Studio's "Ready to ship" collection, for the product cards. */
export function ReadyToShipProvider({ handles, children }: { handles: string[]; children: React.ReactNode }) {
  const key = handles.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the handle list's contents
  const value = useMemo(() => new Set(handles), [key]);
  return <ReadyToShipContext.Provider value={value}>{children}</ReadyToShipContext.Provider>;
}

export function useReadyToShip(handle: string): boolean {
  return useContext(ReadyToShipContext).has(handle);
}
