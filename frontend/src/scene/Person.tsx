import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { ball, box, cap, cyl, fuse, paint, pill, ring } from "./build";
import { Label, useLabelHeight } from "./Label";
import type { Spot } from "./layout";

type Look = { hair: "short" | "long" | "bun" | "cap"; tone: string; hairColor: string; glasses?: boolean };
/** Matches each suspect's portrait. */
const LOOKS: Record<string, Look> = {
  ahmad: { hair: "short", tone: "#c98f62", hairColor: "#2a1c14", glasses: true }, amna: { hair: "long", tone: "#dba67a", hairColor: "#3b2016" },
  hasnain: { hair: "cap", tone: "#b97c50", hairColor: "#33302c" }, ahlam: { hair: "bun", tone: "#d39b6e", hairColor: "#1f1511", glasses: true },
  fatir: { hair: "cap", tone: "#a96f47", hairColor: "#6d5a36" }, zoya: { hair: "long", tone: "#c98f62", hairColor: "#5a2d1a", glasses: true },
  abdul: { hair: "short", tone: "#dba67a", hairColor: "#17120f", glasses: true }, manahil: { hair: "long", tone: "#e2b189", hairColor: "#1a1210" },
  faraz: { hair: "cap", tone: "#b97c50", hairColor: "#1d2430" }, abbas: { hair: "short", tone: "#c98f62", hairColor: "#4a2a1c" },
};
const PLAIN: Look = { hair: "short", tone: "#cfa27c", hairColor: "#8d8a84" };

type Props = { person: string; label: string; color: string; ghost: boolean; route: Spot[]; instant: boolean; lift: number; onSelect?: (person: string) => void };

/** A tiny human. Given a new route they walk it, door by door, then turn to face you. */
export function Person({ person, label, color, ghost, route, instant, lift, onSelect }: Props) {
  const step = useLabelHeight(0.22) * 1.5;
  const body = useRef<THREE.Group>(null);
  const figure = useRef<THREE.Group>(null);
  const limbs = useRef<(THREE.Group | null)[]>([]);
  const start = useRef(route[route.length - 1]);
  const walk = useRef<{ route: Spot[]; left: Spot[]; speed: number; phase: number }>({ route, left: [], speed: 0, phase: Math.random() * 6 });

  useFrame(({ clock }, dt) => {
    const [g, f, w] = [body.current, figure.current, walk.current];
    if (!g || !f) return;
    if (w.route !== route) {
      w.route = route;
      w.left = [...route];
      const all: Spot[] = [[g.position.x, g.position.z], ...route];
      const length = all.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - all[i][0], p[1] - all[i][1]), 0);
      w.speed = Math.max(1.5, length / 1.5);
    }
    if (instant) { const end = route[route.length - 1]; g.position.set(end[0], 0, end[1]); w.left = []; }
    let budget = w.speed * Math.min(dt, 0.05);
    let facing = 0.25;
    while (w.left.length && budget > 0) {
      const [dx, dz] = [w.left[0][0] - g.position.x, w.left[0][1] - g.position.z];
      const far = Math.hypot(dx, dz);
      if (far > 0.001) facing = Math.atan2(dx, dz);
      const go = Math.min(far, budget);
      if (far > 0.001) { g.position.x += (dx / far) * go; g.position.z += (dz / far) * go; }
      budget -= go;
      if (go >= far - 0.001) w.left.shift();
    }
    const walking = w.left.length > 0;
    const turn = THREE.MathUtils.euclideanModulo(facing - f.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
    f.rotation.y += turn * Math.min(1, dt * 12);
    w.phase += dt * (walking ? 13 : 0);
    const swing = walking ? Math.sin(w.phase) * 0.75 : 0;
    limbs.current.forEach((limb, i) => { if (limb) limb.rotation.x = THREE.MathUtils.damp(limb.rotation.x, (i === 0 || i === 3 ? 1 : -1) * swing * (i > 1 ? 0.8 : 1), 18, dt); });
    // Bob while walking, breathe while standing.
    f.position.y = walking ? Math.abs(Math.cos(w.phase)) * 0.03 : instant ? 0 : Math.sin(clock.elapsedTime * 1.8 + w.phase) * 0.006;
  });

  const events = onSelect && {
    onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect(person); },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); document.body.style.cursor = "pointer"; },
    onPointerOut: () => { document.body.style.cursor = ""; },
  };
  return (
    <group ref={body} position={[start.current[0], 0, start.current[1]]} {...events}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}><circleGeometry args={[0.2, 24]} /><meshBasicMaterial color={color} transparent opacity={0.35} depthWrite={false} /></mesh>
      <group ref={figure} scale={1.12}>
        <Body person={person} color={color} ghost={ghost} limbs={limbs} />
      </group>
      <Label text={label} position={[0, 1 + lift * step, 0]} background={color} color="#1d1a16" height={0.22} />
    </group>
  );
}

const SKINS = { solid: paint(0.2), ghost: paint(0.2, 0.5) };
const figures = new Map<string, { trunk: THREE.BufferGeometry; leg: THREE.BufferGeometry; arm: THREE.BufferGeometry }>();
function model(person: string, cloth: string) {
  const key = person + cloth;
  if (!figures.has(key)) {
    const { hair, tone, hairColor, glasses } = LOOKS[person] ?? PLAIN;
    const [HEAD, SHOE] = [0.655, "#15120f"];
    figures.set(key, {
      trunk: fuse([pill(0, 0.4, 0, 0.092, 0.15, cloth, [1.15, 1, 0.8]), cyl(0, 0.515, 0, 0.032, 0.036, 0.06, tone), ball(0, HEAD, 0, 0.102, tone, undefined, 18), box(0, 0.44, 0.066, 0.03, 0.09, 0.02, "#efe6cf"),
        ...[-0.036, 0.036].map((x) => ball(x, HEAD + 0.005, 0.094, 0.012, SHOE, undefined, 8)),
        ...(glasses ? [-0.04, 0.04].map((x) => ring(x, HEAD + 0.005, 0.102, 0.03, 0.005, SHOE)) : []),
        cap(0, HEAD + 0.018, -0.014, 0.112, hairColor, 0.52, [-0.35, 0, 0]),
        ...(hair === "long" ? [pill(0, HEAD - 0.055, -0.055, 0.09, 0.12, hairColor, [1, 1, 0.6])] : []),
        ...(hair === "bun" ? [ball(0, HEAD + 0.115, -0.05, 0.05, hairColor)] : []),
        ...(hair === "cap" ? [cyl(0, HEAD + 0.045, 0.03, 0.13, 0.135, 0.02, hairColor, 20)] : [])]),
      leg: fuse([pill(0, -0.12, 0, 0.042, 0.17, "#2b2f3a"), box(0, -0.267, 0.025, 0.075, 0.045, 0.13, SHOE)]),
      arm: fuse([pill(0, -0.09, 0, 0.032, 0.14, cloth), ball(0, -0.2, 0, 0.034, tone)]),
    });
  }
  return figures.get(key)!;
}

/** The figure itself, for whoever moves it. Limbs: two legs, then two arms. */
export function Body({ person, color, ghost = false, limbs }: { person: string; color: string; ghost?: boolean; limbs: React.RefObject<(THREE.Group | null)[]> }) {
  const { trunk, leg, arm } = model(person, color);
  const skin = ghost ? SKINS.ghost : SKINS.solid;
  return (
    <group dispose={null}>
      <mesh geometry={trunk} material={skin} />
      {([[-0.055, 0.27, leg], [0.055, 0.27, leg], [-0.145, 0.5, arm], [0.145, 0.5, arm]] as const).map(([x, y, shape], i) => (
        <group key={i} ref={(el) => { limbs.current[i] = el; }} position={[x, y, 0]}><mesh geometry={shape} material={skin} /></group>
      ))}
    </group>
  );
}
