import type { Briefing } from "../lib/types";

export type Spot = [x: number, z: number];

/** Floor plans for the door patterns the case generator uses, by room order. */
const PLANS: Record<string, Spot[]> = {
  "01,05,12,14,23,34,45": [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [0, 1]],
  "01,03,12,23,24,35,45": [[0, 0], [0, 1], [1, 1], [1, 0], [2, 1], [2, 0]],
  "01,02,12,23,34,35,45": [[0, 0], [0, 1], [0.9, 0.5], [1.9, 0.5], [2.8, 0], [2.8, 1]],
};
const GAP: Spot = [3, 3.35];

/** Width of the whole house, walls included. */
export const houseWidth = (plan: Map<string, Spot>) => 2 * Math.max(...[...plan.values()].map(([x]) => Math.abs(x))) + 2.7;

export function floorPlan({ rooms, doors }: Pick<Briefing, "rooms" | "doors">): Map<string, Spot> {
  const index = new Map(rooms.map((r, i) => [r.id, i]));
  const key = doors.map(([a, b]) => [index.get(a)!, index.get(b)!].sort((x, y) => x - y).join("")).sort().join();
  const spots = PLANS[key] ?? rooms.map((_, i): Spot => {
    const angle = (i / rooms.length) * Math.PI * 2;
    return [1 + Math.cos(angle) * 1.1, 0.5 + Math.sin(angle) * 1.1];
  });
  const middle = (axis: 0 | 1) => (Math.min(...spots.map((s) => s[axis])) + Math.max(...spots.map((s) => s[axis]))) / 2;
  const [cx, cz] = [middle(0), middle(1)];
  return new Map(rooms.map((r, i) => [r.id, [(spots[i][0] - cx) * GAP[0], (spots[i][1] - cz) * GAP[1]]]));
}
