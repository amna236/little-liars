import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { useGame } from "../lib/game";
import { BEATS, type Beat } from "./beats";
import { Blood, House } from "./House";
import { floorPlan, houseWidth, type Spot } from "./layout";
import { Body } from "./Person";
import { ball, box, cyl, fuse, paint, ring } from "./build";
import { Fallback, Lightning, Rain, useQuality } from "./Stage";

/** The weapon, wrapped in black cloth: the browser is not told what it is, so it looks the same in every case. */
const CLOTH = "#30343a";
const WRAPPED = fuse([
  cyl(0, -0.3, 0, 0.032, 0.05, 0.34, CLOTH, 7), cyl(0, -0.42, 0, 0.05, 0.03, 0.125, CLOTH, 7), ball(0, -0.42, 0, 0.031, CLOTH),
  ring(0, -0.09, 0, 0.041, 0.007, "#8a2a25", [Math.PI / 2, 0, 0]), ring(0, -0.29, 0, 0.051, 0.007, "#8a2a25", [Math.PI / 2, 0, 0]),
  box(0.035, -0.2, 0.02, 0.012, 0.13, 0.05, CLOTH, [0, 0, 0.35]),
]);
const SHEEN = paint(0.3);
type Clock = RefObject<number>;
/** 0 before `from`, 1 after `to`, eased between. */
const span = (t: number, from: number, to: number) => THREE.MathUtils.smoothstep(t, from, to);
const mix = THREE.MathUtils.lerp;

export default function MurderScene({ time, beat, still, label }: { time: Clock; beat: Beat; still: boolean; label: string }) {
  const { briefing: b } = useGame();
  const plan = useMemo(() => floorPlan(b), [b]);
  const [dpr, watch] = useQuality();
  const over = beat === "end";
  const rooms = b.rooms.map((r) => ({ id: r.id, name: r.name, murder: over && r.id === b.murder_room_id, lit: r.id === b.murder_room_id && (over || beat === "storm" || beat === "alone" || beat === "dark" || beat === "turn") }));
  const [x, z] = plan.get(b.murder_room_id)!;
  // In through a door at the side if there is one, else the front, else the back.
  const doors = b.doors.flatMap(([p, q]) => (p === b.murder_room_id ? [q] : q === b.murder_room_id ? [p] : [])).map((r): Spot => { const s = plan.get(r)!; return [s[0] - x, s[1] - z]; });
  const door = doors.sort((p, q) => Math.abs(q[0]) - Math.abs(p[0]) || q[1] - p[1])[0] ?? [3, 0];
  const side = door[0] < -0.5 ? -1 : 1;
  const reach = 1.5 / Math.hypot(...door);
  return (
    <Fallback message="">
      <div className="stage" role="img" aria-label={label}>
        <Canvas dpr={dpr} camera={{ fov: 32, near: 0.3, far: 90 }} gl={{ antialias: true, powerPreference: "high-performance" }}>
          <color attach="background" args={["#070b0d"]} />
          <fog attach="fog" args={["#070b0d", 14, 44]} />
          <hemisphereLight args={["#6f959c", "#1a0f0e", 0.42]} />
          <directionalLight position={[-6, 10, 5]} intensity={0.5} color="#93b8c6" />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.14, 0]}><circleGeometry args={[40, 48]} /><meshStandardMaterial color="#0d1719" roughness={1} /></mesh>
          {watch}
          <House rooms={rooms} doors={b.doors} plan={plan} labels={false} still={still} />
          {!still && <><Rain /><Lightning /></>}
          <group position={[x, 0, z]}>
            <Actors time={time} side={side} door={[door[0] * reach, door[1] * reach]} victim={b.victim.id} />
          </group>
          <Camera time={time} at={[x, z]} width={houseWidth(plan)} side={side} still={still} />
        </Canvas>
      </div>
    </Fallback>
  );
}

const STAND = -0.1;
const FRONT = 0.82;

function Actors({ time, side, door, victim }: { time: Clock; side: number; door: Spot; victim: string }) {
  const stage = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const hood = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  const pool = useRef<THREE.Group>(null);
  const glow = useRef<THREE.PointLight>(null);
  const limbs = useRef<(THREE.Group | null)[]>([]);
  const path = useMemo(() => {
    const spot = (px: number, pz: number) => new THREE.Vector3(px, 0, pz);
    return new THREE.CatmullRomCurve3([spot(...door), spot(door[0] * 0.62, door[1] * 0.62 + 0.15), spot(STAND + side * 0.95, FRONT - 0.15), spot(STAND + side * 0.36, FRONT)]);
  }, [door[0], door[1], side]);
  useFrame(() => {
    const t = time.current;
    const hit = BEATS.strike;
    if (!stage.current || !body.current || !hood.current || !arm.current || !pool.current || !glow.current) return;
    stage.current.visible = t < BEATS.end;
    // The victim crosses the room, stops, turns at a sound, throws up their hands and falls.
    const walk = span(t, BEATS.alone + 0.6, BEATS.alone + 3.4);
    const walking = walk > 0 && walk < 1;
    const turn = span(t, BEATS.turn, BEATS.turn + 0.7);
    const stagger = span(t, hit + 0.1, hit + 0.5);
    const fall = span(t, hit + 1, hit + 1.75) ** 2;
    body.current.position.set(STAND + side * (0.85 * (1 - walk) - 0.1 * stagger), walking ? Math.abs(Math.cos(t * 8)) * 0.03 : fall * 0.1, FRONT);
    body.current.rotation.set(-fall * Math.PI * 0.5 - 0.22 * stagger * (1 - fall), side * mix(-Math.PI / 2, Math.PI / 2, turn), fall * 0.12, "YXZ");
    const swing = walking ? Math.sin(t * 8) * 0.6 : 0;
    const guard = span(t, hit - 0.8, hit - 0.2) * (1 - fall);
    [swing, -swing, -swing - guard * 2.3, swing - guard * 2.5].forEach((r, i) => { if (limbs.current[i]) { limbs.current[i]!.rotation.x = r; limbs.current[i]!.rotation.z = fall * [0.18, -0.3, -1.2, 0.7][i]; } });
    // The killer: in from the door, close behind, two blows, a look, and gone.
    const come = span(t, BEATS.dark + 0.3, BEATS.turn + 0.6) * 0.86 + span(t, hit - 0.5, hit + 0.1) * 0.14;
    const go = span(t, BEATS.leave, BEATS.end - 0.6);
    const along = come - go;
    hood.current.visible = t > BEATS.dark + 0.2 && go < 1;
    path.getPoint(Math.max(0, along), hood.current.position);
    hood.current.position.y = Math.abs(Math.sin(along * 14)) * 0.025;
    const way = path.getTangent(Math.max(0.001, along));
    const lunge = Math.sin(span(t, hit - 0.15, hit + 0.45) * Math.PI) + Math.sin(span(t, hit + 0.65, hit + 1.2) * Math.PI);
    hood.current.rotation.set(lunge * 0.3, Math.atan2(way.x, way.z) + Math.PI * span(t, BEATS.leave - 0.6, BEATS.leave + 0.2), 0, "YXZ");
    const lift = span(t, hit - 1.1, hit - 0.15) - span(t, hit - 0.02, hit + 0.14) + span(t, hit + 0.4, hit + 0.8) - span(t, hit + 0.85, hit + 1);
    arm.current.rotation.x = -0.35 - lift * 2.5 - (t > hit && t < hit + 1.3 ? 0.9 : 0);
    const spread = span(t, hit + 2, BEATS.leave + 1.5);
    pool.current.visible = spread > 0;
    pool.current.scale.setScalar(0.15 + spread * 1.05);
    glow.current.intensity = 2.6 * span(t, hit, hit + 0.3);
  });
  return (
    <group ref={stage}>
      <group ref={body}><group scale={1.12}><Body person={victim} color="#ece3cf" limbs={limbs} /></group></group>
      <group ref={hood} visible={false}>
        <mesh position={[0, 0.36, 0]}><coneGeometry args={[0.25, 0.95, 22]} /><Cloth /></mesh>
        <mesh position={[0, 0.76, 0]} scale={[1, 1.15, 1.05]}><sphereGeometry args={[0.145, 20, 16]} /><Cloth /></mesh>
        {/* Nothing under the hood but black. */}
        <mesh position={[0, 0.755, 0.055]}><sphereGeometry args={[0.108, 18, 14]} /><meshBasicMaterial color="#000000" /></mesh>
        <group position={[side * -0.14, 0.62, 0.02]} rotation={[-0.2, 0, 0]}><mesh position={[0, -0.17, 0]}><capsuleGeometry args={[0.045, 0.28, 4, 10]} /><Cloth /></mesh></group>
        {/* The weapon hand is the one nearer the camera. */}
        <group ref={arm} position={[side * 0.14, 0.62, 0.02]} dispose={null}>
          <mesh position={[0, -0.17, 0]}><capsuleGeometry args={[0.045, 0.28, 4, 10]} /><Cloth /></mesh>
          <mesh position={[0, -0.35, 0]}><sphereGeometry args={[0.042, 12, 10]} /><Cloth /></mesh>
          <mesh position={[0, -0.35, 0]} geometry={WRAPPED} material={SHEEN} />
        </group>
      </group>
      <group ref={pool} position={[STAND - side * 0.6, 0.043, FRONT]} visible={false}><Blood at={[0, 0, 0]} /></group>
      <pointLight ref={glow} position={[STAND - side * 0.2, 1.3, FRONT + 0.3]} color="#ff5a46" intensity={0} distance={3.2} decay={1.5} />
    </group>
  );
}
const Cloth = () => <meshStandardMaterial color="#050609" roughness={1} emissive="#0c1018" emissiveIntensity={0.4} />;

function Camera({ time, at: [x, z], width, side, still }: { time: Clock; at: Spot; width: number; side: number; still: boolean }) {
  const { camera, size } = useThree();
  const eye = useMemo(() => new THREE.Vector3(), []);
  const aim = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const t = time.current;
    const aspect = size.width / size.height;
    const far = Math.max(12.5, (width / 2 / (Math.tan(THREE.MathUtils.degToRad(16)) * aspect)) * 1.12);
    const near = Math.max(1, 1.15 / aspect);
    // Wide on the house, in to the room, closer for the blow, then up and away.
    const [enter, close, rise] = still
      ? [t >= BEATS.alone, t >= BEATS.turn, t >= BEATS.end].map(Number)
      : [span(t, 1.5, BEATS.alone + 1.8), span(t, BEATS.dark, BEATS.strike), span(t, BEATS.fallen + 0.5, BEATS.end + 2)];
    const zoom = near * mix(1, 0.8, close);
    eye.set(mix(far * 0.16, x + side * -0.5 * zoom, enter), mix(far * 0.72, 2.75 * zoom, enter), mix(far * 0.68, z + 0.5 + 2.9 * zoom, enter));
    aim.set(mix(0, x + STAND, enter), mix(0, 0.42, enter), mix(0, z + 0.55, enter));
    if (rise) { eye.lerp(new THREE.Vector3(x - 0.3, 4.6 * near, z + 2.7), rise); aim.lerp(new THREE.Vector3(x - 0.3, 0, z + 1.35), rise); }
    if (!still && t > BEATS.strike && t < BEATS.strike + 0.5) eye.x += Math.sin(t * 60) * 0.03 * (1 - (t - BEATS.strike) * 2);
    camera.position.copy(eye);
    camera.lookAt(aim);
  });
  return null;
}
