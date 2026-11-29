// For spike.yml: one turn of the stub's counts (GET /counts on the runner), TURN "1" or "2", by her meaning of played (the
// sentences reported played). output.played (turn 1): the stub made 3 sentences, sent more pieces of sound than sentences, and
// counted each sentence as played. output.stopped (turn 2): his stop ended the turn, the stub sent the 20 pieces of her first
// sentence, and fewer sentences were played than made.
var turn = json(http.get(STUB + '/counts').body).turns[TURN - 1];
output.played = turn.made === 3 && turn.pieces > turn.made && turn.played === turn.made;
output.stopped = turn.stopped === true && turn.pieces === 20 && turn.played < turn.made;
