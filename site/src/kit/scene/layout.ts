import { TAU } from '../core/math.ts';
import type { Group, Layout, Sector } from '../types.ts';

type Item = Omit<Sector, 'a0' | 'a1' | 'mid'>;

export function layoutSectors(groups: Group[], handlers: string[], gap = 0.012): Layout {
  const producers: Item[] = groups.map((g) => ({ name: g.name, types: g.types, kind: 'producer', weight: g.types.length + 4 }));
  const consumers: Item[] = handlers.map((h) => ({ name: h, types: [h], kind: 'consumer', weight: 4 }));
  const every = Math.max(1, Math.round(producers.length / Math.max(1, consumers.length)));
  const items: Item[] = [];
  producers.forEach((p, i) => {
    items.push(p);
    const next = (i + 1) % every === 0 ? consumers.shift() : undefined;
    if (next) items.push(next);
  });
  items.push(...consumers);
  const total = items.reduce((sum, s) => sum + s.weight, 0);
  let a = 0;
  const sectors = items.map((s): Sector => {
    const span = (s.weight / total) * TAU;
    const sector = { ...s, a0: a + gap, a1: a + span - gap, mid: a + span / 2 };
    a += span;
    return sector;
  });
  return {
    sectors,
    producers: new Map(sectors.filter((s) => s.kind === 'producer').map((s) => [s.name, s])),
    consumers: new Map(sectors.filter((s) => s.kind === 'consumer').map((s) => [s.name, s])),
  };
}

export function ringRotation(layout: Layout, focus: string | undefined, duration: number, { omega = -0.055, facing = 0 } = {}): (t: number) => number {
  const sector = (focus ? layout.producers.get(focus) : undefined) ?? layout.sectors[0];
  return (t) => facing - sector.mid - omega * (duration / 2) + omega * t + 0.08;
}
