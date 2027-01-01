import { Line } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { paint } from "./build";
import { furnish } from "./furniture";
import { Label } from "./Label";
import { Person } from "./Person";
import type { Spot } from "./layout";

const SIZE = 2.3;
const SOLID = paint();
const LAMPS = new THREE.MeshBasicMaterial({ vertexColors: true });
const NOTHING = () => null;
export type HouseRoom = { id: string; name: string; color?: string; lit: boolean; murder: boolean };
export type Figure = { key: string; person: string; label: string; color: string; room: string; ghost: boolean; victim?: boolean };

function Room({ room, spot, selected, onSelect, labels, still }: { room: HouseRoom; spot: Spot; selected: boolean; onSelect?: (id: string) => void; labels: boolean; still: boolean }) {
  const light = useRef<THREE.PointLight>(null);
  const { solid, lamps } = furnish(room.id);
  const [hover, setHover] = useState(false);
  const goal = room.lit ? 9 : hover || selected ? 4 : 1.1;
  const phase = useMemo(() => Math.random() * 100, []);
  const level = useRef(1.1);
  useFrame(({ clock }, dt) => {
    level.current = THREE.MathUtils.damp(level.current, goal, 3.5, dt);
    // Bad wiring: the murder room gutters all the time, the others falter now and then.
    const t = clock.elapsedTime + phase;
    const falter = still ? 0 : room.murder ? 0.22 + 0.22 * Math.sin(t * 2.3) * Math.sin(t * 5.1) : Math.max(0, Math.sin(t * 0.31) - 0.93) * 9 * (0.6 + 0.4 * Math.sin(t * 9));
    if (light.current) light.current.intensity = level.current * (1 - falter);
  });
  const events = onSelect && {
    onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect(room.id); },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHover(true); document.body.style.cursor = "pointer"; },
    onPointerOut: () => { setHover(false); document.body.style.cursor = ""; },
  };
  return (
    <group position={[spot[0], 0, spot[1]]} {...events}>
      {/* Only this plain box is asked where the pointer is, not every book on the shelves. */}
      <mesh position={[0, -0.06, 0]}>
        <boxGeometry args={[SIZE, 0.12, SIZE]} />
        <meshLambertMaterial color={room.murder ? "#5a302b" : "#5a4836"} />
      </mesh>
      <group dispose={null}>
        <mesh geometry={solid} material={SOLID} raycast={NOTHING} />
        <mesh geometry={lamps} material={LAMPS} raycast={NOTHING} />
      </group>
      <pointLight ref={light} position={[0.15, 1.25, 0.2]} color={room.murder ? "#ff8a6b" : "#ffc987"} intensity={1.1} distance={3.4} decay={1.6} />
      {selected && <Line points={[[-1.2, 0.03, -1.2], [1.2, 0.03, -1.2], [1.2, 0.03, 1.2], [-1.2, 0.03, 1.2], [-1.2, 0.03, -1.2]]} color="#ece3cf" lineWidth={2.5} depthTest={false} />}
      {room.murder && <><Blood /><ChalkOutline /></>}
      {labels && <Label text={room.name} position={[-0.1, 1.06, -SIZE / 2]} background={room.murder ? "#9a2a22" : "#0c1416"} color={room.murder ? "#ffffff" : room.color ?? "#ece3cf"} />}
    </group>
  );
}

export const BLOOD = "#3d0205";
/** A pool on the boards under the outline, and what was trodden towards the door. */
export function Blood({ at = [-0.35, 0.043, 0.45] }: { at?: [number, number, number] }) {
  const pool = useMemo(() => {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2; const r = 0.31 + 0.05 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7); shape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r * 0.8); }
    return shape;
  }, []);
  return (
    <group position={at} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh><shapeGeometry args={[pool]} /><meshStandardMaterial color={BLOOD} roughness={0.12} metalness={0.25} polygonOffset polygonOffsetFactor={-1} /></mesh>
      {[[0.5, 0.12, 0.05], [0.66, 0.2, 0.035], [0.82, 0.17, 0.028], [-0.42, -0.2, 0.03]].map(([x, y, r]) => <mesh key={x} position={[x, y, 0]}><circleGeometry args={[r, 14]} /><meshStandardMaterial color={BLOOD} roughness={0.12} metalness={0.25} polygonOffset polygonOffsetFactor={-1} /></mesh>)}
    </group>
  );
}

function ChalkOutline() {
  const points = useMemo(() => [[0, -0.42], [0.1, -0.34], [0.08, -0.22], [0.34, -0.3], [0.36, -0.2], [0.13, -0.06], [0.14, 0.14], [0.26, 0.42], [0.16, 0.46], [0, 0.2], [-0.1, 0.48], [-0.2, 0.45], [-0.12, 0.12], [-0.13, -0.06], [-0.32, 0.08], [-0.38, 0], [-0.1, -0.22], [-0.1, -0.34], [0, -0.42]]
    .map(([x, z]) => new THREE.Vector3(x * 0.9 - 0.35, 0.075, z * 0.9 + 0.55)), []);
  return <Line points={points} color="#f3ecdc" lineWidth={2} />;
}

function Passage({ from, to }: { from: Spot; to: Spot }) {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  const angle = -Math.atan2(dz, dx);
  return (
    <group position={[(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2]} rotation={[0, angle, 0]}>
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[Math.hypot(dx, dz) - 1.6, 0.13, 0.55]} />
        <meshStandardMaterial color="#5d4a38" roughness={0.9} />
      </mesh>
      {[-0.3, 0.3].map((z) => (
        <mesh key={z} position={[0, 0.3, z]}><boxGeometry args={[0.1, 0.62, 0.08]} /><meshStandardMaterial color="#6b4a30" /></mesh>
      ))}
      <mesh position={[0, 0.62, 0]}><boxGeometry args={[0.1, 0.07, 0.68]} /><meshStandardMaterial color="#6b4a30" /></mesh>
    </group>
  );
}

/** Room by room through the doors, so nobody walks through a wall. */
function rooms(from: string, to: string, doors: [string, string][]): string[] {
  const trail = new Map<string, string | null>([[from, null]]);
  for (const here of trail.keys()) {
    if (here === to) break;
    for (const [a, b] of doors) for (const [x, y] of [[a, b], [b, a]]) if (x === here && !trail.has(y)) trail.set(y, here);
  }
  const path: string[] = [];
  for (let at: string | null | undefined = trail.has(to) ? to : null; at; at = trail.get(at)) path.unshift(at);
  return path;
}

function Walker({ figure, spot, lift, plan, doors, instant, onSelect }: { figure: Figure; spot: Spot; lift: number; plan: Map<string, Spot>; doors: [string, string][]; instant: boolean; onSelect?: (person: string) => void }) {
  const last = useRef(figure.room);
  const [x, z] = spot;
  const route = useMemo(() => {
    const path = rooms(last.current, figure.room, doors);
    last.current = figure.room;
    const steps: Spot[] = path.slice(1).flatMap((room, i): Spot[] => {
      const [a, b] = [plan.get(path[i])!, plan.get(room)!];
      const [dx, dz] = [(b[0] - a[0]) * 0.22, (b[1] - a[1]) * 0.22];
      const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      return [[mx - dx, mz - dz], [mx + dx, mz + dz]];
    });
    return [...steps, [x, z] as Spot];
  }, [figure.room, x, z, plan, doors]);
  return <Person person={figure.person} label={figure.label} color={figure.color} ghost={figure.ghost} route={route} instant={instant} lift={lift} onSelect={onSelect} />;
}

type Props = {
  rooms: HouseRoom[]; doors: [string, string][]; plan: Map<string, Spot>; figures?: Figure[];
  selected?: string | null; onSelect?: (id: string) => void; onPerson?: (id: string) => void; labels?: boolean; still?: boolean;
};

export function House({ rooms, doors, plan, figures = [], selected = null, onSelect, onPerson, labels = true, still = false }: Props) {
  // Give everyone in a room their own place to stand.
  const placed = useMemo(() => {
    const count = new Map<string, number>();
    return figures.map((figure) => {
      const n = count.get(figure.room) ?? 0;
      count.set(figure.room, n + 1);
      const [x, z] = plan.get(figure.room) ?? [0, 0];
      return { figure, lift: n % 3, spot: [x - 0.72 + (n % 3) * 0.72, z + 0.72 - Math.floor(n / 3) * 0.5] as Spot };
    });
  }, [figures, plan]);
  // A person placed in two rooms at once: tie the two figures with red string.
  const strings = placed.flatMap((a, i) => placed.slice(i + 1).filter((b) => b.figure.person === a.figure.person).map((b) => [a, b] as const));
  return (
    <group>
      {rooms.map((r) => <Room key={r.id} room={r} spot={plan.get(r.id)!} selected={selected === r.id} onSelect={onSelect} labels={labels} still={still} />)}
      {doors.map(([a, b]) => <Passage key={a + b} from={plan.get(a)!} to={plan.get(b)!} />)}
      {placed.map(({ figure, spot, lift }) => <Walker lift={lift} key={figure.key} figure={figure} spot={spot} plan={plan} doors={doors} instant={still} onSelect={onPerson} />)}
      {strings.map(([a, b]) => <Line key={a.figure.key + b.figure.key} points={[[a.spot[0], 0.55, a.spot[1]], [(a.spot[0] + b.spot[0]) / 2, 0.95, (a.spot[1] + b.spot[1]) / 2], [b.spot[0], 0.55, b.spot[1]]]} color="#ff4b3e" lineWidth={3} />)}
    </group>
  );
}
