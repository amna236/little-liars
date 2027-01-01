import type { AskResult, Briefing, CaseInfo, ConfrontResult, Contradiction, Deductions, Difficulty, Evidence, Interaction, NpcDebug, PresentResult, Question, SaveFile, SearchResult, Timeline, Verdict } from "./types";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/cases${path}`, body === undefined ? undefined : {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "offline", "Can't reach the game server. Check that it is running, then try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error?.code ?? "error",
      data?.error?.message ?? "Can't reach the game server. Check that it is running, then try again.");
  }
  return data as T;
}

export const api = {
  generate: (difficulty: Difficulty) => call<CaseInfo>("/generate", { difficulty }),
  restore: (save: SaveFile, overwrite: boolean) =>
    call<CaseInfo>("/import", { format: save.format, version: save.version, payload: save.payload, overwrite }),
  info: (id: string) => call<CaseInfo>(`/${id}`),
  briefing: (id: string) => call<Briefing>(`/${id}/briefing`),
  testimonies: (id: string) => call<{ interactions: Interaction[] }>(`/${id}/testimonies`).then((r) => r.interactions),
  evidence: (id: string) => call<{ evidence: Evidence[] }>(`/${id}/evidence`).then((r) => r.evidence),
  contradictions: (id: string) => call<{ contradictions: Contradiction[] }>(`/${id}/contradictions`).then((r) => r.contradictions),
  timeline: (id: string) => call<Timeline>(`/${id}/timeline`),
  deductions: (id: string) => call<Deductions>(`/${id}/deductions`),
  verdict: (id: string) => call<Verdict>(`/${id}/accusation`),
  mind: (id: string, who: string) => call<NpcDebug>(`/${id}/debug/npcs/${who}`),
  save: (id: string) => call<SaveFile>(`/${id}/export`),
  ask: (id: string, who: string, q: Question) => call<AskResult>(`/${id}/interrogate`, { suspect_id: who, ...q }),
  search: (id: string, room: string) => call<SearchResult>(`/${id}/evidence/search`, { room_id: room }),
  present: (id: string, who: string, evidence: string) => call<PresentResult>(`/${id}/evidence/${evidence}/present`, { suspect_id: who }),
  confront: (id: string, who: string, what: { contradiction_id?: string; evidence_ids?: string[] }) =>
    call<ConfrontResult>(`/${id}/confront`, { suspect_id: who, ...what }),
  accuse: (id: string, suspect_id: string, weapon_id: string, motive_id: string) =>
    call<Verdict>(`/${id}/accuse`, { suspect_id, weapon_id, motive_id }),
};
