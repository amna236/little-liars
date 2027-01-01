import type { Composure } from "../lib/types";

/** Silhouettes in lamplight. Each suspect keeps one outline, whatever the case. */
const HAIR: Record<string, string> = {
  ahmad: "M35 38c0-14 8-21 16-21s15 7 15 20c-4-7-9-9-15-9s-12 3-16 10Z",
  amna: "M33 62c-4-14-3-46 18-46s22 32 17 46c-2-8-1-18-4-24-8 0-20-1-24-6-3 6-3 18-7 30Z",
  hasnain: "M30 34h42l-6-4c0-10-5-15-15-15s-15 5-15 15Z",
  ahlam: "M34 42c0-16 8-24 17-24s17 8 17 23c-6-3-10-9-12-12-4 6-12 10-22 13ZM58 14a8 8 0 1 1-13 0 8 8 0 0 1 13 0Z",
  fatir: "M24 33c8-3 46-3 54 0-4 2-8 3-11 3 0-12-6-18-16-18s-16 6-16 18c-4 0-8-1-11-3Z",
  zoya: "M32 50c-3-20 5-33 20-33 14 0 21 12 18 33-3-4-4-12-6-18-8 1-18-1-22-3-4 5-6 14-10 21Z",
  abdul: "M35 36c1-12 7-19 16-19s15 6 16 18c-5-6-26-6-32 1Z",
  manahil: "M31 74c-5-22-4-58 20-58s26 36 21 58c-6-6-4-30-8-38-4-7-22-7-26 0-4 9-2 32-7 38Z",
  faraz: "M31 32c2-3 38-3 41 0l1 5c-6-3-37-3-43 0ZM35 30c1-8 6-13 16-13s15 5 16 13Z",
  abbas: "M33 44c-3-19 6-29 18-29 13 0 20 10 18 29-3-3-4-9-5-13-9 1-18 0-25-3-3 4-4 11-6 16Z",
};
const GLASSES = new Set(["ahmad", "ahlam", "abdul", "zoya"]);
const BEARD = new Set(["hasnain", "fatir"]);

export function Portrait({ id, color, composure = "calm", size = 96, talking = false }: { id: string; color: string; composure?: Composure; size?: number; talking?: boolean }) {
  return (
    <svg className={`portrait is-${composure}${talking ? " is-talking" : ""}`} viewBox="0 0 102 110" width={size} height={size * 1.08} aria-hidden="true">
      <rect width="102" height="110" fill={color} opacity=".16" />
      <circle cx="68" cy="34" r="44" fill={color} opacity=".22" />
      <g className="portrait-figure">
        <path d="M10 112c2-24 16-32 32-35V66h18v11c17 3 31 11 33 35Z" fill="#132023" />
        <path d="M60 77c17 3 31 11 33 35h-8c-2-18-12-27-27-31Z" fill={color} opacity=".75" />
        <path d="M36 40c0-13 6-20 15-20s16 7 16 20c0 16-7 28-16 28S36 56 36 40Z" fill="#20343a" />
        <path d="M58 21c6 3 9 10 9 19 0 13-5 24-12 27 5-8 7-17 7-28 0-8-1-13-4-18Z" fill={color} opacity=".8" />
        {BEARD.has(id) && <path d="M37 47c3 5 24 5 29 0 0 14-7 24-15 24S38 61 37 47Z" fill="#132023" />}
        <g className="portrait-eyes" fill="#efe6cf"><path d="M41 44.5q3.5-2.6 7 .4q-3.5 1.6-7-.4Z" /><path d="M54 44.9q3.5-3 7-.4q-3.5 2-7 .4Z" /></g>
        <ellipse className="portrait-mouth" cx="51" cy="56.5" rx="4.5" ry=".9" fill="#efe6cf" />
        <path d={HAIR[id] ?? HAIR.ahmad} fill="#132023" />
        {GLASSES.has(id) && <path d="M40 41h9v6h-9zM53 41h9v6h-9zM49 43h4" fill="none" stroke={color} strokeWidth="1.6" />}
      </g>
    </svg>
  );
}
