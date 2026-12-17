"use client";

import { useSyncExternalStore } from "react";

function useMedia(query: string, serverValue: boolean) {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", cb);
      return () => mql.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)", false);
export const useFinePointer = () => useMedia("(hover: hover) and (pointer: fine)", false);
export const useIsMobile = () => useMedia("(max-width: 767px)", false);

/** Synchronous check for effects (the hook reports `false` until hydration settles). */
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
