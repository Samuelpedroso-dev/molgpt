import { smoothstep } from '../core/math.ts';
import { simulateChain } from '../stream/chain.ts';
import { services, links } from '../data/chain.ts';
import type { ChainPreset, Fault } from '../types.ts';

const FAULT: Fault = { service: 'payments', group: 'payments', handler: 'LedgerProjector', t0: 5.5, t1: 6.8 };

const chain: ChainPreset = {
  name: 'chain',
  kind: 'chain',
  duration: 10,
  title: 'PRETTY EVENTS / CHAIN',
  subtitle: `${services.length} services · outbox per ring`,
  scale: 5,
  counterBase: 2140551,
  phases: [
    { name: 'CALM', at: 0 },
    { name: 'RAMP', at: 1.2 },
    { name: 'CASCADE', at: 2.8 },
    { name: 'FAULT', at: FAULT.t0, alert: true },
    { name: 'DRAIN', at: FAULT.t1 },
  ],
  callouts: [
    { t0: 0.6, t1: 2.6, title: 'CHAIN', lines: ['checkout → payments → fulfilment', 'one outbox per ring'], anchor: { wheel: 0, angle: Math.PI - 0.3 }, box: [0.04, 0.06] },
    { t0: 3.2, t1: 5.3, title: 'FAN-OUT', lines: ['payments.payment.captured', '→ pick list · carrier · email'], anchor: { wheel: 1, angle: Math.PI + 0.25 }, box: [0.04, 0.2] },
    { t0: 5.6, t1: 6.9, title: 'HANDLER FAULT', lines: ['payments · LedgerProjector', 'outer rings stall · retrying'], anchor: { wheel: 1, group: 'payments' }, box: [0.04, 0.62], alert: true },
    { t0: 8.0, t1: 9.7, title: 'CAUGHT UP', lines: ['every ring drained', 'end-to-end p99 1.9s'], anchor: { wheel: 2, angle: Math.PI - 0.2 }, box: [0.04, 0.78] },
  ],
  chain: (seed) =>
    simulateChain({
      services,
      links,
      seed,
      duration: 10,
      batch: 60,
      faults: [FAULT],
      rate: (t) => 30 + 260 * smoothstep(1.2, 2.8, t) * (1 - smoothstep(5.9, 7.1, t)),
    }),
};

export default chain;
