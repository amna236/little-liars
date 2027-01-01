import { useState, type CSSProperties } from "react";
import { useCase, useGame } from "../lib/game";
import { link } from "../lib/route";
import { Loading, Problem } from "../ui/bits";
import { ROOMS, roomColor } from "../ui/marks";
import { Portrait } from "../ui/Portrait";

const STATE = { unknown: "Unknown", consistent: "Accounts agree", conflicting: "Accounts clash" };

export function TimelineView() {
  const { id, briefing: b, name, color } = useGame();
  const { data, error } = useCase("timeline");
  const evidence = useCase("evidence").data ?? [];
  const [picked, setPicked] = useState<[string, number] | null>(null);
  if (error) return <Problem error={error} />;
  if (!data) return <Loading what="Laying out the evening" />;
  const time = evidence.find((e) => e.fact.predicate === "murder_time")?.fact.args[0];
  const window = new Set(time ? [Number(time)] : b.murder_window.map((t) => t.time));
  const slot = picked && data.rows.find((r) => r.person_id === picked[0])!.slots[picked[1] - 1];
  return (
    <div className="timeline">
      <h1>The evening, as told</h1>
      <p className="muted">Every room has its own colour. Read across to follow a person, and down to see who was together. The marked column is the murder. Choose a square to see who says so.</p>
      <div className="table-scroll" tabIndex={0} role="group" aria-label="Timeline table">
        <table>
          <thead><tr><th scope="col">Person</th>{b.times.map((t) => <th key={t.time} scope="col" className={window.has(t.time) ? "in-window" : ""}>{t.label}</th>)}</tr></thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.person_id}>
                <th scope="row"><span className="who"><Portrait id={row.person_id} color={color(row.person_id)} size={34} />{name(row.person_id)}</span></th>
                {row.slots.map((s) => {
                  const active = s.entries.filter((e) => e.status === "active");
                  const rooms = [...new Set(active.map((e) => e.room_id))];
                  const solid = active.some((e) => e.source === "evidence");
                  const on = picked?.[0] === row.person_id && picked[1] === s.time;
                  return (
                    <td key={s.time} className={window.has(s.time) ? "in-window" : ""}>
                      <button type="button" className={`slot is-${s.state}${solid ? " is-solid" : ""}`} style={rooms.length === 1 ? { "--room": roomColor(rooms[0]) } as CSSProperties : undefined} aria-pressed={on} disabled={!s.entries.length}
                        aria-label={`${name(row.person_id)} at ${s.label}: ${rooms.map(name).join(" or ") || "unknown"}. ${STATE[s.state]}.`} onClick={() => setPicked(on ? null : [row.person_id, s.time])}>
                        {rooms.map((r) => { const Icon = ROOMS[r]?.[0]; return <span key={r}>{Icon && <Icon size={17} aria-hidden="true" />}{name(r)}</span>; })}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="key"><li><i className="swatch is-consistent" />What people say</li><li><i className="swatch is-solid" />Proven by evidence</li><li><i className="swatch is-conflicting" />Accounts clash</li></ul>
      <section className="slot-detail" aria-live="polite">
        {slot && picked && (
          <>
            <h2>{name(picked[0])} at {slot.label}</h2>
            <ul>{slot.entries.map((e) => (
              <li key={e.source_id} className={e.status === "withdrawn" ? "is-withdrawn" : ""}>
                <strong>{name(e.room_id)}</strong> {e.source === "evidence" ? evidence.find((x) => x.id === e.source_id)?.text ?? "Physical evidence" : e.speaker_id === picked[0] ? "in their own words" : `according to ${name(e.speaker_id!)}`}{e.status === "withdrawn" && " (taken back)"}
              </li>))}
            </ul>
            {slot.state === "conflicting" && <a className="button button-plain" href={link(id, "board")}>Open the board</a>}
          </>
        )}
      </section>
    </div>
  );
}
