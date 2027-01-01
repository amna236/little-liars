% Little Liars - what "being the killer" means. Shared by the generator and
% by the detective's theory, so both sides play by the same laws.
1 { killer(P) : suspect(P) } 1.
:- killer(K), murder_time(T), murder_room(R), not at(K,R,T).
% The killer was alone with the victim.
:- suspect(P), not killer(P), murder_time(T), murder_room(R), at(P,R,T).
% The victim stays where they fell, and nobody disturbs the body.
:- victim(V), murder_time(M), murder_room(R), time(T), T >= M, not at(V,R,T).
:- suspect(P), murder_time(M), murder_room(R), at(P,R,T), T > M.
