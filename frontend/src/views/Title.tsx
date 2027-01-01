import { useMutation } from "@tanstack/react-query";
import { FolderOpen, Play } from "lucide-react";
import { motion } from "motion/react";
import { lazy, Suspense, useRef, useState } from "react";
import { api, ApiError } from "../lib/api";
import { go, link } from "../lib/route";
import { read, write } from "../lib/storage";
import type { CaseInfo, Difficulty, SaveFile } from "../lib/types";
import { Button, Problem } from "../ui/bits";
import { SoundMenu } from "../ui/SoundMenu";

const TitleHouse = lazy(() => import("../scene/TitleHouse"));
const LEVELS: { id: Difficulty; name: string; text: string }[] = [
  { id: "easy", name: "Easy", text: "4 suspects, a short evening. One innocent lies." },
  { id: "medium", name: "Medium", text: "4 suspects, a longer evening. Two innocents lie." },
  { id: "hard", name: "Hard", text: "5 suspects. Three innocents lie, and the killer is slow to crack." },
];

export function Title() {
  const [level, setLevel] = useState<Difficulty>("easy");
  const file = useRef<HTMLInputElement>(null);
  const last = read<string | null>("last", null);
  const open = (info: CaseInfo, view: "intro" | "house") => { write("last", info.case_id); go(link(info.case_id, view)); };
  const start = useMutation({ mutationFn: () => api.generate(level), onSuccess: (info) => open(info, "intro") });
  const load = useMutation({
    mutationFn: async (picked: File) => {
      let save: SaveFile;
      try { save = JSON.parse(await picked.text()); } catch { throw new Error("That file isn't a Little Liars save."); }
      if (save?.format !== "little-liars-save") throw new Error("That file isn't a Little Liars save.");
      try { return await api.restore(save, false); } catch (e) {
        if (!(e instanceof ApiError && e.status === 409)) throw e;
        if (!window.confirm("This case is already open. Replace it with the saved version?")) return api.info(save.case_id);
        return api.restore(save, true);
      }
    },
    onSuccess: (info) => { window.location.hash = link(info.case_id, "house"); window.location.reload(); },
  });
  return (
    <main className="title">
      <Suspense fallback={null}><TitleHouse /></Suspense>
      <div className="title-sound"><SoundMenu /></div>
      <motion.div className="title-panel" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}>
        <h1>Little <span>Liars</span></h1>
        <p className="title-lead">The storm has cut the road and the phone. Someone in this house has killed tonight. Everyone in it has something to hide, and they are watching what you know.</p>
        <fieldset className="levels">
          <legend>Choose a case</legend>
          {LEVELS.map((l) => (
            <label key={l.id} className="level">
              <input type="radio" name="level" checked={level === l.id} onChange={() => setLevel(l.id)} />
              <span><strong>{l.name}</strong> {l.text}</span>
            </label>
          ))}
        </fieldset>
        <div className="row">
          <Button look="main" icon={Play} busy={start.isPending} onClick={() => start.mutate()}>{start.isPending ? "Setting the scene" : "New case"}</Button>
          {last && <a className="button button-plain" href={link(last, "house")}>Continue last case</a>}
          <Button icon={FolderOpen} busy={load.isPending} onClick={() => file.current?.click()}>Load a save</Button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) load.mutate(f); e.target.value = ""; }} />
        </div>
        <Problem error={start.error ?? load.error} />
      </motion.div>
    </main>
  );
}
