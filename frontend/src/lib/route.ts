import { useSyncExternalStore } from "react";

export const VIEWS = ["house", "question", "board", "timeline", "assistant", "notes", "mind", "accuse", "briefing", "intro"] as const;
export type View = (typeof VIEWS)[number];
export type Route = { caseId: string | null; view: View; focus: string | null };

const listen = (f: () => void) => { window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); };

/** Hash routes, so every screen has a link and Back works: #/case/{id}/{view}/{focus} */
export function useRoute(): Route {
  const hash = useSyncExternalStore(listen, () => window.location.hash);
  const [, kind, id, view, focus] = hash.split("/");
  return kind === "case" && id
    ? { caseId: id, view: VIEWS.find((v) => v === view) ?? "house", focus: focus ? decodeURIComponent(focus) : null }
    : { caseId: null, view: "house", focus: null };
}

export const link = (id: string, view: View, focus?: string) => `#/case/${id}/${view}${focus ? `/${encodeURIComponent(focus)}` : ""}`;
export const go = (hash: string) => { window.location.hash = hash; };
