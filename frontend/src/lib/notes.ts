import { shortName, useCase, useGame } from "./game";
import { to12h } from "./speech";
import type { Contradiction } from "./types";

/** "points" at the suspect, speaks "for" them, is "weak" either way, or is still "unknown". */
export type Check = { state: "points" | "for" | "weak" | "unknown"; text: string; thing?: string };
export type SuspectNotes = { id: string; motive: Check; weapon: Check; alibi: Check; score: number; lies: Contradiction[]; claimedRooms: string[] };
export type Notes = { time?: number; weapon?: string; suspects: SuspectNotes[]; asked: (who: string, prompt: string) => boolean };

/** Motive, weapon, alibi: sorts what the player has already found. It does no reasoning beyond that. */
export function useNotes(): Notes | null {
  const { briefing: b, info, name } = useGame();
  const evidence = useCase("evidence").data;
  const log = useCase("testimonies").data;
  const conflicts = useCase("contradictions").data;
  const rows = useCase("timeline").data?.rows;
  if (!evidence || !log || !conflicts || !rows) return null;
  const claims = log.flatMap((i) => i.claims).filter((c) => c.status === "active" && c.modality === "assertion");
  const fromEvidence = evidence.map((e) => e.fact);
  const known = [...fromEvidence, ...claims.map((c) => c.fact)];
  const first = (predicate: string) => fromEvidence.find((f) => f.predicate === predicate)?.args[0];
  const time = first("murder_time") as number | undefined;
  const weapon = first("murder_weapon") as string | undefined;
  const prompts = new Set(log.map((i) => `${i.suspect_id}|${to12h(i.prompt)}`));

  const suspects = b.suspects.map(({ id }): SuspectNotes => {
    const about = (predicate: string) => known.find((f) => f.predicate === predicate && f.args[0] === id);
    const mine = claims.filter((c) => c.speaker_id === id);
    const lies = conflicts.filter((c) => mine.some((m) => c.claim_ids.includes(m.id)));
    const found = about("motive");
    const motive: Check = found ? { state: "points", text: name(String(found.args[1])), thing: String(found.args[1]) }
      : about("no_motive") ? { state: "weak", text: "Says they had none" } : { state: "unknown", text: "Not known yet" };
    const held = known.some((f) => ["handled", "has"].includes(f.predicate) && f.args[0] === id && f.args[1] === weapon);
    const weaponCheck: Check = !weapon ? { state: "unknown", text: "Find the weapon first" }
      : held ? { state: "points", text: `Touched the ${name(weapon).toLowerCase()}`, thing: weapon }
      : known.some((f) => f.predicate === "unseen" && f.args[0] === id && f.args[1] === weapon) ? { state: "weak", text: "Says they never saw it" } : { state: "unknown", text: "Nothing links them to it" };

    const entries = time ? rows.find((r) => r.person_id === id)!.slots[time - 1].entries : [];
    const now = entries.filter((e) => e.status === "active");
    const own = entries.filter((e) => e.speaker_id === id);
    const camera = now.find((e) => e.source === "evidence");
    const said = now.find((e) => e.speaker_id === id);
    const witness = said && now.find((e) => e.speaker_id && e.speaker_id !== id && e.room_id === said.room_id);
    const caught = lies.some((c) => c.facts.some((f) => f.predicate === "at" && f.args[0] === id && f.args[2] === time));
    const alibi: Check = !time ? { state: "unknown", text: "Find the time of death first" }
      : now.some((e) => e.room_id === b.murder_room_id) ? { state: "points", text: "Was in the murder room" }
      : camera ? { state: "for", text: `On camera in the ${name(camera.room_id).toLowerCase()}`, thing: camera.room_id }
      : caught ? { state: "points", text: "Caught lying about it" }
      : own.some((e) => e.status === "withdrawn") ? { state: "points", text: "Changed their story" }
      : witness ? { state: "for", text: `${shortName(name(witness.speaker_id!))} saw them in the ${name(said.room_id).toLowerCase()}`, thing: said.room_id }
      : said ? { state: "weak", text: `Only their word: ${name(said.room_id).toLowerCase()}`, thing: said.room_id }
      : prompts.has(`${id}|Where were you at ${b.times[time - 1].label}?`) ? { state: "weak", text: "Won't say where they were" }
      : { state: "unknown", text: "Not asked yet" };
    const confessed = info.suspects.find((s) => s.id === id)?.confessed;
    return { id, motive, weapon: weaponCheck, alibi, lies, claimedRooms: [...new Set(own.map((e) => e.room_id))], score: confessed ? 3 : [motive, weaponCheck, alibi].filter((c) => c.state === "points").length };
  });
  return { time, weapon, suspects, asked: (who, prompt) => prompts.has(`${who}|${prompt}`) };
}
