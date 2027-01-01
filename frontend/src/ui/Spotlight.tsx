import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect, useRef } from "react";

/** Lamp that follows the pointer. Structure adapted from 21st.dev/@ibelick/components/spotlight,
 *  with listener cleanup, resting position and reduced-motion support added. */
export function Spotlight({ size = 520 }: { size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const x = useSpring(0, { stiffness: 90, damping: 22 });
  const y = useSpring(0, { stiffness: 90, damping: 22 });
  const translateX = useTransform(x, (v) => v - size / 2);
  const translateY = useTransform(y, (v) => v - size / 2);
  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const rest = () => { x.set(parent.clientWidth / 2); y.set(parent.clientHeight * 0.38); };
    x.jump(parent.clientWidth / 2); y.jump(parent.clientHeight * 0.38);
    if (still) return;
    const move = (e: PointerEvent) => {
      const box = parent.getBoundingClientRect();
      x.set(e.clientX - box.left); y.set(e.clientY - box.top);
    };
    parent.addEventListener("pointermove", move);
    parent.addEventListener("pointerleave", rest);
    return () => { parent.removeEventListener("pointermove", move); parent.removeEventListener("pointerleave", rest); };
  }, [x, y, still]);
  return <motion.div ref={ref} className="spotlight" aria-hidden="true" style={{ width: size, height: size, x: translateX, y: translateY }} />;
}
