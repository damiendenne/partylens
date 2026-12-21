// Estimate the server time at the midpoint of the shortest round trip.
// Keep the clock monotonic between calibrations, even if the device time changes.
export function playbackClock() {
  let offset;
  let controller;
  async function calibrate() {
    controller?.abort();
    const request = new AbortController();
    controller = request;
    const timeout = setTimeout(() => request.abort(), 5000);
    let best = Infinity;
    try {
      for (let i = 0; i < 3; i++) {
        const start = performance.now();
        const response = await fetch('/api/blind-test/clock', { cache: 'no-store', signal: request.signal });
        if (!response.ok) break;
        const { now } = await response.json();
        const end = performance.now();
        if (!request.signal.aborted && Number.isFinite(now) && end - start < best) {
          best = end - start;
          offset = now - (start + end) / 2;
        }
      }
    } catch {
      // Offline or suspended tab. Retain the previous estimate until reconnect.
    } finally {
      clearTimeout(timeout);
    }
  }
  return {
    now: () => offset === undefined ? Date.now() : performance.now() + offset,
    calibrated: () => offset !== undefined,
    calibrate,
    stop: () => controller?.abort(),
  };
}
