// Shared polling loop — replaces `setInterval(() => !document.hidden && fn(), ms)`.
// Hidden tab → no timer at all. No input for IDLE_AFTER_MS → at most one call per IDLE_POLL_MS.
// Coming back (tab visible again / first input after idling) → fetch immediately.
// Next call is scheduled only after the previous one settles, so slow responses never stack.
// Sparse background calls are all cold starts on Vercel Fluid — see memory "Polling CPU spike".

const IDLE_AFTER_MS = 3 * 60 * 1000;
const IDLE_POLL_MS = 60 * 1000;

let lastActive = Date.now();
const wakers = new Set<() => void>();
let listening = false;

const isIdle = () => Date.now() - lastActive > IDLE_AFTER_MS;

function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  const onInput = () => {
    const wasIdle = isIdle();
    lastActive = Date.now();
    if (wasIdle) wakers.forEach((w) => w());
  };
  for (const ev of ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"]) {
    window.addEventListener(ev, onInput, { passive: true, capture: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    lastActive = Date.now();
    wakers.forEach((w) => w());
  });
}

/** Calls fn every `every` ms (number, or a function for adaptive intervals). The first call is the
 *  caller's job, as before. Returns a stop function for the useEffect cleanup. */
export function poll(fn: () => unknown, every: number | (() => number)): () => void {
  listen();
  const interval = () => (typeof every === "function" ? every() : every);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let stopped = false;

  const schedule = () => {
    clearTimeout(timer);
    if (stopped || document.hidden) return; // hidden: stay silent until visibilitychange wakes us
    const ms = interval();
    timer = setTimeout(tick, isIdle() ? Math.max(ms, IDLE_POLL_MS) : ms);
  };

  const tick = async () => {
    clearTimeout(timer);
    if (stopped || running) return; // an in-flight call reschedules itself when it settles
    if (!document.hidden) {
      running = true;
      try { await fn(); } catch {}
      running = false;
    }
    schedule();
  };

  wakers.add(tick);
  schedule();
  return () => {
    stopped = true;
    clearTimeout(timer);
    wakers.delete(tick);
  };
}
