% Little Liars - abduction: which guilt hypothesis explains most, assuming least?
% Add to uniqueness_check.lp; the hypothesis killer(S) is passed as an assumption.
:- evidence(I,_), not active(I).
:- claim(I,_,_), not active(I).
explained(I) :- claim(I,A,F), true(F).
explained(I) :- claim(I,A,_), killer(A).            % the guilty say anything
explained(I) :- evidence(I,handled(K,W)), killer(K), murder_weapon(W).
explained(I) :- evidence(I,motive(K,_)), killer(K).
explained(I) :- evidence(I,murder_time(_)).
explained(I) :- evidence(I,murder_weapon(_)).

known_motive(K) :- evidence(_,motive(K,_)).
known_motive(K) :- claim(_,_,motive(K,_)).
known_handling(K,W) :- evidence(_,handled(K,W)).
known_handling(K,W) :- claim(_,A,handled(K,W)).
known_handling(K,W) :- claim(_,A,has(K,W,_)).
assumed(motive(K)) :- killer(K), not known_motive(K).
assumed(handling(K,W)) :- killer(K), murder_weapon(W), not known_handling(K,W).
assumed(lying(A,T)) :- lying(A,T).
assumed(guilty_lie(I)) :- claim(I,K,at(K,R,T)), killer(K), not at(K,R,T).

#maximize { 1@2,I : explained(I) }.
#minimize { 1@1,X : assumed(X) }.
#show explained/1. #show assumed/1.
