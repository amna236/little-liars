% Little Liars - can these statements all be true together?
% Each statement I is switched on by the assumption active(I), so an
% unsatisfiable core names the statements that clash.
{ active(I) } :- statement(I,_).
true(F) :- statement(I,F), active(I).
#show at/3.
