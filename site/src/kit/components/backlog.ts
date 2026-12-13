import { TAU, lowerBound } from '../core/math.ts';
import { hash } from '../core/random.ts';
import type { Layout, RingGeo, Theme, Timeline } from '../types.ts';
import { rgba, type Ctx } from './canvas.ts';
import { eventAngle } from './exhaust.ts';

export interface BacklogOptions {
  maxAge?: number;
  depth?: number;
}

export function drawBacklog(ctx: Ctx, timeline: Timeline, t: number, rotation: number, geo: RingGeo, layout: Layout, theme: Theme, { maxAge = 8, depth = geo.ri * 0.62 }: BacklogOptions = {}): void {
  const { created } = timeline;
  ctx.lineWidth = 0.8;
  for (let i = lowerBound(created, 't', t - maxAge); i < lowerBound(created, 't', t); i++) {
    const e = created[i];
    if (e.okAt <= t) continue;
    const a = eventAngle(layout, e.group, e.id) + rotation;
    if (geo.facing != null && Math.cos(a - geo.facing) < -0.35) continue;
    const age = t - e.t;
    const sink = 1 - Math.exp(-age / 1.6);
    const r = geo.ri - 12 - sink * depth - hash(e.id * 1.3) * 10;
    const retrying = e.failAt <= t;
    const size = 1.6 + 1.6 * hash(e.id * 2.9);
    ctx.strokeStyle = retrying ? rgba(theme.accent, 0.85) : rgba(theme.ink, 0.22 + 0.4 * (1 - sink));
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, size, 0, TAU);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}
