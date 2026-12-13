import { TAU, clamp, easeOut, lowerBound, wrap } from '../core/math.ts';
import { hash } from '../core/random.ts';
import type { Burst, Layout, RingGeo, Rgb, Theme, Timeline } from '../types.ts';
import { rgba, type Ctx } from './canvas.ts';

const BINS = 720;
const RECENT = { tau: 0.9, window: 3.5 };
const HISTORY = { tau: 5, window: 12 };

export interface Exhaust {
  draw: (ctx: Ctx, t: number, rotation: number) => void;
  bursts: (ctx: Ctx, bursts: Burst[], t: number, rotation: number) => void;
}

export interface ExhaustOptions {
  reach?: number;
  limit?: number;
}

export function eventAngle(layout: Layout, group: string, id: number): number {
  const s = layout.producers.get(group) ?? layout.sectors[0];
  return s.a0 + hash(id * 0.618) * (s.a1 - s.a0);
}

export function createExhaust(geo: RingGeo, theme: Theme, layout: Layout, timeline: Timeline, { reach = 1, limit = Infinity }: ExhaustOptions = {}): Exhaust {
  const { deliveries } = timeline;
  const angles = Float32Array.from(deliveries, (d) => eventAngle(layout, d.group, d.id));
  const scale = clamp(geo.ri / 540, 0.3, 1) * reach;
  const fine = clamp(geo.ri / 540, 0.25, 1);
  const maxRays = fine < 0.5 ? 2 : 4;
  const ro = geo.ro;
  const hidden = (th: number) => geo.facing != null && Math.cos(th - geo.facing) < -0.1;
  const tint = (b: number): Rgb => {
    const x = hash(b * 1.7);
    return x < 0.72 ? theme.tints[0] : x < 0.86 ? theme.tints[1] : theme.tints[2];
  };
  const binOf = (a: number) => Math.floor((wrap(a) / TAU) * BINS) % BINS;

  function accumulate(t: number, { tau, window }: { tau: number; window: number }) {
    const dens = new Float32Array(BINS);
    const fresh = new Float32Array(BINS).fill(Infinity);
    const slow = new Float32Array(BINS);
    const failed = new Uint8Array(BINS);
    for (let i = lowerBound(deliveries, 't', t - window); i < lowerBound(deliveries, 't', t); i++) {
      const d = deliveries[i];
      const age = t - d.t;
      const b = binOf(angles[i]);
      dens[b] += Math.exp(-age / tau);
      fresh[b] = Math.min(fresh[b], age);
      slow[b] = Math.max(slow[b], d.latency);
      if (!d.ok && age < 0.8) failed[b] = 1;
    }
    return { dens, fresh, slow, failed };
  }

  function ray(ctx: Ctx, th: number, r0: number, L: number, body: number, color: Rgb): [number, number] {
    const c = Math.cos(th);
    const s = Math.sin(th);
    ctx.strokeStyle = rgba(color, body);
    ctx.beginPath();
    ctx.moveTo(c * r0, s * r0);
    ctx.lineTo(c * (r0 + L), s * (r0 + L));
    ctx.stroke();
    return [c, s];
  }

  return {
    draw(ctx, t, rotation) {
      const r0 = ro + 16;
      const history = accumulate(t, HISTORY);
      const recent = accumulate(t, RECENT);
      ctx.lineCap = 'butt';
      ctx.lineWidth = 1;

      for (let g = 0; g < BINS; g += 12) {
        let sum = 0;
        for (let b = g; b < g + 12; b++) sum += recent.dens[b];
        if (sum < 0.6) continue;
        const th = ((g + 6) / BINS) * TAU + rotation + (hash(g) - 0.5) * 0.05;
        if (hidden(th)) continue;
        const w = 0.004 + 0.014 * Math.min(1, sum / 8);
        const L = Math.min(limit, scale * (90 + 80 * Math.log2(1 + sum)));
        const grad = ctx.createLinearGradient(Math.cos(th) * ro, Math.sin(th) * ro, Math.cos(th) * (ro + L), Math.sin(th) * (ro + L));
        const color = tint(g + 3);
        grad.addColorStop(0, rgba(color, 0.03 + 0.1 * Math.min(1, sum / 8)));
        grad.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(Math.cos(th - w) * (ro + 14), Math.sin(th - w) * (ro + 14));
        ctx.lineTo(Math.cos(th - w) * (ro + L), Math.sin(th - w) * (ro + L));
        ctx.lineTo(Math.cos(th + w) * (ro + L), Math.sin(th + w) * (ro + L));
        ctx.lineTo(Math.cos(th + w) * (ro + 14), Math.sin(th + w) * (ro + 14));
        ctx.fill();
      }

      for (let b = 0; b < BINS; b++) {
        const h = history.dens[b];
        if (h < 0.05) continue;
        const th = ((b + hash(b * 9.1)) / BINS) * TAU + rotation;
        if (hidden(th)) continue;
        const L = Math.min(limit, scale * (24 + 110 * Math.log2(1 + h) * (0.6 + 0.8 * hash(b * 3.3))));
        ray(ctx, th, r0, L, 0.035 + 0.06 * Math.min(1, h / 4), tint(b));
      }

      for (let b = 0; b < BINS; b++) {
        const d = recent.dens[b];
        if (d < 0.03) continue;
        const base = (b / BINS) * TAU + rotation;
        if (hidden(base)) continue;
        const count = Math.min(maxRays, 1 + Math.floor(d * 1.5));
        const tip = Math.exp(-recent.fresh[b] / 0.35);
        const color = recent.failed[b] ? theme.accent : tint(b);
        for (let j = 0; j < count; j++) {
          const th = base + hash(b * 13.1 + j) * (TAU / BINS);
          const L = Math.min(limit, scale * (30 + 130 * Math.log2(1 + d * 2) * (0.6 + 0.8 * hash(b * 3.7 + j)) + 0.25 * Math.min(recent.slow[b], 900)));
          const [c, s] = ray(ctx, th, r0, L, 0.05 + 0.2 * Math.min(1, d / 3), color);
          const len = (5 + 10 * tip) * fine;
          ctx.strokeStyle = rgba(recent.failed[b] ? theme.accent : theme.ink, Math.min(1, 0.2 + 0.9 * tip) * (0.4 + 0.6 * fine));
          ctx.beginPath();
          ctx.moveTo(c * (r0 + L - len), s * (r0 + L - len));
          ctx.lineTo(c * (r0 + L), s * (r0 + L));
          ctx.stroke();
        }
      }
    },
    bursts(ctx, bursts, t, rotation) {
      const from = lowerBound(bursts, 't', t - 1.5);
      const to = lowerBound(bursts, 't', t);
      for (let i = from; i < to; i++) {
        const b = bursts[i];
        const age = t - b.t;
        const th0 = b.a + rotation;
        if (hidden(th0)) continue;
        const grow = easeOut(clamp(age / 0.3, 0, 1));
        const fade = 1 - clamp((age - 0.25) / 1.25, 0, 1);
        const color = b.failed ? theme.accent : theme.ink;
        for (let j = 0; j < b.n; j++) {
          const th = th0 + (hash(b.seed + j) - 0.5) * 0.04;
          const L = Math.min(limit, b.len * scale * (0.35 + 0.65 * hash(b.seed + j * 3.1)) * grow);
          const [c, s] = ray(ctx, th, ro + 16, L, 0.22 * fade, color);
          ctx.strokeStyle = rgba(color, 0.9 * fade * (0.4 + 0.6 * fine));
          ctx.beginPath();
          ctx.moveTo(c * (ro + 16 + L - 9 * fine), s * (ro + 16 + L - 9 * fine));
          ctx.lineTo(c * (ro + 16 + L), s * (ro + 16 + L));
          ctx.stroke();
        }
      }
    },
  };
}
