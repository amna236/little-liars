import { Banknote, Cable, Cctv, CookingPot, Fingerprint, FlaskConical, Flame, Frame, HeartCrack, LampDesk, LibraryBig, Mail, MailWarning, Microscope, Music, Radar, ScrollText, Skull, Sofa, Sprout, Stethoscope, Sword, Swords, UtensilsCrossed, Wine, Wrench, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { shortName, useGame } from "../lib/game";
import { Portrait } from "./Portrait";

/** Each room keeps one colour and one icon everywhere, so a route can be remembered as a pattern. */
export const ROOMS: Record<string, [LucideIcon, string]> = {
  library: [LibraryBig, "#d79a5b"], kitchen: [CookingPot, "#f0c75e"], study: [LampDesk, "#8fb8e8"], ballroom: [Music, "#e58fb1"],
  conservatory: [Sprout, "#8fce7e"], cellar: [Wine, "#b99af0"], gallery: [Frame, "#6fd0c5"], lounge: [Sofa, "#f0876a"],
};
const THINGS: Record<string, LucideIcon> = {
  knife: UtensilsCrossed, candlestick: Flame, rope: Cable, poison: FlaskConical, wrench: Wrench, dagger: Sword,
  inheritance: ScrollText, blackmail: MailWarning, jealousy: HeartCrack, revenge: Swords, money: Banknote,
};
export const SOURCES: Record<string, [LucideIcon, string]> = {
  coroner: [Stethoscope, "Coroner's report"], forensics: [Microscope, "Forensic match"], letter: [Mail, "Letter"],
  fingerprint: [Fingerprint, "Fingerprint"], cctv: [Cctv, "Camera still"], sensor: [Radar, "Motion sensor"],
};
export const roomColor = (id: string) => ROOMS[id]?.[1] ?? "#ece3cf";
export const thingIcon = (id: string) => THINGS[id] ?? Skull;

export function RoomChip({ id }: { id: string }) {
  const { name } = useGame();
  const Icon = ROOMS[id]?.[0] ?? Sofa;
  return <span className="room-chip" style={{ "--room": roomColor(id) } as CSSProperties}><Icon size={16} aria-hidden="true" />{name(id)}</span>;
}
export function Thing({ id }: { id: string }) {
  const { name } = useGame();
  const Icon = thingIcon(id);
  return <span className="thing"><Icon size={17} aria-hidden="true" />{name(id)}</span>;
}
export function Face({ id, size = 34 }: { id: string; size?: number }) {
  const { name, color } = useGame();
  return <span className="face"><Portrait id={id} color={color(id)} size={size} /><b>{shortName(name(id))}</b></span>;
}
export function Source({ kind }: { kind: string }) {
  const [Icon, label] = SOURCES[kind] ?? [Skull, "Evidence"];
  return <small className="source"><Icon size={16} aria-hidden="true" />{label}</small>;
}
