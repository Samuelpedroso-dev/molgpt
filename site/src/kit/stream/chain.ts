import { createRandom } from '../core/random.ts';
import { buildTimeline } from './timeline.ts';
import { generate, rateLoad, runOutbox, type Rate } from './simulate.ts';
import type { ChainSim, Edge, Fault, Link, RawEvent, Service } from '../types.ts';

export interface ChainOptions {
  services: Service[];
  links: Link[];
  rate: Rate;
  duration: number;
  seed?: number;
  warmup?: number;
  tick?: number;
  batch?: number;
  faults?: Fault[];
  hop?: [number, number];
}

export function simulateChain({ services, links, rate, duration, seed = 1, warmup = 10, tick = 0.25, batch = 100, faults = [], hop = [0.45, 0.85] }: ChainOptions): ChainSim {
  const rnd = createRandom(seed);
  const { peak, load } = rateLoad(rate, duration);
  const from = -warmup;
  const to = duration + 0.5;
  const created: RawEvent[][] = services.map(() => []);
  created[0] = generate(rnd, { groups: services[0].groups, hot: services[0].hot, rate, peak, from, to });

  const edges: Edge[] = [];
  const timelines = services.map((svc, i) => {
    const { ticks, deliveries } = runOutbox(created[i], {
      rnd,
      handlers: svc.handlers,
      from,
      to,
      tick,
      batch,
      faults: faults.filter((f) => f.service === svc.name),
      load: i === 0 ? load : undefined,
    });
    for (const d of deliveries) {
      if (!d.ok) continue;
      for (const link of links) {
        if (link.from !== i || !rnd.chance(link.p)) continue;
        const target = services[link.to];
        const group = rnd.pick(target.groups);
        const child: RawEvent = { t: d.t + rnd.range(...hop), group: group.name, type: rnd.pick(group.types), id: rnd.int(0, 0xffffff) };
        created[link.to].push(child);
        edges.push({ t0: d.t, t1: child.t, from: i, to: link.to, fromGroup: d.group, fromId: d.id, toGroup: child.group, toId: child.id });
      }
    }
    return buildTimeline({ created: created[i], deliveries, ticks, groups: svc.groups, handlers: svc.handlers, tick, batch, duration, load: i === 0 ? load : undefined });
  });

  const ticks = timelines[0].ticks.map((k, i) => ({
    t: k.t,
    batch: timelines.reduce((s, tl) => s + (tl.ticks[i]?.batch ?? 0), 0),
    backlog: timelines.reduce((s, tl) => s + (tl.ticks[i]?.backlog ?? 0), 0),
  }));
  const combined = buildTimeline({
    created: timelines.flatMap((tl) => tl.created),
    deliveries: timelines.flatMap((tl) => tl.deliveries),
    ticks,
    groups: services.flatMap((s) => s.groups),
    handlers: services.flatMap((s) => s.handlers),
    tick,
    batch: batch * services.length,
    duration,
    load,
  });
  edges.sort((a, b) => a.t0 - b.t0);
  return { services: services.map((s, i) => ({ ...s, timeline: timelines[i] })), edges, combined, duration };
}
