import { ArrowRight, Check, Compass } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useGuide } from "../lib/guide";
import { useRoute } from "../lib/route";

/** The step-by-step guide: one instruction, why it matters, and a button that takes you there. */
export function Coach() {
  const { steps, current, hint, on, setOn } = useGuide();
  useRoute(); // redraw on every move
  if (!on || !current) return null;
  const there = window.location.hash === current.href;
  const n = steps.indexOf(current);
  return (
    <section className="coach" aria-label="Guide">
      <Compass size={26} aria-hidden="true" />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={current.key} className="coach-text" aria-live="polite" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}>
          <p><strong>{n + 1}. {current.title}</strong>{current.progress && <span className="coach-count">{current.progress}</span>}</p>
          <p className="muted">{current.why}</p>
        </motion.div>
      </AnimatePresence>
      {there ? <p className="coach-now">{hint && "Now press the glowing button"}</p> : current.href && <a className="button button-main" href={current.href}>{current.action}<ArrowRight size={18} aria-hidden="true" /></a>}
      <details className="coach-steps">
        <summary>All {steps.length} steps</summary>
        <ol>{steps.map((s) => <li key={s.key} className={s === current ? "is-now" : s.done ? "is-done" : ""}>{s.done && <Check size={16} aria-label="Done" />}{s.title}</li>)}</ol>
        <button type="button" className="button button-plain" onClick={() => setOn(false)}>Hide the guide</button>
      </details>
    </section>
  );
}
