import type * as THREE from "three";
import { ball, box, cap, cyl, fuse, ring, type Part } from "./build";

/** Rooms are 2.3 units wide. Doors open in the middle of each side, and people stand along the front, so
 *  furniture keeps to the back and the corners. `solid` is lit by the room; `lamps` shine by themselves. */
type Room = { wall: string; solid: Part[]; lamps: Part[] };
const [WOOD, DARK, PALE, BRASS, IRON] = ["#7a5232", "#3f2a1c", "#cfc3a6", "#c39a4a", "#3b4044"];
const [FLAME, SHADE, NIGHT] = ["#ffc36b", "#f1d79c", "#28455c"];
const BOOKS = ["#8d3a32", "#2f5d62", "#b98b3e", "#4a5a35", "#5b3f63", "#a56a3a", "#d0c09a", "#34445e"];
/** The same "random" arrangement every time. */
const some = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

const legs = (x: number, z: number, w: number, d: number, h: number, color = DARK, t = 0.035) => [-1, 1].flatMap((i) => [-1, 1].map((j) => box(x + i * (w / 2 - t), 0, z + j * (d / 2 - t), t, h, t, color)));
const table = (x: number, z: number, w: number, d: number, h: number, color = WOOD) => [box(x, h, z, w, 0.035, d, color), ...legs(x, z, w, d, h)];
const rug = (x: number, z: number, w: number, d: number, color: string, edge: string) => [box(x, 0, z, w, 0.008, d, edge), box(x, 0.004, z, w - 0.09, 0.008, d - 0.09, color), box(x, 0.008, z, w - 0.3, 0.007, d - 0.3, edge), box(x, 0.012, z, w - 0.35, 0.006, d - 0.35, color)];
const window_ = (x: number, w = 0.42): [Part[], Part[]] => [[box(x, 0.36, -1.1, w + 0.08, 0.5, 0.03, DARK), box(x, 0.39, -1.075, 0.02, 0.44, 0.02, DARK), box(x, 0.6, -1.075, w, 0.02, 0.02, DARK)], [box(x, 0.39, -1.09, w, 0.44, 0.03, NIGHT)]];
const candle = (x: number, y: number, z: number): [Part[], Part[]] => [[cyl(x, y, z, 0.03, 0.035, 0.015, BRASS), cyl(x, y + 0.015, z, 0.012, 0.012, 0.07, PALE, 8)], [ball(x, y + 0.105, z, 0.014, FLAME, [0.8, 1.6, 0.8], 8)]];
const floorLamp = (x: number, z: number): [Part[], Part[]] => [[cyl(x, 0, z, 0.08, 0.09, 0.02, BRASS), cyl(x, 0, z, 0.011, 0.011, 0.72, BRASS, 8)], [cyl(x, 0.68, z, 0.07, 0.13, 0.16, SHADE, 16)]];
const armchair = (x: number, z: number, color: string, turn: number) => {
  const at = (dx: number, dz: number): [number, number] => [x + dx * Math.cos(turn) + dz * Math.sin(turn), z - dx * Math.sin(turn) + dz * Math.cos(turn)];
  const piece = (dx: number, y: number, dz: number, w: number, h: number, d: number, c = color) => { const [px, pz] = at(dx, dz); return box(px, y, pz, w, h, d, c, [0, turn, 0]); };
  return [piece(0, 0.05, 0, 0.34, 0.14, 0.32), piece(0, 0.19, 0.02, 0.24, 0.04, 0.26, "#a8564a"), piece(0, 0.1, -0.15, 0.34, 0.36, 0.08), piece(-0.16, 0.1, 0.02, 0.07, 0.19, 0.3), piece(0.16, 0.1, 0.02, 0.07, 0.19, 0.3)];
};
function bookcase(x: number, w: number, seed: number, h = 0.92): Part[] {
  const parts = [box(x, 0, -1.09, w, h, 0.03, DARK), box(x - w / 2, 0, -0.99, 0.03, h, 0.2, WOOD), box(x + w / 2, 0, -0.99, 0.03, h, 0.2, WOOD), box(x, h, -0.99, w + 0.07, 0.03, 0.23, WOOD)];
  for (let shelf = 0; shelf < 4; shelf++) {
    const y = 0.03 + (shelf * h) / 4;
    parts.push(box(x, y - 0.02, -0.99, w, 0.018, 0.19, WOOD));
    for (let at = x - w / 2 + 0.03, i = 0; at < x + w / 2 - 0.05; i++) {
      const n = seed + shelf * 31 + i;
      const thick = 0.022 + some(n) * 0.022;
      if (some(n + 7) > 0.1) parts.push(box(at + thick / 2, y, -0.98, thick, 0.12 + some(n + 3) * 0.06, 0.12, BOOKS[Math.floor(some(n + 5) * BOOKS.length)]));
      at += thick + 0.003;
    }
  }
  return parts;
}
const painting = (x: number, y: number, w: number, h: number, back: string, shapes: Part[]) => [box(x, y, -1.095, w + 0.07, h + 0.07, 0.03, BRASS), box(x, y + 0.035, -1.08, w, h, 0.02, back), ...shapes];
const plant = (x: number, z: number, size: number, leaf = "#4f8a4a") => {
  const parts = [cyl(x, 0, z, 0.1 * size, 0.07 * size, 0.15 * size, "#a4593a"), cyl(x, 0.14 * size, z, 0.09 * size, 0.09 * size, 0.012, "#2c1d14")];
  for (let i = 0; i < 9; i++) { const a = i * 2.4; const r = (0.05 + 0.012 * i) * size; parts.push(ball(x + Math.cos(a) * r, (0.2 + i * 0.045) * size, z + Math.sin(a) * r, 0.075 * size, i % 2 ? leaf : "#3b6e3f", [1, 0.65, 1], 7)); }
  return parts;
};
const barrel = (x: number, y: number, z: number, r = 0.15) => [cyl(x, y, z, r * 0.86, r * 0.86, 0.36, "#80552f", 14), cyl(x, y + 0.09, z, r, r, 0.18, "#8a5d35", 14), cyl(x, y + 0.075, z, r * 1.02, r * 1.02, 0.02, IRON, 14), cyl(x, y + 0.265, z, r * 1.02, r * 1.02, 0.02, IRON, 14)];
const crate = (x: number, y: number, z: number, s: number, turn: number) => [box(x, y, z, s, s, s, "#8b6a42", [0, turn, 0]), box(x, y + s * 0.42, z, s * 1.03, s * 0.12, s * 1.03, "#6a4d2c", [0, turn, 0])];
const both = (...pairs: [Part[], Part[]][]): [Part[], Part[]] => [pairs.flatMap((p) => p[0]), pairs.flatMap((p) => p[1])];

const ROOMS: Record<string, () => Room> = {
  library: () => {
    const [solid, lamps] = both(floorLamp(0.98, -0.6), candle(-0.72, 0.3, -0.36));
    return { wall: "#3b4a3c", lamps, solid: [...solid, ...bookcase(-0.7, 0.78, 1), ...bookcase(0.62, 0.78, 200), ...rug(0.1, 0.1, 1.3, 1, "#6d2f2b", "#b98b3e"), ...armchair(0.72, -0.42, "#6f3029", -0.5),
      cyl(-0.72, 0, -0.4, 0.03, 0.12, 0.27, DARK), cyl(-0.72, 0.27, -0.4, 0.2, 0.2, 0.025, WOOD, 18), box(-0.78, 0.295, -0.43, 0.12, 0.02, 0.15, "#8d3a32", [0, 0.3, 0]), box(-0.62, 0.295, -0.44, 0.08, 0.012, 0.12, PALE, [0, -0.3, 0]),
      cyl(-0.98, 0, 0.45, 0.03, 0.09, 0.2, DARK), ball(-0.98, 0.32, 0.45, 0.115, "#3d6f86", undefined, 14), ring(-0.98, 0.32, 0.45, 0.135, 0.008, BRASS, [0, 0, 0.4]),
      // A ladder leaning on the shelves.
      box(0.32, 0, -0.84, 0.02, 0.95, 0.025, WOOD, [-0.16, 0, 0]), box(0.5, 0, -0.84, 0.02, 0.95, 0.025, WOOD, [-0.16, 0, 0]), ...[0.15, 0.33, 0.51, 0.69].map((y) => box(0.41, y, -0.76 - y * 0.16, 0.18, 0.018, 0.02, WOOD))] };
  },
  kitchen: () => {
    const [solid, lamps] = window_(-0.25, 0.36);
    const tiles = Array.from({ length: 64 }, (_, i) => [i % 8, Math.floor(i / 8)]).filter(([x, z]) => (x + z) % 2).map(([x, z]) => box(-0.98 + x * 0.28, 0, -0.98 + z * 0.28, 0.275, 0.004, 0.275, "#8d8778"));
    return { wall: "#4d5a50", lamps: [...lamps, cyl(-0.77, 0.43, -0.93, 0.05, 0.05, 0.006, "#ff7a3c", 14)], solid: [...solid, ...tiles,
      // Counter along the back and down the left side, with a sink, a stove and hanging pans.
      box(-0.45, 0, -0.93, 1.2, 0.4, 0.34, "#5d7a78"), box(-0.45, 0.4, -0.92, 1.24, 0.03, 0.38, PALE), box(-0.94, 0, -0.52, 0.32, 0.4, 0.5, "#5d7a78"), box(-0.93, 0.4, -0.52, 0.36, 0.03, 0.52, PALE),
      ...[-0.25, 0.02].map((x) => box(x, 0.06, -0.755, 0.22, 0.28, 0.012, "#49625f")), ...[-0.25, 0.02].map((x) => box(x + 0.07, 0.2, -0.745, 0.012, 0.07, 0.012, BRASS)),
      box(-0.77, 0.02, -0.75, 0.3, 0.36, 0.02, IRON), box(-0.77, 0.1, -0.738, 0.2, 0.14, 0.01, "#1b1d1f"), box(-0.77, 0.42, -0.93, 0.3, 0.015, 0.3, "#24282b"), cyl(-0.77, 0.44, -0.93, 0.075, 0.07, 0.1, "#8a4b2c", 14), box(-0.77, 0.52, -0.84, 0.02, 0.015, 0.12, IRON),
      box(-0.24, 0.425, -0.92, 0.24, 0.012, 0.2, IRON), cyl(-0.24, 0.43, -1.04, 0.01, 0.01, 0.13, BRASS, 8), box(-0.24, 0.55, -1, 0.015, 0.015, 0.09, BRASS),
      box(0.02, 0.43, -0.9, 0.16, 0.02, 0.11, WOOD), ball(0.02, 0.47, -0.9, 0.035, "#b43b2c"), ball(-0.95, 0.47, -0.45, 0.04, "#d3a13c"), ball(-0.9, 0.465, -0.38, 0.035, "#6f8f3d"),
      // Fridge, table and stools.
      box(0.86, 0, -0.9, 0.38, 0.88, 0.38, "#d8d2c0"), box(0.86, 0.56, -0.705, 0.36, 0.012, 0.01, IRON), box(0.72, 0.6, -0.7, 0.015, 0.16, 0.02, IRON), box(0.72, 0.32, -0.7, 0.015, 0.18, 0.02, IRON),
      ...table(0.3, -0.22, 0.62, 0.4, 0.28), cyl(0.3, 0.315, -0.22, 0.09, 0.05, 0.05, "#7f9aa0", 14), ball(0.27, 0.38, -0.22, 0.035, "#b43b2c"), ball(0.33, 0.38, -0.2, 0.035, "#d3a13c"),
      ...[[-0.12, -0.2], [0.72, -0.24]].flatMap(([x, z]) => [cyl(x, 0.17, z, 0.08, 0.08, 0.03, WOOD), cyl(x, 0, z, 0.02, 0.06, 0.17, DARK)]),
      box(0.35, 0.78, -1.08, 0.5, 0.02, 0.04, IRON), ...[0.18, 0.35, 0.52].flatMap((x, i) => [box(x, 0.68, -1.06, 0.012, 0.1, 0.01, IRON), cyl(x, 0.6, -1.06, 0.05 + i * 0.012, 0.05 + i * 0.012, 0.025, i % 2 ? "#8a4b2c" : "#52585c", 14, [Math.PI / 2, 0, 0])])] };
  },
  study: () => {
    const [solid, lamps] = both(window_(0.1), candle(0.98, 0.52, -0.95));
    return { wall: "#47402f", lamps: [...lamps, cap(0.44, 0.44, -0.56, 0.07, "#8fd6a0", 0.5)], solid: [...solid, ...rug(0.1, -0.1, 1.4, 1, "#2f4a4f", "#a98a4c"),
      box(0.1, 0.3, -0.52, 0.95, 0.04, 0.44, WOOD), box(-0.24, 0, -0.52, 0.24, 0.3, 0.38, DARK), box(0.44, 0, -0.52, 0.24, 0.3, 0.38, DARK), ...[0.05, 0.14, 0.23].flatMap((y) => [-0.24, 0.44].map((x) => box(x, y, -0.325, 0.04, 0.012, 0.012, BRASS))),
      box(0.12, 0.341, -0.45, 0.26, 0.004, 0.18, "#2f5d42"), box(0.08, 0.345, -0.45, 0.12, 0.004, 0.15, PALE, [0, 0.2, 0]), box(0.2, 0.345, -0.43, 0.1, 0.005, 0.13, "#e6dbc1", [0, -0.25, 0]), cyl(0.44, 0.34, -0.56, 0.035, 0.045, 0.015, BRASS), cyl(0.44, 0.35, -0.56, 0.008, 0.008, 0.1, BRASS, 6),
      // Typewriter and chair.
      box(-0.2, 0.34, -0.5, 0.2, 0.05, 0.17, "#24282b"), box(-0.2, 0.39, -0.55, 0.22, 0.04, 0.05, IRON), box(-0.2, 0.41, -0.56, 0.12, 0.09, 0.004, PALE, [-0.2, 0, 0]),
      cyl(0.12, 0, -0.12, 0.02, 0.11, 0.18, IRON), box(0.12, 0.18, -0.12, 0.26, 0.05, 0.24, "#7a2f2b"), box(0.12, 0.23, -0.01, 0.25, 0.26, 0.04, "#7a2f2b"),
      ...bookcase(-0.72, 0.5, 90), box(0.98, 0, -0.92, 0.26, 0.52, 0.3, "#5a6560"), ...[0.05, 0.21, 0.37].flatMap((y) => [box(0.98, y, -0.765, 0.23, 0.14, 0.012, "#6d7973"), box(0.98, y + 0.07, -0.75, 0.07, 0.012, 0.012, BRASS)]),
      ...painting(0.62, 0.52, 0.34, 0.26, "#b9a66f", [box(0.55, 0.6, -1.065, 0.1, 0.09, 0.006, "#6f8a5a"), box(0.69, 0.66, -1.065, 0.09, 0.08, 0.006, "#6f8a5a"), box(0.62, 0.59, -1.062, 0.006, 0.18, 0.006, "#8d3a32", [0, 0, 0.7])])] };
  },
  ballroom: () => {
    const stands = both(...[[-0.18, -0.95], [1, -0.35]].flatMap(([x, z]) => [-0.07, 0, 0.07].map((d) => candle(x + d, d ? 0.62 : 0.68, z))), window_(0.42, 0.34));
    const checks = Array.from({ length: 36 }, (_, i) => [i % 6, Math.floor(i / 6)]).filter(([x, z]) => (x + z) % 2).map(([x, z]) => box(-0.45 + x * 0.24, 0, -0.28 + z * 0.24, 0.235, 0.006, 0.235, "#9a8f7b"));
    return { wall: "#513a44", lamps: stands[1], solid: [...stands[0], ...checks, box(0.15, 0, 0.32, 1.5, 0.003, 1.5, "#4a3a36"),
      // A grand piano with its lid up.
      box(-0.72, 0.22, -0.62, 0.62, 0.13, 0.34, "#17181c"), cyl(-0.62, 0.22, -0.8, 0.2, 0.2, 0.13, "#17181c", 20), box(-0.72, 0.23, -0.42, 0.56, 0.06, 0.12, "#17181c"), box(-0.72, 0.29, -0.41, 0.52, 0.012, 0.09, "#efe8d6"), ...Array.from({ length: 9 }, (_, i) => box(-0.94 + i * 0.055, 0.3, -0.43, 0.018, 0.012, 0.05, "#111214")),
      box(-0.78, 0.36, -0.74, 0.5, 0.02, 0.44, "#22242a", [-0.75, 0, 0]), box(-0.72, 0.36, -0.52, 0.2, 0.12, 0.012, PALE, [-0.25, 0, 0]), ...[[-0.97, -0.5], [-0.47, -0.5], [-0.62, -0.92]].map(([x, z]) => cyl(x, 0, z, 0.02, 0.015, 0.22, "#17181c", 8)), ...table(-0.72, -0.18, 0.34, 0.14, 0.15, "#7a2f2b"),
      ...[[-0.18, -0.95], [1, -0.35]].flatMap(([x, z]) => [cyl(x, 0, z, 0.02, 0.08, 0.05, BRASS), cyl(x, 0, z, 0.012, 0.012, 0.66, BRASS, 8), box(x, 0.6, z, 0.17, 0.014, 0.014, BRASS)]),
      ...[0.17, 0.67].map((x) => box(x, 0.12, -1.06, 0.12, 0.84, 0.06, "#8d2f33")), box(0.42, 0.93, -1.05, 0.66, 0.06, 0.07, "#8d2f33"),
      // Gramophone.
      ...table(0.98, -0.88, 0.26, 0.26, 0.3), box(0.98, 0.335, -0.88, 0.18, 0.08, 0.18, WOOD), cyl(0.98, 0.415, -0.88, 0.07, 0.07, 0.01, "#111214", 16), cyl(0.92, 0.44, -0.92, 0.12, 0.02, 0.18, BRASS, 14, [0.5, 0, 0.35])] };
  },
  conservatory: () => {
    const panes = [-0.8, -0.4, 0, 0.4, 0.8];
    return { wall: "#3f5a48", lamps: panes.map((x) => box(x, 0.16, -1.1, 0.35, 0.74, 0.03, NIGHT)), solid: [...[-1, -0.6, -0.2, 0.2, 0.6, 1].map((x) => box(x, 0.12, -1.09, 0.03, 0.84, 0.045, PALE)), box(0, 0.52, -1.085, 2.1, 0.022, 0.04, PALE), box(0, 0.12, -1.08, 2.1, 0.03, 0.06, PALE),
      ...plant(-0.88, -0.82, 1.35), ...plant(-0.5, -0.9, 0.9, "#7da04a"), ...plant(0.9, -0.84, 1.4), ...plant(-0.95, -0.38, 0.8, "#7da04a"), ...plant(1, 0.42, 0.75),
      // Fountain.
      cyl(0.32, 0, -0.6, 0.27, 0.29, 0.12, "#a9a596", 18), cyl(0.32, 0.105, -0.6, 0.23, 0.23, 0.02, "#4f8fa0", 18), cyl(0.32, 0.1, -0.6, 0.03, 0.05, 0.2, "#a9a596"), cyl(0.32, 0.3, -0.6, 0.12, 0.05, 0.05, "#a9a596", 16), ball(0.32, 0.37, -0.6, 0.035, "#7fc0cf"),
      // Bench, flower bed and watering can.
      ...table(-0.42, -0.42, 0.52, 0.18, 0.17, "#a98356"), box(-0.42, 0.26, -0.5, 0.52, 0.09, 0.025, "#a98356"), box(0.86, 0, -0.32, 0.4, 0.1, 0.24, "#6a4d2c"), box(0.86, 0.09, -0.32, 0.36, 0.02, 0.2, "#2c1d14"),
      ...Array.from({ length: 10 }, (_, i) => [0.71 + (i % 5) * 0.075, -0.38 + Math.floor(i / 5) * 0.11, i] as const).flatMap(([x, z, i]) => [cyl(x, 0.1, z, 0.005, 0.005, 0.08, "#4f8a4a", 5), ball(x, 0.2, z, 0.026, ["#d9695f", "#e9c25a", "#c48ad0"][i % 3], undefined, 7)]),
      cyl(-0.95, 0, 0.1, 0.06, 0.07, 0.11, "#6d8a8c"), cyl(-0.86, 0.05, 0.1, 0.012, 0.018, 0.13, "#6d8a8c", 6, [0, 0, -0.9])] };
  },
  cellar: () => {
    const [solid, lamps] = both(candle(0.42, 0.3, -0.72), candle(-0.98, 0.36, -0.35));
    const rack = [box(-0.62, 0, -1.09, 0.8, 0.86, 0.02, DARK), ...[-1.02, -0.22].map((x) => box(x, 0, -0.98, 0.03, 0.88, 0.24, WOOD)), ...[0, 0.21, 0.42, 0.63, 0.85].map((y) => box(-0.62, y, -0.98, 0.8, 0.02, 0.24, WOOD))];
    const bottles = Array.from({ length: 28 }, (_, i) => i).filter((i) => some(i + 40) > 0.12).map((i) => cyl(-0.96 + (i % 7) * 0.113, 0.06 + Math.floor(i / 7) * 0.21, -0.97, 0.018, 0.04, 0.2, ["#2f5240", "#5b2330", "#3f3a23"][i % 3], 9, [Math.PI / 2, 0, 0]));
    return { wall: "#40424a", lamps, solid: [...solid, ...rack, ...bottles, ...barrel(0.86, 0, -0.9), ...barrel(0.5, 0, -0.94, 0.14), ...barrel(0.92, 0.37, -0.92, 0.13), ...barrel(0.96, 0, -0.48, 0.14),
      ...crate(0.42, 0, -0.7, 0.28, 0.2), ...crate(-0.98, 0, -0.4, 0.26, 0.1), box(-0.98, 0.29, -0.35, 0.2, 0.06, 0.16, "#6a4d2c"),
      ...table(-0.32, -0.42, 0.5, 0.26, 0.26, "#6a4d2c"), cyl(-0.42, 0.295, -0.42, 0.016, 0.036, 0.17, "#2f5240", 9), cyl(-0.26, 0.295, -0.4, 0.03, 0.02, 0.06, "#8b9aa0", 9), ...Array.from({ length: 9 }, (_, i) => box(-0.9 + some(i) * 1.8, 0, -0.55 + some(i + 20) * 0.9, 0.16, 0.004, 0.11, "#5a5b60", [0, some(i + 9) * 3, 0]))] };
  },
  gallery: () => {
    const sun = ball(-0.6, 0.72, -1.066, 0.05, "#e9c25a", [1, 1, 0.15]);
    return { wall: "#4a4d59", lamps: [-0.72, 0, 0.72].map((x) => box(x, 0.9, -1.05, 0.22, 0.018, 0.04, SHADE)), solid: [
      ...painting(-0.72, 0.42, 0.42, 0.34, "#7fa3ad", [sun, box(-0.72, 0.455, -1.066, 0.42, 0.12, 0.008, "#4f7a58"), ball(-0.82, 0.57, -1.066, 0.1, "#3f6245", [1, 0.7, 0.1])]),
      ...painting(0, 0.38, 0.32, 0.42, "#6a2f35", [ball(0, 0.68, -1.066, 0.065, "#d3a27a", [0.85, 1.1, 0.15]), cap(0, 0.7, -1.066, 0.072, "#241a16", 0.45), box(0, 0.42, -1.066, 0.2, 0.17, 0.01, "#23303b")]),
      ...painting(0.72, 0.42, 0.42, 0.34, "#e0d6bd", [box(0.62, 0.52, -1.066, 0.14, 0.18, 0.008, "#b4483a"), box(0.78, 0.6, -1.066, 0.16, 0.12, 0.009, "#2f5d82"), box(0.7, 0.47, -1.064, 0.24, 0.05, 0.009, "#d9a93f"), ring(0.8, 0.52, -1.064, 0.05, 0.008, "#24282b")]),
      // Bust and vase on plinths behind a rope, and a bench to look from.
      box(0.84, 0, -0.48, 0.26, 0.36, 0.26, "#c9c4b4"), box(0.84, 0.36, -0.48, 0.3, 0.025, 0.3, "#dcd7c7"), ball(0.84, 0.43, -0.48, 0.1, "#e7e2d4", [1.15, 0.6, 0.7]), cyl(0.84, 0.44, -0.48, 0.03, 0.04, 0.1, "#e7e2d4"), ball(0.84, 0.59, -0.48, 0.07, "#e7e2d4", [0.85, 1.1, 0.95]), cap(0.84, 0.6, -0.49, 0.075, "#d5cfbe", 0.45),
      box(-0.88, 0, -0.5, 0.24, 0.32, 0.24, "#c9c4b4"), cyl(-0.88, 0.32, -0.5, 0.03, 0.05, 0.03, "#2f5d82", 14), ball(-0.88, 0.42, -0.5, 0.085, "#3f78a3", [1, 1.1, 1]), cyl(-0.88, 0.49, -0.5, 0.05, 0.03, 0.07, "#2f5d82", 14), ring(-0.88, 0.42, -0.5, 0.086, 0.007, "#e7d9a8", [Math.PI / 2, 0, 0]),
      ...[-0.42, 0, 0.42].flatMap((x) => [cyl(x, 0, -0.76, 0.012, 0.05, 0.3, BRASS), ball(x, 0.31, -0.76, 0.02, BRASS)]), ...[-0.21, 0.21].map((x) => cyl(x, 0.05, -0.76, 0.014, 0.014, 0.4, "#8d2f33", 8, [0, 0, Math.PI / 2])),
      box(-0.05, 0.13, -0.25, 0.6, 0.06, 0.2, "#7a2f2b"), ...legs(-0.05, -0.25, 0.58, 0.2, 0.13)] };
  },
  lounge: () => {
    const lamp = floorLamp(-0.98, -0.92);
    return { wall: "#54403a", lamps: [...lamp[1], ...[[0.7, 0.12, 0.05], [0.78, 0.15, 0.065], [0.86, 0.11, 0.045]].map(([x, y, r]) => ball(x, y, -0.94, r, "#ff8b3a", [0.8, 1.5, 0.5], 8)), ball(0.78, 0.11, -0.9, 0.035, "#ffd98a", [0.8, 1.6, 0.6], 8)], solid: [...lamp[0], ...rug(-0.1, -0.15, 1.3, 0.95, "#7b4a35", "#d0b47c"),
      // Sofa with cushions.
      box(-0.38, 0.05, -0.78, 0.92, 0.15, 0.36, "#7d3230"), box(-0.38, 0.12, -0.96, 0.92, 0.32, 0.1, "#7d3230"), ...[-0.84, 0.08].map((x) => box(x, 0.05, -0.78, 0.09, 0.25, 0.38, "#6d2a29")), ...[-0.59, -0.18].map((x) => box(x, 0.2, -0.75, 0.39, 0.05, 0.3, "#97423d")), box(-0.7, 0.25, -0.85, 0.17, 0.16, 0.06, "#d3a13c", [-0.3, 0.3, 0]), box(-0.05, 0.25, -0.85, 0.17, 0.16, 0.06, "#5f8f8a", [-0.3, -0.3, 0]),
      // Fireplace.
      box(0.55, 0, -1, 0.12, 0.48, 0.2, "#9b9384"), box(1.01, 0, -1, 0.12, 0.48, 0.2, "#9b9384"), box(0.78, 0.38, -1, 0.36, 0.1, 0.2, "#9b9384"), box(0.78, 0, -1.08, 0.36, 0.4, 0.03, "#15100e"), box(0.78, 0.48, -0.98, 0.64, 0.04, 0.27, "#b5ad9c"), box(0.78, 0.03, -0.95, 0.24, 0.05, 0.06, DARK), box(0.78, 0.52, -1.05, 0.38, 0.45, 0.1, "#7f7869"),
      box(0.62, 0.52, -0.95, 0.1, 0.1, 0.05, WOOD), cyl(0.62, 0.55, -0.93, 0.035, 0.035, 0.02, PALE, 12, [Math.PI / 2, 0, 0]), cyl(0.95, 0.52, -0.95, 0.03, 0.02, 0.09, "#5f8f8a"),
      ...table(-0.35, -0.3, 0.5, 0.26, 0.14), cyl(-0.45, 0.175, -0.3, 0.03, 0.022, 0.035, PALE), cyl(-0.27, 0.175, -0.27, 0.03, 0.022, 0.035, PALE), box(-0.35, 0.175, -0.36, 0.11, 0.015, 0.08, "#2f5d62", [0, 0.3, 0]), ...armchair(0.82, -0.36, "#5f6d49", -0.9)] };
  },
};

export type Furnished = { wall: string; solid: THREE.BufferGeometry; lamps: THREE.BufferGeometry };
const ready = new Map<string, Furnished>();
/** Built on first use and kept, walls and floorboards included. */
export function furnish(id: string): Furnished {
  const made = ready.get(id);
  if (made) return made;
  const { wall, solid, lamps } = (ROOMS[id] ?? ROOMS.study)();
  // Two tall walls behind, low sills in front: a doll's house you can look into.
  const shell = [box(0, 0, -1.15, 2.3, 1, 0.07, wall), box(-1.15, 0, 0, 0.07, 1, 2.3, wall), box(0, 0, 1.15, 2.3, 0.1, 0.07, wall), box(1.15, 0, 0, 0.07, 0.1, 2.3, wall),
    box(0, 0, -1.11, 2.24, 0.09, 0.02, DARK), box(-1.11, 0, 0, 0.02, 0.09, 2.24, DARK), box(0, 0.96, -1.15, 2.32, 0.05, 0.09, DARK), box(-1.15, 0.96, 0, 0.09, 0.05, 2.32, DARK),
    ...(id === "kitchen" || id === "cellar" ? [] : Array.from({ length: 9 }, (_, i) => box(0, 0, -0.92 + i * 0.23, 2.22, 0.002, 0.012, "#241a12")))];
  const room = { wall, solid: fuse([...shell, ...solid]), lamps: fuse(lamps) };
  ready.set(id, room);
  return room;
}
