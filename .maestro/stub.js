// For the flows of slice 1: one GET on the stub of her door on the runner (src/talk/door-stub.ts, the flows' script of
// FLOWS-SLICE-1 section 5). ROUTE: the route with its query, e.g. "/hear?answer=slow". output.status: the HTTP status (200; 409
// when the thing asked cannot happen now; 408 when a /wait ran out); output.j: its JSON answer. Each call is one line in the log:
// the route, the status and the whole answer, so every counts line can be read there.
var r = http.get(STUB + ROUTE);
output.status = r.status;
output.j = json(r.body);
console.log('stub ' + ROUTE + ': ' + r.status + ' ' + r.body);
