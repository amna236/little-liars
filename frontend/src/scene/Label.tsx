import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

const [FONT, SCALE] = ["650 26px 'Familjen Grotesk Variable', sans-serif", 3];

/** Label height in scene units: never under about 17 pixels on screen. */
export function useLabelHeight(wanted: number) {
  const { camera, size } = useThree();
  const view = 2 * camera.position.length() * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2));
  return Math.max(wanted, (17 * view) / size.height);
}

/** A text tag that always faces the camera. Drawn on a texture, so no DOM is mixed into the scene. */
export function Label({ text, position, background, color, height: wanted = 0.25 }: { text: string; position: [number, number, number]; background: string; color: string; height?: number }) {
  const height = useLabelHeight(wanted);
  const { texture, ratio, draw } = useMemo(() => {
    const canvas = document.createElement("canvas");
    const pen = canvas.getContext("2d")!;
    pen.font = FONT;
    const width = Math.ceil(pen.measureText(text).width) + 26;
    canvas.width = width * SCALE;
    canvas.height = 40 * SCALE;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const draw = () => {
      pen.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      pen.clearRect(0, 0, width, 40);
      pen.fillStyle = background;
      pen.beginPath(); pen.roundRect(0, 0, width, 40, 7); pen.fill();
      pen.fillStyle = color;
      pen.font = FONT; pen.textAlign = "center"; pen.textBaseline = "middle";
      pen.fillText(text, width / 2, 21);
      texture.needsUpdate = true;
    };
    return { texture, ratio: width / 40, draw };
  }, [text, background, color]);
  useEffect(() => {
    draw();
    void document.fonts.load(FONT, text).then(draw);
    return () => texture.dispose();
  }, [draw, texture, text]);
  return (
    <sprite position={position} scale={[height * ratio, height, 1]} renderOrder={10}>
      <spriteMaterial map={texture} depthTest={false} depthWrite={false} transparent fog={false} toneMapped={false} />
    </sprite>
  );
}
