import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useCase, useGame } from "../lib/game";
import { link } from "../lib/route";
import { play } from "../lib/sound";
import type { Contradiction } from "../lib/types";
import { FactPic } from "./Fact";

/** Announces a contradiction the moment it appears. */
export function Clash({ quiet }: { quiet: boolean }) {
  const { id } = useGame();
  const conflicts = useCase("contradictions").data;
  const seen = useRef<Set<string> | null>(null);
  const [news, setNews] = useState<Contradiction | null>(null);
  useEffect(() => {
    if (!conflicts) return;
    const fresh = seen.current && conflicts.find((c) => !seen.current!.has(c.id));
    seen.current = new Set([...(seen.current ?? []), ...conflicts.map((c) => c.id)]);
    if (fresh) { setNews(fresh); play("clash"); }
    else setNews((n) => (n && conflicts.some((c) => c.id === n.id) ? n : null));
  }, [conflicts]);
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(() => setNews(null), 9000);
    return () => clearTimeout(timer);
  }, [news]);
  return (
    <div className="clash-area" role="status">
      <AnimatePresence>
        {news && !quiet && (
          <motion.div key={news.id} className="clash" initial={{ opacity: 0, y: 40, rotate: -4 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ type: "spring", stiffness: 380, damping: 24 }}>
            <h2>Someone is lying</h2>
            {news.facts.map((f) => <FactPic key={f.text} fact={f} />)}
            <a className="button button-danger" href={link(id, "board")} onClick={() => setNews(null)}>See it on the board</a>
            <button type="button" className="clash-close" aria-label="Dismiss" onClick={() => setNews(null)}><X size={18} aria-hidden="true" /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
