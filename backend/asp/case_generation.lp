% Little Liars - ground truth generator (use with world_rules, murder_rules).
% Input constants: n_liars.
1 { murder_time(T) : time(T), T > 2, time(T+2) } 1.
1 { murder_room(R) : room(R) } 1.
1 { murder_weapon(W) : weapon(W) } 1.

% --- weapons: a home room, picked up by the killer, handled by innocents ---
1 { home(W,R) : room(R) } 1 :- weapon(W).
:- murder_weapon(W), home(W,R), murder_room(R).
1 { pickup(T) : time(T) } 1.
:- pickup(P), murder_time(M), P >= M.
:- pickup(T), killer(K), murder_weapon(W), home(W,R), not at(K,R,T).
has(K,W,T) :- killer(K), murder_weapon(W), pickup(P), murder_time(M), time(T), P <= T, T <= M.

1 { handles(P,W,T) : suspect(P), weapon(W), time(T) } 3.
:- handles(P,_,_), killer(P).
:- handles(P,W,T), home(W,R), not at(P,R,T).
:- handles(_,W,T), murder_weapon(W), pickup(P), T >= P.
:- handles(P,W,T), handles(Q,W,T), P < Q.
:- handles(P,W,T), handles(P,V,T), W < V.
has(P,W,T) :- handles(P,W,T).
% Red herring: some innocent touched the real murder weapon earlier on.
:- murder_weapon(W), not handles(_,W,_).

held(W,T) :- has(_,W,T).
moved(W,T) :- murder_weapon(W), pickup(P), time(T), T >= P.
weapon_at(W,R,T) :- home(W,R), time(T), not held(W,T), not moved(W,T).
weapon_at(W,R,T) :- murder_weapon(W), murder_room(R), murder_time(M), time(T), T > M.

% --- motives: the killer has one, so do one or two innocents ---
{ motive(P,M) : motive_kind(M) } 1 :- suspect(P).
:- killer(K), not motive(K,_).
:- motive(P,M), motive(Q,M), P < Q.
:- not 2 { motive(P,M) } 3.
% Gossip may be wrong; it only ever becomes a belief.
2 { gossip(A,B,M) : suspect(A), suspect(B), A != B, motive_kind(M) } 4.
:- gossip(A,B,M), gossip(A,B,N), M < N.

% --- private secrets: one awkward moment per innocent ---
1 { secret(P,K,T) : secret_kind(K), time(T), T > 1 } 1 :- suspect(P), not killer(P).
:- secret(P,K,_), secret(Q,K,_), P < Q.
:- secret(P,_,T), murder_room(R), at(P,R,T).
n_liars { liar(P) : suspect(P), not killer(P) } n_liars.
% A rational liar only lies when no other suspect saw them. (Witnessed liars are
% rejected by the planner anyway: the lie would clash with expected testimony.)
:- liar(P), secret(P,_,T), at(P,R,T), at(Q,R,T), suspect(Q), P != Q.

% ... and only when another room fits between where they were before and after.
cover(P,X) :- liar(P), secret(P,_,T), at(P,A,T-1), at(P,B,T+1), adjacent(A,X), adjacent(X,B),
              not at(P,X,T), not murder_room(X).
:- liar(P), not cover(P,_).

% --- pacing: people move about, and most innocents have company at the murder ---
visited(P,R) :- at(P,R,_).
:- suspect(P), #count { R : visited(P,R) } < 3.
company(P) :- murder_time(T), at(P,R,T), at(Q,R,T), P != Q, suspect(P), suspect(Q).
:- #count { P : suspect(P), not killer(P), not company(P) } > 1.

#show at/3. #show killer/1. #show murder_time/1. #show murder_room/1.
#show murder_weapon/1. #show has/3. #show weapon_at/3. #show motive/2.
#show gossip/3. #show secret/3. #show liar/1.
