import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useGame } from "../lib/game";
import { setTension } from "../lib/music";
import { link } from "../lib/route";
import { play } from "../lib/sound";
import { hasLowVoice } from "../lib/voice";
import { BEATS, type Beat } from "../scene/beats";
import { Portrait } from "../ui/Portrait";
import { SoundMenu } from "../ui/SoundMenu";
import { shortName } from "../lib/game";

const MurderScene = lazy(() => import("../scene/MurderScene"));
const strike = () => window.dispatchEvent(new Event("lightning"));
/** What is heard, and when. */
const CUES: [number, (victim: string) => void][] = [
  [1.2, strike], [5.4, () => play("steps")], [BEATS.dark, () => play("creak")],
  ...[1, 1.8, 2.6, 3.4].map((t): [number, () => void] => [BEATS.dark + t, () => play("tread")]),
  [BEATS.strike - 1.1, () => play("rise")], [BEATS.strike, (victim) => { strike(); play("stab"); play("scream", hasLowVoice(victim) ? 0.72 : 1); }], [BEATS.strike + 0.9, () => play("stab")],
  [BEATS.strike + 1.7, () => play("fall")], ...[0.3, 1.1, 1.9, 2.7].map((t): [number, () => void] => [BEATS.leave + t, () => play("tread")]),
  [BEATS.end, () => { strike(); play("clash"); }],
];

/** The murder, as far as anyone knows it: who died, and where. The browser has not been told who did it or
 *  with what, so the killer is the same hooded shape, and the weapon the same wrapped one, in every case. */
export function Intro() {
  const { id, briefing: b, name, color } = useGame();
  const still = useReducedMotion() ?? false;
  const time = useRef(0);
  const [beat, setBeat] = useState<Beat>("storm");
  const [take, setTake] = useState(0);
  const first = shortName(b.victim.name);
  const room = name(b.murder_room_id).toLowerCase();
  const done = beat === "end";
  useEffect(() => {
    document.title = `The murder | ${b.title} | Little Liars`;
    time.current = 0;
    setBeat("storm");
    let [last, frame, cue] = [performance.now(), 0, 0];
    const run = (now: number) => {
      time.current += Math.min((now - last) / 1000, 0.1);
      last = now;
      while (cue < CUES.length && time.current >= CUES[cue][0]) CUES[cue++][1](b.victim.id);
      setBeat((Object.keys(BEATS) as Beat[]).reverse().find((k) => time.current >= BEATS[k])!);
      frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [take, b.title, b.victim.id]);
  useEffect(() => { setTension(({ storm: 0.35, alone: 0.45, dark: 0.8, turn: 1, strike: 1, fallen: 0.5, leave: 0.3, end: 0.6 })[beat]); return () => setTension(0.35); }, [beat]);
  useEffect(() => {
    const skip = (e: KeyboardEvent) => { if (e.key === "Escape") window.location.hash = link(id, "briefing"); };
    document.addEventListener("keydown", skip);
    return () => document.removeEventListener("keydown", skip);
  }, [id]);
  const caption: Partial<Record<Beat, string>> = {
    storm: "Tonight. A storm has cut the road and the phone.",
    alone: `${b.victim.name} is alone in the ${room}.`,
    dark: `Someone steps out of the dark, hiding something in a black cloth.`,
    turn: `${first} turns round, and knows the face under the hood.`,
    fallen: "No one heard a thing over the thunder.",
    leave: "The killer goes back to join the others.",
  };
  return (
    <main className="film" data-beat={beat}>
      <Suspense fallback={null}><MurderScene key={take} time={time} beat={beat} still={still} label={`${b.victim.name} is attacked from behind in the ${room} by a hooded figure whose face is never seen, with something wrapped in a black cloth.`} /></Suspense>
      <div aria-live="polite">
        <AnimatePresence mode="wait">
          {caption[beat] && <motion.p key={beat} className="film-caption" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.6 }}>{caption[beat]}</motion.p>}
        </AnimatePresence>
      </div>
      <div className="film-tools"><SoundMenu />{!done && <a className="button button-plain" href={link(id, "briefing")}>Skip</a>}</div>
      {done && (
        <motion.section className="film-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 1 }}>
          <h1>Who killed {b.victim.name}?</h1>
          <p>It happened in the {room}, between {b.murder_window[0].label} and {b.murder_window.at(-1)!.label}. Nobody saw the weapon. One of these people did it.</p>
          <ul>{b.suspects.map((s, i) => <motion.li key={s.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 + i * 0.25 }}><Portrait id={s.id} color={color(s.id)} size={72} />{shortName(s.name)}</motion.li>)}</ul>
          <div className="row">
            <a className="button button-main" href={link(id, "briefing")}>Open the case file</a>
            <button type="button" className="button button-plain" onClick={() => setTake(take + 1)}>Watch again</button>
          </div>
        </motion.section>
      )}
    </main>
  );
}
