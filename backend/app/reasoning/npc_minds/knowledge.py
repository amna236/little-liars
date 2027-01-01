"""Derive what each suspect knows and believes from what they could observe."""
from app.models.case import GroundTruth, PublicWorld
from app.models.fact import parse
from app.models.suspect import ASSUMPTION, Mind, Secret
from app.reasoning.solver import Program


def derive_minds(public: PublicWorld, truth: GroundTruth) -> dict[str, Mind]:
    base = [f for f in truth.facts if parse(f).pred not in {"secret", "liar"}]
    known = Program(("observation_rules.lp",),
                    public.asp() + " " + " ".join(f + "." for f in base)).first_model() or set()
    knowledge: dict[str, list[str]] = {s: [] for s in public.suspect_ids}
    beliefs: dict[str, dict[str, int]] = {s: {} for s in public.suspect_ids}
    for atom in sorted(known):
        pred, _, rest = atom.partition("(")
        if pred in {"knows", "believes"}:
            agent, _, content = rest[:-1].partition(",")
            if pred == "knows":
                knowledge[agent].append(content)
            else:
                beliefs[agent][content] = ASSUMPTION

    minds = {s: Mind(suspect_id=s, is_killer=s == truth.killer, knowledge=knowledge[s],
                     beliefs=beliefs[s], story={}) for s in public.suspect_ids}
    for mind in minds.values():
        mind.story = mind.route()
    liars = {parse(f).args[0] for f in truth.facts if f.startswith("liar(")}
    for f in truth.facts:
        if f.startswith("secret("):
            who, kind, when = parse(f).args
            mind = minds[who]
            mind.secret = Secret(kind=kind, time=when, fact=f"at({who},{mind.route()[when]},{when})",
                                 strategy="lie" if who in liars else "evade")
    return minds
