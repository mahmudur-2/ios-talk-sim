// For spike.yml: GET /go on the runner, the next step of the turn that waits in the stub (its step mode, door-stub.ts); when it
// has answered, all of that step is sent. output.step: the name of the step it ran (200), else its status (409: no turn waits).
// The assertTrue after each run names the step it must be, so any other answer makes the flow red.
var r = http.get(STUB + '/go');
output.step = r.status === 200 ? json(r.body).step : r.status;
