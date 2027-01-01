"""Generate a ground truth, then keep it only if the player can solve it."""
import logging
import random
import time

from app.core.exceptions import CaseGenerationError, ReasoningTimeout
from app.models.case import Case, Entity, GroundTruth, PublicWorld
from app.models.evidence import Evidence
from app.models.fact import fact, parse
from app.models.suspect import Mind
from app.reasoning.case_generator import content
from app.reasoning.case_generator.clues import assemble_evidence
from app.reasoning.lie_planner.strategy import adopt_initial_story
from app.reasoning.npc_minds.knowledge import derive_minds
from app.reasoning.solver import Program

log = logging.getLogger("little_liars.generator")
GENERATION = ("world_rules.lp", "murder_rules.lp", "case_generation.lp")
MAX_ATTEMPTS = 25
MAX_STALLS = 2
# suspects, time points, innocents who actively lie, killer's confession threshold
DIFFICULTY = {"easy": (4, 6, 1, 2), "medium": (4, 8, 2, 3), "hard": (5, 10, 3, 5)}
# Extra cameras that place an innocent elsewhere at the murder: a head start, never the whole answer.
EXTRA_CAMERAS = {"easy": 1, "medium": 0, "hard": 0}


def generate_case(difficulty: str, seed: int) -> tuple[Case, dict[str, Mind]]:
    started = time.perf_counter()
    rng = random.Random(seed)
    stalls = 0
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            built = _attempt(difficulty, seed, rng)
        except ReasoningTimeout:            # a busy computer, not a bad case: try another world
            stalls += 1
            if stalls > MAX_STALLS:
                raise
            continue
        if built:
            log.info("case generated difficulty=%s attempts=%d ms=%.0f", difficulty, attempt,
                     1000 * (time.perf_counter() - started))
            return built
    raise CaseGenerationError("No solvable case was found. Try again with a new seed.")


def _attempt(difficulty: str, seed: int, rng: random.Random) -> tuple[Case, dict[str, Mind]] | None:
    n_suspects, times, liars, threshold = DIFFICULTY[difficulty]
    entities = _pick_world(rng, n_suspects)
    text = _generation_facts(entities, times) + f" #const n_liars={liars}."
    options = [f"--seed={rng.randrange(1 << 30)}", "--rand-freq=1", "--sign-def=rnd"]
    model = Program(GENERATION, text, options).first_model()
    if model is None:
        return None
    truth = _read_truth(model)
    murder_room = next(parse(f).args[0] for f in model if f.startswith("murder_room("))
    # Three time points containing the murder at a random position, so its
    # middle gives nothing away.
    start = rng.randint(max(1, truth.murder_time - 2), min(truth.murder_time, times - 2))
    public = PublicWorld(**entities, times=times, murder_room=murder_room,
                         window=list(range(start, start + 3)))
    minds = derive_minds(public, truth)
    for mind in minds.values():
        mind.threshold = threshold if mind.is_killer else 3
        adopt_initial_story(public, mind)
    if sum(m.secret is not None and m.secret.strategy == "lie" for m in minds.values()) != liars:
        return None                     # some liar found no believable cover story
    evidence = assemble_evidence(public, truth, minds, rng, EXTRA_CAMERAS[difficulty])
    if evidence is None:
        return None
    return Case(seed=seed, difficulty=difficulty, public=public, truth=truth,
                evidence=_shuffle(evidence, rng)), minds


def _pick_world(rng: random.Random, n_suspects: int) -> dict:
    def entities(rows, count):
        return [Entity(id=r[0], name=r[1], description=r[2] if len(r) > 2 else "")
                for r in rng.sample(rows, count)]
    rooms = entities(content.ROOMS, 6)
    victim, *suspects = entities(content.PEOPLE, n_suspects + 1)
    victim.description = rng.choice(content.VICTIM_ROLES)
    return {"suspects": suspects, "victim": victim,
            "rooms": rooms, "weapons": entities(content.WEAPONS, 4),
            "motives": entities(content.MOTIVES, len(content.MOTIVES)),
            "doors": [(rooms[a].id, rooms[b].id) for a, b in rng.choice(content.LAYOUTS)]}


def _generation_facts(entities: dict, times: int) -> str:
    facts = [fact(pred, e.id) for pred, key in (("suspect", "suspects"), ("room", "rooms"),
             ("weapon", "weapons"), ("motive_kind", "motives")) for e in entities[key]]
    facts += [fact("victim", entities["victim"].id)]
    facts += [fact("door", a, b) for a, b in entities["doors"]]
    facts += [fact("secret_kind", k) for k in content.SECRETS]
    return f"time(1..{times}). " + " ".join(f + "." for f in facts)


def _read_truth(model: set[str]) -> GroundTruth:
    single = {parse(f).pred: parse(f).args[0] for f in model
              if parse(f).pred in {"killer", "murder_time", "murder_weapon"}}
    motive = next(parse(f).args[1] for f in model
                  if f.startswith(f"motive({single['killer']},"))
    return GroundTruth(**single, killer_motive=motive,
                       facts=sorted(f for f in model if not f.startswith("murder_room(")))


def _shuffle(evidence: list[Evidence], rng: random.Random) -> list[Evidence]:
    """Number the evidence in random order so an id says nothing about its role."""
    rng.shuffle(evidence)
    for i, item in enumerate(evidence, 1):
        item.id = f"E{i:02d}"
    return evidence
