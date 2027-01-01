% Little Liars - epistemic layer. Input: ground truth facts.
% Knowledge is ONLY what an agent could observe; everything else is belief.
person(P) :- suspect(P).
person(V) :- victim(V).
sees(A,B,R,T) :- suspect(A), at(A,R,T), at(B,R,T), A != B.

knows(A,at(A,R,T)) :- suspect(A), at(A,R,T).
knows(A,at(B,R,T)) :- sees(A,B,R,T).
knows(A,headcount(R,T,N)) :- suspect(A), at(A,R,T), N = #count { P : at(P,R,T) }.
knows(A,has(A,W,T)) :- suspect(A), has(A,W,T).
knows(A,has(B,W,T)) :- sees(A,B,_,T), has(B,W,T).
knows(A,weapon_at(W,R,T)) :- suspect(A), at(A,R,T), weapon_at(W,R,T).
knows(A,handled(B,W)) :- knows(A,has(B,W,_)).
knows(A,motive(A,M)) :- suspect(A), motive(A,M).
knows(A,no_motive(A)) :- suspect(A), not motive(A,_).
knows(K,killer(K)) :- killer(K).
knows(K,murder_time(T)) :- killer(K), murder_time(T).
knows(K,murder_weapon(W)) :- killer(K), murder_weapon(W).

% Default (inertia): people are assumed to stay where they were last seen,
% unless the agent has seen otherwise. These beliefs can be wrong.
seen_at(A,B,T) :- sees(A,B,_,T).
believes(A,at(B,R,T+1)) :- sees(A,B,R,T), suspect(B), time(T+1),
                           not seen_at(A,B,T+1), not at(A,R,T+1).
believes(A,at(B,R,T+2)) :- believes(A,at(B,R,T+1)), sees(A,B,R,T), time(T+2),
                           not seen_at(A,B,T+2), not at(A,R,T+2).
believes(A,motive(B,M)) :- gossip(A,B,M).
#show sees/4. #show knows/2. #show believes/2.
