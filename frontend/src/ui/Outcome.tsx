import { AnimatePresence, motion } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useGame } from "../lib/game";
import { play } from "../lib/sound";
import { lead } from "../lib/speech";
import { hush, say, script, useTalk } from "../lib/voice";
import type { ConfrontResult } from "../lib/types";
import { Button } from "./bits";
import { Said } from "./Fact";
import { Portrait } from "./Portrait";
import { Spotlight } from "./Spotlight";

const OutcomeContext = createContext<(r: ConfrontResult) => void>(() => {});
export const useOutcome = () => useContext(OutcomeContext);

const MEANING = {
  confession: "You have your killer. Make the accusation.",
  admit: "They were hiding a private secret, not a murder. What they say now is true.",
  repair: "They dropped a lie and told a new story. Check the new one too: people who keep changing their story have something to hide.",
  deflect: "Either they are telling the truth and someone else is lying, or they have not run out of excuses yet.",
};
const HEADLINE = { admit: "The truth comes out", repair: "The story changes", deflect: "They hold firm" };

/** The moment of confrontation. Uses a native dialog for focus and Escape handling. */
export function OutcomeProvider({ children }: { children: ReactNode }) {
  const [result, show] = useState<ConfrontResult | null>(null);
  return (
    <OutcomeContext.Provider value={show}>
      {children}
      <AnimatePresence>{result && <Outcome key={result.interaction.id} result={result} close={() => show(null)} />}</AnimatePresence>
    </OutcomeContext.Provider>
  );
}

function Outcome({ result, close }: { result: ConfrontResult; close: () => void }) {
  const { name, color, briefing } = useGame();
  const talking = useTalk()?.who === result.interaction.suspect_id;
  const ref = useRef<HTMLDialogElement>(null);
  const who = result.interaction.suspect_id;
  useEffect(() => { const d = ref.current; d?.showModal(); play("slam"); play(result.confessed ? "confession" : result.response === "deflect" ? "nothing" : "shaken"); const speech = setTimeout(() => say(who, script(result.interaction, who, name, briefing.times)), 900); return () => { clearTimeout(speech); hush(); d?.close(); }; }, []);
  return (
    <motion.dialog ref={ref} className={`outcome is-${result.confessed ? "confession" : result.response}`} aria-labelledby="outcome-title" onCancel={(e) => { e.preventDefault(); close(); }}
      initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}>
      <Spotlight size={460} />
      <div className="outcome-face">
        <Portrait id={who} color={color(who)} composure={result.composure} size={150} talking={talking} />
        <p>{name(who)}</p>
      </div>
      <div className="outcome-text">
        <h2 id="outcome-title">{result.confessed ? "A confession" : HEADLINE[result.response]}</h2>
        <p className="spoken">{lead(result.interaction.answer, result.interaction.claims.length)}</p>
        {result.interaction.claims.length > 0 && <motion.div initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7 }}><Said facts={result.interaction.claims.map((c) => c.fact)} /></motion.div>}
        <p className="meaning">{MEANING[result.confessed ? "confession" : result.response]}</p>
        <ul className="outcome-notes">
          {result.withdrawn_claim_ids.length > 0 && <li>Took back {result.withdrawn_claim_ids.length} earlier {result.withdrawn_claim_ids.length === 1 ? "statement" : "statements"}.</li>}
          {result.new_contradictions.length > 0 && <li>The new story creates {result.new_contradictions.length} more {result.new_contradictions.length === 1 ? "contradiction" : "contradictions"}.</li>}
        </ul>
        <Button look="main" onClick={close} autoFocus>Continue</Button>
      </div>
    </motion.dialog>
  );
}
