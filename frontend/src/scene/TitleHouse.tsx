import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { House } from "./House";
import { floorPlan, houseWidth } from "./layout";
import { Stage } from "./Stage";

const NAMES = ["library", "kitchen", "study", "ballroom", "conservatory", "gallery"];
const rooms = NAMES.map((id) => ({ id, name: id }));
const doors: [string, string][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 4]].map(([a, b]) => [NAMES[a], NAMES[b]]);
const plan = floorPlan({ rooms: rooms.map((r) => ({ ...r, description: "" })), doors });

/** Someone who is only there when the lightning is. */
function Watcher() {
  const [spot, setSpot] = useState<[number, number] | null>(null);
  useEffect(() => {
    let timer = 0;
    const strike = () => { setSpot(plan.get(NAMES[Math.floor(Math.random() * NAMES.length)])!); clearTimeout(timer); timer = window.setTimeout(() => setSpot(null), 1100); };
    window.addEventListener("lightning", strike);
    return () => { window.removeEventListener("lightning", strike); clearTimeout(timer); };
  }, []);
  return spot && (
    <group position={[spot[0] + 0.3, 0, spot[1] + 0.3]}>
      <mesh position={[0, 0.62, 0]}><coneGeometry args={[0.27, 1.25, 18]} /><meshBasicMaterial color="#020303" /></mesh>
      <mesh position={[0, 1.22, 0]}><sphereGeometry args={[0.15, 18, 14]} /><meshBasicMaterial color="#020303" /></mesh>
      {[-0.05, 0.05].map((x) => <mesh key={x} position={[x, 1.25, 0.14]}><sphereGeometry args={[0.02, 8, 8]} /><meshBasicMaterial color="#ff3b2e" /></mesh>)}
    </group>
  );
}

/** The house at night. Lamps go on and off as if someone is moving through it. */
export default function TitleHouse() {
  const still = useReducedMotion() ?? false;
  const [lit, setLit] = useState(1);
  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => setLit((n) => (n + 1) % NAMES.length), 3200);
    return () => clearInterval(timer);
  }, [still]);
  return (
    <div className="title-stage" aria-hidden="true">
      <Stage width={houseWidth(plan)} storm={!still} turn={!still} interactive={false} label="A house at night in the rain">
        <House rooms={rooms.map((r, i) => ({ ...r, lit: i === lit || i === (lit + 3) % 6, murder: r.id === "study" }))} doors={doors} plan={plan} labels={false} still={still} />
        {!still && <Watcher />}
      </Stage>
    </div>
  );
}
