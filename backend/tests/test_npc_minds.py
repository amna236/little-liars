from app.models.fact import fact, parse, time_of
from app.reasoning.npc_minds.responder import Question, answer


def test_knowledge_is_exactly_what_was_observable(generated):
    case, minds = generated
    at = {p.args for p in map(parse, case.truth.facts) if p.pred == "at"}
    for me, mind in minds.items():
        mine = {(r, t) for p, r, t in at if p == me}
        assert {parse(f).args for f in mind.knowledge if f.startswith("at(")} == {
            (p, r, t) for p, r, t in at if (r, t) in mine}
        for f in mind.knowledge:
            pred, a = parse(f)
            if pred == "weapon_at":
                assert (a[1], a[2]) in mine and f in case.truth.facts
            elif pred == "has":
                assert f in case.truth.facts and any((a[0], r, a[2]) in at for r, t in mine if t == a[2])
            elif pred in {"motive", "no_motive"}:
                assert a[0] == me


def test_only_the_killer_knows_the_crime(generated):
    _, minds = generated
    for mind in minds.values():
        crime = {parse(f).pred for f in mind.knowledge} & {"killer", "murder_time", "murder_weapon"}
        assert bool(crime) == mind.is_killer


def test_beliefs_are_separate_from_knowledge_and_can_be_wrong(generated):
    case, minds = generated
    beliefs = [f for m in minds.values() for f in m.beliefs]
    assert beliefs and all(not set(m.beliefs) & set(m.knowledge) for m in minds.values())
    assert any(f not in case.truth.facts for f in beliefs)


def test_innocents_tell_the_truth_except_about_their_secret(generated):
    case, minds = generated
    for me, mind in minds.items():
        if mind.is_killer:
            continue
        for t in range(1, case.public.times + 1):
            reply = answer(mind, Question(kind="location", time=t), case.public.victim.id)
            if t != mind.secret.time:
                assert reply.assertions == [fact("at", me, mind.route()[t], t)]
            elif mind.secret.strategy == "evade":
                assert reply.assertions == [] and reply.tone == "evasive"
            else:
                assert reply.assertions and mind.secret.fact not in reply.assertions


def test_innocents_lie_about_one_time_point_at_most(generated):
    _, minds = generated
    for mind in minds.values():
        if not mind.is_killer:
            assert mind.hidden_times == [mind.secret.time]


def test_secrets_never_leak_through_any_question(generated):
    case, minds = generated
    world = case.public
    questions = [Question(kind="observation", room_id=r.id) for r in world.rooms]
    questions += [Question(kind="object", weapon_id=w.id) for w in world.weapons]
    questions += [Question(kind="suspect", about_id=s) for s in world.suspect_ids]
    for me, mind in minds.items():
        if mind.is_killer:
            continue
        for q in questions:
            for f in answer(mind, q, world.victim.id).assertions:
                own_cover = f.startswith(f"at({me},")
                assert time_of(f) != mind.secret.time or own_cover
                assert f != mind.secret.fact
                assert own_cover or f in mind.knowledge or f.startswith("unseen(")


def test_killer_never_volunteers_guilt(generated):
    case, minds = generated
    mind, world = minds[case.truth.killer], case.public
    for t in range(1, world.times + 1):
        reply = answer(mind, Question(kind="location", time=t), world.victim.id)
        assert fact("at", mind.suspect_id, world.murder_room, case.truth.murder_time) not in reply.assertions
    assert answer(mind, Question(kind="evidence", evidence_fact=fact("murder_time", case.truth.murder_time)),
                  world.victim.id).assertions == []
