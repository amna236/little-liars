% Little Liars - what it means for a stated fact F to be true: true(F).
% Shared by the consistency check and by the detective's theory.
:- true(at(P,R,T)), not at(P,R,T).
:- true(headcount(R,T,N)), #count { P : at(P,R,T) } != N.

has(P,W,T) :- true(has(P,W,T)).
weapon_at(W,R,T) :- true(weapon_at(W,R,T)).
handled(P,W) :- true(handled(P,W)).
handled(P,W) :- has(P,W,_).
% A weapon has one holder, or lies in one place.
:- has(P,W,T), has(Q,W,T), P < Q.
:- weapon_at(W,R,T), weapon_at(W,S,T), R < S.
:- weapon_at(W,_,T), has(_,W,T).
% "I never saw W" fails if the speaker held it or was in the room with it.
:- true(unseen(P,W)), handled(P,W).
:- true(unseen(P,W)), weapon_at(W,R,T), at(P,R,T).
:- true(unseen(P,W)), has(Q,W,T), at(Q,R,T), at(P,R,T).
:- true(no_motive(P)), true(motive(P,_)).
