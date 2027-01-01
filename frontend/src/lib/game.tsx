import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { api } from "./api";
import type { Briefing, CaseInfo, Entity } from "./types";

type Game = { id: string; briefing: Briefing; info: CaseInfo; name: (id: string) => string; color: (id: string) => string; closed: boolean };
const GameContext = createContext<Game | null>(null);

/** Suspect colours: distinct in hue and lightness; always shown next to a name or initial. */
const COLORS = ["#e2a54b", "#6fb7b0", "#d98a9b", "#9fb35c", "#a99be0"];

export function GameProvider({ id, children }: { id: string; children: ReactNode }) {
  const { data: briefing } = useSuspenseQuery({ queryKey: ["briefing", id], queryFn: () => api.briefing(id), staleTime: Infinity });
  const { data: info } = useSuspenseQuery({ queryKey: ["case", id, "info"], queryFn: () => api.info(id) });
  const value = useMemo<Game>(() => {
    const all: Entity[] = [...briefing.suspects, briefing.victim, ...briefing.rooms, ...briefing.weapons, ...briefing.motives];
    const names = new Map(all.map((e) => [e.id, e.name]));
    return {
      id, briefing, info, closed: info.status !== "open",
      name: (x) => names.get(x) ?? x,
      color: (x) => COLORS[briefing.suspects.findIndex((s) => s.id === x)] ?? "#ece3cf",
    };
  }, [id, briefing, info]);
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): Game {
  const game = useContext(GameContext);
  if (!game) throw new Error("useGame outside GameProvider");
  return game;
}

type Kind = "testimonies" | "evidence" | "contradictions" | "timeline" | "deductions";
type Data<K extends Kind> = Awaited<ReturnType<(typeof api)[K]>>;

/** One slice of the case. Refetched after every action that changes the case. */
export function useCase<K extends Kind>(kind: K) {
  const { id } = useGame();
  return useQuery<Data<K>>({ queryKey: ["case", id, kind], queryFn: () => api[kind](id) as Promise<Data<K>> });
}

/** Run a game action, then refresh everything it may have changed. */
export function useAction<A extends unknown[], R>(action: (id: string, ...args: A) => Promise<R>, onSuccess?: (result: R) => void) {
  const { id } = useGame();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: A) => action(id, ...args),
    // Here, not on mutate(): this still runs if the refresh removes the caller.
    onSuccess,
    onSettled: () => client.invalidateQueries({ queryKey: ["case", id] }),
  });
}

/** The name people go by. "Abdul" is only half of one. */
export const shortName = (name: string) => name.split(" ").slice(0, name.startsWith("Abdul ") ? 2 : 1).join(" ");
