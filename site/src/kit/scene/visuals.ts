import { createRandom } from '../core/random.ts';
import { lowerBound } from '../core/math.ts';
import type { Bundle, Burst, Layout, Timeline } from '../types.ts';

export interface VisualOptions {
  seed?: number;
  base?: number;
  extra?: number;
  rim?: boolean;
}

export function deriveVisuals(timeline: Timeline, layout: Layout, { seed = 1, base = 8, extra = 22, rim = false }: VisualOptions = {}): { bundles: Bundle[]; bursts: Burst[] } {
  const rnd = createRandom(seed + 101);
  const bundles: Bundle[] = [];
  const bursts: Burst[] = [];
  const { deliveries, tick } = timeline;
  if (!deliveries.length) return { bundles, bursts };

  const handlers = [...layout.consumers.values()];
  const first = Math.floor(deliveries[0].t / tick) * tick;
  const last = deliveries[deliveries.length - 1].t;
  for (let t = first; t <= last; t += tick) {
    const from = lowerBound(deliveries, 't', t);
    const to = lowerBound(deliveries, 't', t + tick);
    const load = timeline.load(t - 0.3);
    const cap = Math.round(base + extra * load);
    for (let i = from; i < to; i++) {
      const d = deliveries[i];
      if (i - from >= cap && d.ok) continue;
      const source = layout.producers.get(d.group) ?? layout.sectors[0];
      const a0 = rnd.range(source.a0, source.a1);
      const fan = d.ok && rnd.chance(0.35) ? rnd.int(2, 3) : 1;
      for (let f = 0; f < fan; f++) {
        const intra = rim || !d.ok || rnd.chance(0.42);
        let a1: number;
        let k: number;
        if (intra) {
          a1 = a0 + (rnd.chance(0.5) ? -1 : 1) * (rim ? rnd.range(0.04, 0.16) : rnd.range(0.07, 0.32));
          k = rim ? rnd.range(0.9, 0.97) : rnd.range(0.72, 0.9);
        } else {
          const target = (f === 0 && layout.consumers.get(d.handler)) || rnd.pick(handlers) || source;
          a1 = rnd.range(target.a0, target.a1);
          k = rnd.range(0.04, 0.62);
        }
        const dur = intra ? rnd.range(0.6, 1.0) : rnd.range(0.85, 1.45);
        const start = d.t + f * 0.03;
        bundles.push({
          t0: start,
          dur,
          a0,
          a1,
          k,
          n: Math.round((intra ? rnd.range(7, 15) : rnd.range(5, 11)) * (1 - 0.45 * load)),
          spacing: intra ? rnd.range(1.6, 3.2) : rnd.range(2.6, 5.5),
          cross: rnd.chance(0.3),
          alpha: rnd.range(0.3, 0.8),
          trail: intra ? rnd.range(0.45, 0.7) : rnd.range(0.35, 0.6),
          failed: !d.ok,
        });
        bursts.push(
          d.ok
            ? { t: start + dur, a: a1, n: rnd.int(10, 26) + Math.round(load * 14), len: rnd.range(110, 360) * (1 + 0.7 * load), seed: rnd.next() * 1000 }
            : { t: start + dur, a: a1, n: rnd.int(6, 10), len: rnd.range(40, 110), seed: rnd.next() * 1000, failed: true },
        );
      }
    }
  }
  bundles.sort((a, b) => a.t0 - b.t0);
  bursts.sort((a, b) => a.t - b.t);
  return { bundles, bursts };
}
