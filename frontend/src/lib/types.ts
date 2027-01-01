// Mirrors backend/app/api/schemas. Player-facing unless marked debug.
export type Entity = { id: string; name: string; description: string };
export type FactView = { predicate: string; args: (string | number)[]; text: string };
export type TimePoint = { time: number; label: string };
export type Composure = "calm" | "uneasy" | "shaken";
export type Difficulty = "easy" | "medium" | "hard";

export type Suspect = Entity & { composure: Composure; confessed: boolean };
export type CaseInfo = {
  case_id: string; difficulty: Difficulty; status: "open" | "solved" | "failed"; suspects: Suspect[];
  progress: { rooms_searched: string[]; evidence_found: number; questions_asked: number; confrontations: number; active_contradictions: number };
};
export type Briefing = {
  case_id: string; title: string; summary: string; victim: Entity; suspects: Entity[]; rooms: Entity[];
  doors: [string, string][]; times: TimePoint[]; murder_room_id: string; murder_window: TimePoint[];
  weapons: Entity[]; motives: Entity[]; house_rules: string[];
};
export type Claim = { id: string; speaker_id: string; modality: "assertion" | "belief"; status: "active" | "withdrawn"; fact: FactView; interaction_id: string };
export type Interaction = { id: string; kind: "question" | "evidence" | "confrontation"; suspect_id: string; prompt: string; answer: string; tone: string; claims: Claim[] };
export type Contradiction = { id: string; strength: "physical" | "testimony"; claim_ids: string[]; evidence_ids: string[]; suspect_ids: string[]; facts: FactView[]; explanation: string };
export type Evidence = { id: string; kind: string; found_in: string; fact: FactView; text: string };
export type TimelineEntry = { room_id: string; source: "evidence" | "claim"; source_id: string; speaker_id: string | null; status: "active" | "withdrawn" };
export type TimelineSlot = TimePoint & { state: "unknown" | "consistent" | "conflicting"; entries: TimelineEntry[] };
export type Timeline = { rows: { person_id: string; slots: TimelineSlot[] }[] };
export type Deductions = {
  proven: FactView[]; ambiguous: { question: string; options: FactView[] }[];
  explanations: { suspect_id: string; possible: boolean; explained_clue_ids: string[]; assumptions: string[]; ruled_out_by: string[] }[];
  best_explanation: string[];
};
export type AskResult = { interaction: Interaction; new_contradictions: Contradiction[] };
export type SearchResult = { room_id: string; found: Evidence[]; new_contradictions: Contradiction[] };
export type PresentResult = { interaction: Interaction; contradictions: Contradiction[] };
export type ConfrontResult = { response: "admit" | "repair" | "deflect"; interaction: Interaction; withdrawn_claim_ids: string[]; composure: Composure; confessed: boolean; new_contradictions: Contradiction[] };
export type Verdict = {
  verdict: "solved" | "failed"; culprit_correct: boolean; weapon_correct: boolean; motive_correct: boolean;
  proven_by_your_clues: boolean; explanation: string[];
  solution: { suspect_id: string; weapon_id: string; motive_id: string; time: TimePoint; room_id: string };
};
export type SaveFile = { format: "little-liars-save"; version: 1; case_id: string; payload: string };
export type Question =
  | { question: "location"; time: number } | { question: "observation"; room_id: string }
  | { question: "object"; weapon_id: string } | { question: "suspect"; about_id: string } | { question: "motive" };

// Debug only
export type Weighted = { fact: FactView; entrenchment: number };
export type NpcDebug = {
  suspect_id: string; is_killer: boolean; pressure: number; threshold: number; confessed: boolean;
  knowledge: FactView[]; beliefs: Weighted[]; detective_model: Weighted[];
  secret: { kind: string; time: number; strategy: string; revealed: boolean } | null;
  true_route: Record<string, string>; story: Record<string, string>; hidden_times: number[];
  plan: { name: string; cost: number; preconditions: string[]; add: string[]; delete: string[] }[]; revision_log: string[];
};
