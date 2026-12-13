import { smoothstep } from '../core/math.ts';
import { simulateOutbox } from '../stream/simulate.ts';
import { groups, handlers, hot } from '../data/commerce.ts';
import type { Fault, OutboxPreset } from '../types.ts';

const FAULT: Fault = { group: 'payments', handler: 'LedgerProjector', t0: 5.3, t1: 6.8 };

const storm: OutboxPreset = {
  name: 'storm',
  duration: 10,
  title: 'PRETTY EVENTS / OUTBOX',
  subtitle: 'event stream · outbox · load test',
  focus: 'orders',
  scale: 5,
  counterBase: 1284330,
  visuals: { base: 8, extra: 22 },
  phases: [
    { name: 'CALM', at: 0 },
    { name: 'RAMP', at: 1.3 },
    { name: 'STORM', at: 3.0 },
    { name: 'FAULT', at: FAULT.t0, alert: true },
    { name: 'DRAIN', at: FAULT.t1 },
  ],
  callouts: [
    { t0: 0.6, t1: 2.6, title: 'OUTBOX / POLL', lines: ['claim ≤ 100 rows / 250ms', 'FOR UPDATE SKIP LOCKED'], anchor: { inner: -0.42 }, box: [0.65, 0.1] },
    { t0: 3.4, t1: 5.6, title: 'FAN-OUT', lines: ['orders.order.paid', '→ email · search · ledger · webhooks'], anchor: { inner: -0.08 }, box: [0.6, 0.26] },
    { t0: 5.4, t1: 6.9, title: 'HANDLER FAULT', lines: [FAULT.handler, 'retry 2/5 · backoff 400ms'], anchor: { group: FAULT.group }, box: [0.67, 0.62], alert: true },
    { t0: 8.1, t1: 9.7, title: 'DRAINED', lines: ['backlog 0 · 0 dead letters', 'p99 back under 40ms'], anchor: { inner: -0.2 }, box: [0.65, 0.2] },
  ],
  timeline: (seed) =>
    simulateOutbox({
      groups,
      handlers,
      hot,
      seed,
      duration: 10,
      faults: [FAULT],
      rate: (t) => 34 + 500 * smoothstep(1.3, 3.0, t) * (1 - smoothstep(6.4, 7.5, t)),
    }),
};

export default storm;
