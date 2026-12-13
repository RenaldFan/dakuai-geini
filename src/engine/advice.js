import { search } from './solver.js';

// Both the inline worker and the cooperative fallback run the same job.
// To prove the closest safe rewind, visit previous positions in reverse,
// never skipping one whose search is still inconclusive.
export function think({ states, token, par = Infinity }, reply, current) {
  let index = states.length - 1,
    advance,
    strict = true;
  function step() {
    if (!current(token)) return;
    // First try to preserve three stars. Failing a par bound is not a
    // deadlock. Restart without the depth bound for a verified rescue.
    const deadline = performance.now() + (typeof document === 'undefined' ? 16 : 4);
    if (!advance) advance = search(states[index], strict ? { maxDepth: par - index } : { weight: 1.6 });
    const result = advance(strict ? 600 : 3000, Math.max(0, deadline - performance.now()));
    if (
      strict &&
      (result.status === 'overBudget' || (result.status === 'unknown' && result.nodes >= 600))
    ) {
      strict = false;
      advance = null;
      setTimeout(step, 0);
      return;
    }
    if (result.status === 'unknown' && result.nodes < 40000) {
      setTimeout(step, 0);
      return;
    }
    reply({ ...result, index, token });
    if (result.status === 'dead' && index > 0) {
      index--;
      strict = true;
      advance = null;
      setTimeout(step, 0);
    }
  }
  setTimeout(step, 0);
}

export function adviser(onResult) {
  let worker,
    token = 0,
    latest;
  function receive(data) {
    if (data.token === token) onResult(data);
  }
  function local() {
    if (latest) think(latest, receive, (id) => token === id);
  }
  const source = document.querySelector('#solver-code')?.textContent;
  if (source && window.Worker) {
    try {
      const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
      worker = new Worker(url);
      URL.revokeObjectURL(url);
      worker.onmessage = (e) => receive(e.data);
      worker.onerror = (e) => {
        e.preventDefault();
        worker.terminate();
        worker = null;
        local();
      };
    } catch {}
  }
  return (states, par) => {
    token++;
    latest = states ? { states, par, token } : null;
    if (worker) worker.postMessage(latest || { token });
    else local();
  };
}
