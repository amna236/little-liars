import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef } from "react";
import { useVolumes } from "../lib/sound";
import { hush } from "../lib/voice";

/** Music and effects, each with its own volume. */
export function SoundMenu() {
  const [volumes, setVolumes] = useVolumes();
  const menu = useRef<HTMLDetailsElement>(null);
  const silent = !volumes.music && !volumes.effects && !volumes.voices;
  useEffect(() => {
    const close = (e: Event) => { if (menu.current && (e instanceof KeyboardEvent ? e.key === "Escape" : !menu.current.contains(e.target as Node))) menu.current.open = false; };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, []);
  return (
    <details className="sound-menu" ref={menu}>
      <summary className="tool">{silent ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}<span>Sound</span></summary>
      <div className="sound-panel">
        {(["music", "effects", "voices"] as const).map((k) => (
          <label key={k}>{{ music: "Music", effects: "Effects", voices: "Voices" }[k]}
            <input type="range" min={0} max={1} step={0.05} value={volumes[k]} onChange={(e) => setVolumes({ ...volumes, [k]: Number(e.target.value) })} />
          </label>
        ))}
        <button type="button" className="button button-plain" onClick={() => { if (!silent) hush(); setVolumes(silent ? { music: 0.7, effects: 0.8, voices: 1 } : { music: 0, effects: 0, voices: 0 }); }}>{silent ? "Turn sound on" : "Mute everything"}</button>
      </div>
    </details>
  );
}
