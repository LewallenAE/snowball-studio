"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

// Guest and signed-in drafts never share keys, even in the same browser tab.
export const DraftScope = createContext<string | null>("guest");

export function readTabDraft(key: string) {
  try {
    return sessionStorage.getItem("snowball-studio:resume:v1:" + key) ?? "";
  } catch {
    return "";
  }
}

export function writeTabDraft(key: string, value: string) {
  try {
    const item = "snowball-studio:resume:v1:" + key;
    if (value) sessionStorage.setItem(item, value);
    else sessionStorage.removeItem(item);
  } catch {
    // Restricted storage or quota: keep the in-memory editor usable.
  }
}

export function draftKey(...segments: (string | number)[]) {
  return JSON.stringify(segments);
}

export function useTabDraft(...segments: (string | number)[]) {
  const scope = useContext(DraftScope);
  const key = scope === null ? null : draftKey(scope, ...segments);
  const [state, setState] = useState<{ key: string; value: string }>();
  useEffect(() => {
    if (key !== null) setState({ key, value: readTabDraft(key) });
  }, [key]);
  const save = useCallback(
    (value: string) => {
      if (key === null) return;
      setState({ key, value });
      writeTabDraft(key, value);
    },
    [key],
  );
  const ready = key !== null && state?.key === key;
  return [ready ? state.value : "", save, ready] as const;
}
