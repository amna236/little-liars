% Little Liars - physics of the house. Shared by EVERY other program.
person(P) :- suspect(P).
person(V) :- victim(V).
adjacent(R,R) :- room(R).
adjacent(A,B) :- door(A,B).
adjacent(B,A) :- door(A,B).

% Everybody is in exactly one room at every time point.
1 { at(P,R,T) : room(R) } 1 :- person(P), time(T).
% Between consecutive time points a person can only use a door or stay put.
:- at(P,A,T), at(P,B,T+1), not adjacent(A,B).
