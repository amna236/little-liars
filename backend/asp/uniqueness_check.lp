% Little Liars - the detective's theory (use with world, murder, semantics).
% Input is ONLY public information and clues: evidence(I,F), claim(I,A,F).
1 { murder_time(T) : window(T) } 1.
1 { murder_weapon(W) : weapon(W) } 1.
has(K,W,T) :- killer(K), murder_weapon(W), murder_time(T).

{ active(I) } :- evidence(I,_).
{ active(I) } :- claim(I,_,_).
% Physical evidence never lies.
true(F) :- evidence(I,F), active(I).
% Default trust in testimony, retracted (non-monotonically) when the speaker is
% the killer, or an innocent hiding where they were at ONE time point.
true(F) :- claim(I,A,F), active(I), not killer(A), not excused(I).
{ lying(A,T) : time(T) } 1 :- suspect(A), not killer(A).
excused(I) :- claim(I,A,at(A,_,T)), lying(A,T).

:- true(killer(P)), not killer(P).
:- true(murder_time(T)), not murder_time(T).
:- true(murder_weapon(W)), not murder_weapon(W).
#show killer/1. #show at/3. #show murder_time/1. #show murder_weapon/1.
#show handled/2.
