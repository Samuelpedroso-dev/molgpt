import { TAU } from '../core/math.ts';
import { simulateOutbox } from '../stream/simulate.ts';
import { groups, handlers, hot } from '../data/commerce.ts';
import type { OutboxPreset } from '../types.ts';

const steady: OutboxPreset = {
  name: 'steady',
  duration: 8,
  title: 'PRETTY EVENTS / STREAM',
  subtitle: 'event stream · steady state',
  focus: 'orders',
  scale: 3,
  counterBase: 482117,
  visuals: { base: 10, extra: 12 },
  phases: [],
  callouts: [
    { t0: 0.6, t1: 3.2, title: 'EVENT STREAM', lines: [`${groups.length} groups · ${handlers.length} consumers`, 'at-least-once · ordered per key'], anchor: { inner: -0.35 }, box: [0.64, 0.12] },
  ],
  timeline: (seed) =>
    simulateOutbox({
      groups,
      handlers,
      hot,
      seed,
      duration: 8,
      rate: (t) => 70 + 40 * Math.sin((t / 8) * TAU) + 15 * Math.sin((t / 2) * TAU),
    }),
};

export default steady;
