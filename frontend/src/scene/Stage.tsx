import { OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import type { OrbitControls as Controls } from "three-stdlib";
import { read, write } from "../lib/storage";
import { flash } from "../lib/storm";

/** Falls back quietly when WebGL is missing: every 3D view has a plain equivalent beside it. */
export class Fallback extends Component<{ children: ReactNode; message: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p className="stage-fallback">{this.props.message}</p> : this.props.children; }
}

export function Rain() {
  const ref = useRef<THREE.LineSegments>(null);
  const positions = useMemo(() => {
    const p = new Float32Array(420 * 6);
    for (let i = 0; i < p.length; i += 6) {
      const [x, y, z] = [(Math.random() - 0.5) * 24, Math.random() * 12, (Math.random() - 0.5) * 18];
      p.set([x, y, z, x + 0.03, y - 0.45, z], i);
    }
    return p;
  }, []);
  useFrame((_, dt) => { if (ref.current) ref.current.position.y = (ref.current.position.y - dt * 14) % 12; });
  return (
    <group>
      <lineSegments ref={ref}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
        <lineBasicMaterial color="#9fc4c4" transparent opacity={0.22} />
      </lineSegments>
    </group>
  );
}

/** A strike of lightning over the house. */
export function Lightning() {
  const light = useRef<THREE.DirectionalLight>(null);
  const struck = useRef(-Infinity);
  useEffect(() => { const strike = () => { struck.current = performance.now(); }; window.addEventListener("lightning", strike); return () => window.removeEventListener("lightning", strike); }, []);
  useFrame(() => { if (light.current) light.current.intensity = flash((performance.now() - struck.current) / 1000) * 4.5; });
  return <directionalLight ref={light} position={[7, 9, -4]} intensity={0} color="#cfe4ff" />;
}

/** Sharp by default. If this computer can't keep up, draw fewer pixels: a softer picture beats a stuttering one. */
export function useQuality() {
  const best = Math.min(window.devicePixelRatio || 1, 1.75);
  const [dpr, setDpr] = useState(() => read("quality", best));
  const watch = <PerformanceMonitor flipflops={1} bounds={() => [40, 60]} onDecline={() => setDpr((now) => { const next = now > 1 ? 1 : 0.7; write("quality", next); return next; })} />;
  return [dpr, watch] as const;
}

/** Half the depth of a two-row house. */
const DEPTH = 3.1;

/** Keep the whole house in frame at any window shape. */
function Frame({ width, controls }: { width: number; controls: React.RefObject<Controls | null> }) {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    // Back away until every corner of the house, labels included, is on screen.
    const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [0, 1.2].map((y) => new THREE.Vector3((x * width) / 2, y, z * DEPTH))));
    cam.aspect = size.width / size.height;
    cam.updateProjectionMatrix();
    for (let distance = 6; distance < 60; distance += 0.25) {
      cam.position.set(distance * 0.16, distance * 0.72, distance * 0.68);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld();
      if (corners.every((c) => { const p = c.clone().project(cam); return Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.92; })) break;
    }
    controls.current?.update();
    invalidate();
  }, [camera, size.width, size.height, width, controls, invalidate]);
  return null;
}

export function Stage({ children, width, storm = false, turn = false, interactive = true, label }: { children: ReactNode; width: number; storm?: boolean; turn?: boolean; interactive?: boolean; label: string }) {
  const controls = useRef<Controls>(null);
  const [dpr, watch] = useQuality();
  return (
    <Fallback message="3D is not available in this browser. Everything here can also be done with the controls beside it.">
      <div className="stage" role="img" aria-label={label}>
        <Canvas dpr={dpr} camera={{ fov: 32, near: 0.5, far: 80 }} gl={{ antialias: true, powerPreference: "high-performance" }}>
          <color attach="background" args={["#0c1416"]} />
          <fog attach="fog" args={["#0c1416", 18, 46]} />
          <hemisphereLight args={["#6f959c", "#1a0f0e", 0.55]} />
          <directionalLight position={[-6, 10, 5]} intensity={0.65} color="#93b8c6" />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.14, 0]}>
            <circleGeometry args={[40, 48]} />
            <meshStandardMaterial color="#111d1f" roughness={1} />
          </mesh>
          {watch}
          {children}
          {storm && <><Rain /><Lightning /></>}
          <OrbitControls ref={controls} enabled={interactive} enablePan={false} enableZoom={false} autoRotate={turn} autoRotateSpeed={0.5}
            minPolarAngle={0.35} maxPolarAngle={1.15} {...(turn ? {} : { minAzimuthAngle: -0.7, maxAzimuthAngle: 1.0 })} />
          <Frame width={width} controls={controls} />
        </Canvas>
      </div>
    </Fallback>
  );
}
