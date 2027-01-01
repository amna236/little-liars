import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Small coloured solids that are fused into one mesh, so a furnished room costs one draw call. Heights are
 *  measured from the bottom of each piece. */
export type Part = THREE.BufferGeometry;
type Turn = [x: number, y: number, z: number];

function part(g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, [rx, ry, rz]: Turn = [0, 0, 0]): Part {
  const flat = g.index ? g.toNonIndexed() : g;
  if (flat !== g) g.dispose();
  flat.deleteAttribute("uv");
  flat.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
  const { r, g: green, b } = new THREE.Color(color);
  const n = flat.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([r, green, b], i * 3);
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return flat;
}
export const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn?: Turn) => part(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, turn);
export const cyl = (x: number, y: number, z: number, top: number, bottom: number, h: number, color: string, sides = 12, turn?: Turn) => part(new THREE.CylinderGeometry(top, bottom, h, sides), color, x, y + h / 2, z, turn);
export const ball = (x: number, y: number, z: number, r: number, color: string, [sx, sy, sz]: Turn = [1, 1, 1], detail = 10) => part(new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7)).scale(sx, sy, sz), color, x, y, z);
export const pill = (x: number, y: number, z: number, r: number, length: number, color: string, scale: Turn = [1, 1, 1]) => part(new THREE.CapsuleGeometry(r, length, 4, 10).scale(...scale), color, x, y, z);
export const ring = (x: number, y: number, z: number, r: number, tube: number, color: string, turn?: Turn) => part(new THREE.TorusGeometry(r, tube, 6, 18), color, x, y, z, turn);
/** Part of a ball, for hair and shades. */
export const cap = (x: number, y: number, z: number, r: number, color: string, share: number, turn?: Turn) => part(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI * share), color, x, y, z, turn);

export function fuse(parts: Part[]): THREE.BufferGeometry {
  const whole = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return whole;
}

/** Shared by everything fused. `glow` lets a colour shine a little by itself, so people stand out in the dark. */
export function paint(glow = 0, opacity = 1) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: opacity < 1, opacity });
  if (glow) {
    m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * ${glow.toFixed(2)};`); };
    m.customProgramCacheKey = () => `glow${glow}`;
  }
  return m;
}
