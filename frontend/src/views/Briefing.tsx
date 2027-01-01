import { EyeOff, Fingerprint, Ghost } from "lucide-react";
import { useGame } from "../lib/game";
import { link } from "../lib/route";
import { Thing } from "../ui/marks";
import { Portrait } from "../ui/Portrait";

export function Briefing() {
  const { id, briefing: b, color } = useGame();
  return (
    <article className="dossier">
      <div className="paper">
        <h1>{b.title}</h1>
        <p className="dossier-lead">{b.summary}</p>
        <h2>The dead</h2>
        <p><strong>{b.victim.name}.</strong> {b.victim.description}.</p>
        <p><a href={link(id, "intro")}>Watch the murder again</a></p>
        <p className="spoken">The storm has cut the phone line and the doors are locked. Nobody leaves until you name the killer.</p>
        <h2>What you can rely on</h2>
        <ul className="golden">
          <li><Ghost size={24} aria-hidden="true" /><span>The killer was <strong>alone with the victim</strong>.</span></li>
          <li><Fingerprint size={24} aria-hidden="true" /><span><strong>Evidence never lies.</strong> People do.</span></li>
          <li><EyeOff size={24} aria-hidden="true" /><span>An innocent may lie about <strong>one moment</strong>, to hide a secret.</span></li>
        </ul>
        <details><summary>All the house rules</summary><ul className="rules">{b.house_rules.map((r) => <li key={r}>{r}</li>)}</ul></details>
        <h2>How to catch the killer</h2>
        <p>Find the one person with a <strong>motive</strong>, who <strong>touched the weapon</strong>, and has <strong>no alibi</strong>.</p>
        <h2>The murder weapon</h2>
        <p>Nobody saw it clearly. It was one of these, and the body will tell you which:</p>
        <div className="chip-row">{b.weapons.map((w) => <Thing key={w.id} id={w.id} />)}</div>
      </div>
      <section aria-labelledby="suspects-title">
        <h2 id="suspects-title">The suspects</h2>
        <ul className="suspect-files">
          {b.suspects.map((s) => (
            <li key={s.id}>
              <a href={link(id, "question", s.id)}>
                <Portrait id={s.id} color={color(s.id)} size={84} />
                <span><strong>{s.name}</strong><span className="muted">{s.description}</span></span>
              </a>
            </li>
          ))}
        </ul>
        <a className="button button-main" href={link(id, "house", b.murder_room_id)}>Enter the house</a>
      </section>
    </article>
  );
}
