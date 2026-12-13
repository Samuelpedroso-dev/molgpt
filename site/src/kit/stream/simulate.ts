import { createRandom, type Random } from '../core/random.ts';
import { clamp } from '../core/math.ts';
import { buildTimeline } from './timeline.ts';
import type { Delivery, Fault, Group, LoadFn, RawEvent, Tick, Timeline } from '../types.ts';

export type Rate = (t: number) => number;

export function rateLoad(rate: Rate, duration: number): { peak: number; load: LoadFn } {
  const samples = Array.from({ length: 200 }, (_, i) => rate((i / 199) * duration));
  const rmin = Math.min(...samples);
  const rmax = Math.max(...samples);
  return { peak: rmax, load: (t) => clamp((rate(t) - rmin) / Math.max(1, rmax - rmin), 0, 1) };
}

export interface GenerateOptions {
  groups: Group[];
  hot?: string[];
  rate: Rate;
  peak: number;
  from: number;
  to: number;
}

export function generate(rnd: Random, { groups, hot = [], rate, peak, from, to }: GenerateOptions): RawEvent[] {
  const byName = new Map(groups.map((g) => [g.name, g]));
  const hotNames = hot.length ? hot : groups.map((g) => g.name);
  const ceiling = peak * 1.2;
  const created: RawEvent[] = [];
  for (let t = from; t < to; ) {
    t += rnd.exp(ceiling);
    if (!rnd.chance(rate(t) / ceiling)) continue;
    const group = rnd.chance(0.78) ? rnd.pick(hotNames) : rnd.pick(groups).name;
    created.push({ t, group, type: rnd.pick(byName.get(group)!.types), id: rnd.int(0, 0xffffff) });
  }
  return created;
}

export interface OutboxOptions {
  rnd: Random;
  handlers: string[];
  from: number;
  to: number;
  tick?: number;
  batch?: number;
  faults?: Fault[];
  retryAfter?: [number, number];
  load?: LoadFn;
}

export function runOutbox(
  created: RawEvent[],
  { rnd, handlers, from, to, tick = 0.25, batch = 100, faults = [], retryAfter = [0.5, 1], load = () => 0 }: OutboxOptions,
): { ticks: Tick[]; deliveries: Delivery[] } {
  created.sort((a, b) => a.t - b.t);
  const ticks: Tick[] = [];
  const deliveries: Delivery[] = [];
  const queue: RawEvent[] = [];
  const retries: { due: number; event: RawEvent }[] = [];
  let next = 0;
  for (let k = Math.ceil(from / tick); k * tick < to; k++) {
    const t = k * tick;
    while (next < created.length && created[next].t <= t) queue.push(created[next++]);
    for (let i = retries.length - 1; i >= 0; i--) {
      if (retries[i].due <= t) queue.unshift(retries.splice(i, 1)[0].event);
    }
    const taken = queue.splice(0, batch);
    ticks.push({ t, batch: taken.length, backlog: queue.length });
    taken.forEach((event, i) => {
      const at = t + (i / Math.max(1, taken.length)) * 0.2 + rnd.range(0, 0.03);
      const fault = faults.find((f) => f.group === event.group && at > f.t0 && at < f.t1);
      const latency = fault ? rnd.range(380, 900) : rnd.range(6, 30) + load(at - 0.4) * rnd.range(10, 90);
      deliveries.push({
        ...event,
        t: at,
        ok: !fault,
        latency,
        handler: fault ? fault.handler : rnd.pick(handlers),
      });
      if (fault) retries.push({ due: t + rnd.range(...retryAfter), event });
    });
  }
  return { ticks, deliveries };
}

export interface SimulateOptions {
  groups: Group[];
  handlers: string[];
  rate: Rate;
  duration: number;
  seed?: number;
  warmup?: number;
  hot?: string[];
  tick?: number;
  batch?: number;
  faults?: Fault[];
  retryAfter?: [number, number];
}

export function simulateOutbox({ groups, handlers, rate, duration, seed = 1, warmup = 10, hot = [], tick = 0.25, batch = 100, faults = [], retryAfter }: SimulateOptions): Timeline {
  const rnd = createRandom(seed);
  const { peak, load } = rateLoad(rate, duration);
  const created = generate(rnd, { groups, hot, rate, peak, from: -warmup, to: duration + 0.5 });
  const { ticks, deliveries } = runOutbox(created, { rnd, handlers, from: -warmup, to: duration + 0.5, tick, batch, faults, retryAfter, load });
  return buildTimeline({ created, deliveries, ticks, groups, handlers, tick, batch, duration, load });
}
