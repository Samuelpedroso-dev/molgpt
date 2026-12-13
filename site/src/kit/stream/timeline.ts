import { clamp, lowerBound, quantile } from '../core/math.ts';
import type { Bin, CreatedEvent, Delivery, Group, LoadFn, RawEvent, Tick, Timeline } from '../types.ts';

const BIN = 0.1;

function groupsFrom(created: readonly RawEvent[], groups?: Group[]): Group[] {
  if (groups?.length) return groups;
  const map = new Map<string, Set<string>>();
  for (const e of created) {
    if (!map.has(e.group)) map.set(e.group, new Set());
    map.get(e.group)!.add(e.type);
  }
  return [...map].map(([name, types]) => ({ name, types: [...types] }));
}

function binTicks(created: readonly RawEvent[], deliveries: readonly Delivery[], tick: number, start: number, end: number): Tick[] {
  const ticks: Tick[] = [];
  for (let t = Math.floor(start / tick) * tick; t <= end; t += tick) {
    const batch = lowerBound(deliveries, 't', t + tick) - lowerBound(deliveries, 't', t);
    const backlog = Math.max(0, lowerBound(created, 't', t + tick) - lowerBound(deliveries, 't', t + tick));
    ticks.push({ t, batch, backlog });
  }
  return ticks;
}

export interface TimelineInput {
  created: RawEvent[];
  deliveries: Delivery[];
  ticks?: Tick[];
  groups?: Group[];
  handlers?: string[];
  tick?: number;
  batch?: number;
  duration?: number;
  load?: LoadFn;
}

export function buildTimeline({ created, deliveries, ticks, groups, handlers, tick = 0.25, batch, duration, load }: TimelineInput): Timeline {
  created.sort((a, b) => a.t - b.t);
  deliveries.sort((a, b) => a.t - b.t);
  const settled = new Map<number, number>();
  const failedAt = new Map<number, number>();
  for (const d of deliveries) {
    if (d.ok && !settled.has(d.id)) settled.set(d.id, d.t);
    if (!d.ok && !failedAt.has(d.id)) failedAt.set(d.id, d.t);
  }
  const events: CreatedEvent[] = created.map((e) => Object.assign(e, { okAt: settled.get(e.id) ?? Infinity, failAt: failedAt.get(e.id) ?? Infinity }));
  const start = Math.min(events[0]?.t ?? 0, deliveries[0]?.t ?? 0);
  const end = duration ?? Math.ceil(deliveries.at(-1)?.t ?? 1);
  const allTicks = ticks ?? binTicks(events, deliveries, tick, start, end + 1);
  const batchCap = batch ?? Math.max(1, ...allTicks.map((k) => k.batch));

  const bins: Bin[] = [];
  for (let t = Math.floor(start / BIN) * BIN; t <= end + 1; t += BIN) {
    const from = lowerBound(deliveries, 't', t - 0.5);
    const to = lowerBound(deliveries, 't', t);
    const lat: number[] = [];
    let failed = 0;
    for (let i = from; i < to; i++) {
      lat.push(deliveries[i].latency);
      if (!deliveries[i].ok) failed++;
    }
    lat.sort((a, b) => a - b);
    const perSecond = lowerBound(deliveries, 't', t) - lowerBound(deliveries, 't', t - 1);
    bins.push({ t, p50: quantile(lat, 0.5), p95: quantile(lat, 0.95), p99: quantile(lat, 0.99), failed, perSecond });
  }
  const peak = Math.max(1, ...bins.map((b) => b.perSecond));
  const binAt = (t: number): Bin => bins[clamp(Math.floor((t - bins[0].t) / BIN), 0, bins.length - 1)];
  const loadFn: LoadFn = load ?? ((t) => binAt(t).perSecond / peak);

  return {
    created: events,
    deliveries,
    ticks: allTicks,
    groups: groupsFrom(events, groups),
    handlers: handlers ?? [...new Set(deliveries.map((d) => d.handler))],
    tick,
    batch: batchCap,
    duration: end,
    load: loadFn,
    binAt,
    tickAt: (t) => allTicks[clamp(lowerBound(allTicks, 't', t + 1e-9) - 1, 0, allTicks.length - 1)],
  };
}
