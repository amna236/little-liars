import { BookOpenText, Brain, Compass, Download, Gavel, House, Lightbulb, MessageCircleQuestion, NotebookPen, Pin, Clock3 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { api } from "../lib/api";
import { useCase, useGame } from "../lib/game";
import { GuideProvider, useGuide } from "../lib/guide";
import { go, link, type Route, type View } from "../lib/route";
import { setTension } from "../lib/music";
import { Loading, Problem } from "../ui/bits";
import { Clash } from "../ui/Clash";
import { Coach } from "../ui/Coach";
import { SoundMenu } from "../ui/SoundMenu";
import { OutcomeProvider } from "../ui/Outcome";
import { AccuseView } from "./AccuseView";
import { AssistantView } from "./AssistantView";
import { BoardView } from "./BoardView";
import { Briefing } from "./Briefing";
import { MindView } from "./MindView";
import { NotesView } from "./NotesView";
import { QuestionView } from "./QuestionView";
import { TimelineView } from "./TimelineView";

const HouseView = lazy(() => import("./HouseView"));
const NAV = [
  { view: "house", label: "House", icon: House }, { view: "question", label: "Question", icon: MessageCircleQuestion }, { view: "notes", label: "Notes", icon: NotebookPen },
  { view: "board", label: "Board", icon: Pin }, { view: "timeline", label: "Timeline", icon: Clock3 },
  { view: "assistant", label: "Assistant", icon: Lightbulb },
] as const;
const TITLES: Record<View, string> = { house: "House", question: "Question", board: "Evidence board", timeline: "Timeline", assistant: "Assistant", notes: "Notes", mind: "Mind panel", accuse: "Accuse", briefing: "Case file", intro: "The murder" };

export const Shell = ({ route }: { route: Route }) => <GuideProvider view={route.view}><Desk route={route} /></GuideProvider>;

function Desk({ route }: { route: Route }) {
  const { id, briefing, closed } = useGame();
  const conflicts = useCase("contradictions").data?.length ?? 0;
  const { on: guided, setOn: setGuided, hint, current, steps } = useGuide();
  // The closer to the killer, the tighter the music.
  const near = Math.max(0, steps.findIndex((s) => s.key === current?.key));
  const tension = closed ? 0.15 : route.view === "accuse" ? 1 : Math.min(0.9, 0.3 + near * 0.075 + (route.view === "question" ? 0.1 : 0));
  useEffect(() => { setTension(tension); return () => setTension(0.35); }, [tension]);
  const [error, setError] = useState<Error | null>(null);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    document.title = `${TITLES[route.view]} | ${briefing.title} | Little Liars`;
    if (first.current) first.current = false; else main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [route.view, briefing.title]);
  useEffect(() => { if (closed && route.view === "accuse") return; if (closed && !sessionStorage.getItem(id)) { sessionStorage.setItem(id, "seen"); go(link(id, "accuse")); } }, [closed, id, route.view]);

  const save = async () => {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await api.save(id))], { type: "application/json" }));
      Object.assign(document.createElement("a"), { href: url, download: `little-liars-${id.slice(0, 8)}.json` }).click();
      URL.revokeObjectURL(url);
      setError(null);
    } catch (e) { setError(e as Error); }
  };
  const tool = (view: View, label: string, Icon: typeof Brain) => (
    <a className="tool" href={link(id, view)} aria-current={route.view === view ? "page" : undefined}><Icon size={18} aria-hidden="true" /><span>{label}</span></a>
  );
  return (
    <OutcomeProvider>
      <div className="shell" style={{ "--dread": tension } as CSSProperties}>
        <header className="topbar">
          <a className="brand" href="#/">Little Liars</a>
          <p className="case-title">{briefing.title}</p>
          <div className="tools">
            {tool("briefing", "Case file", BookOpenText)}
            {tool("mind", "Minds", Brain)}
            <button type="button" className="tool" aria-pressed={guided} onClick={() => setGuided(!guided)}><Compass size={18} aria-hidden="true" /><span>Guide</span></button>
            <SoundMenu />
            <button type="button" className="tool" onClick={save}><Download size={18} aria-hidden="true" /><span>Save</span></button>
            <a className="button button-danger" href={link(id, "accuse")}><Gavel size={18} aria-hidden="true" /><span>{closed ? "Verdict" : "Accuse"}</span></a>
          </div>
        </header>
        <nav className="rail" aria-label="Investigation">
          {NAV.map(({ view, label, icon: Icon }) => (
            <a key={view} href={link(id, view)} className={guided && route.view !== view && (hint?.view === view || (current?.key === "compare" && view === "notes")) ? "is-hinted" : undefined} aria-current={route.view === view ? "page" : undefined}>
              {route.view === view && <motion.span layoutId="rail-mark" className="rail-mark" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
              <Icon size={22} aria-hidden="true" /><span>{label}</span>
              {view === "board" && conflicts > 0 && <b className="count">{conflicts}<span className="sr"> contradictions</span></b>}
            </a>
          ))}
        </nav>
        <main ref={main} tabIndex={-1} className={`view view-${route.view}`}>
          <Coach />
          <Problem error={error} />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={route.view} className="view-inner" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.25 }}>
              <Suspense fallback={<Loading what="Opening the house" />}><Screen route={route} /></Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
        <Clash quiet={route.view === "board"} />
      </div>
    </OutcomeProvider>
  );
}

function Screen({ route: { view, focus } }: { route: Route }) {
  switch (view) {
    case "house": return <HouseView focus={focus} />;
    case "notes": return <NotesView />;
    case "question": return <QuestionView focus={focus} />;
    case "board": return <BoardView />;
    case "timeline": return <TimelineView />;
    case "assistant": return <AssistantView />;
    case "mind": return <MindView />;
    case "accuse": return <AccuseView />;
    case "intro": case "briefing": return <Briefing />;
  }
}
