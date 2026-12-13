import { clamp, easeInOut, lowerBound } from '../core/math.ts';
import { createRandom, hash } from '../core/random.ts';
import type { Edge, LoadFn, Point, Theme } from '../types.ts';
import { rgba, type Ctx } from './canvas.ts';

const TRAIL = 0.55;
const MAX_HOP = 2.5;
const MAX_SWEEP = 0.9;

export interface HopRing {
  cx: number;
  cy: number;
  ri: number;
  ro: number;
  look: Theme;
  angleOf: (group: string, id: number, t: number) => number;
}

export interface Strands {
  n: number;
  spacing: number;
  alpha: number;
  twist: number;
}

export type SampledEdge = Edge & Strands;

export interface SampleOptions {
  seed?: number;
  tick?: number;
  base?: number;
  extra?: number;
}

export function sampleEdges(edges: Edge[], load: LoadFn, { seed = 1, tick = 0.25, base = 3, extra = 10 }: SampleOptions = {}): SampledEdge[] {
  const rnd = createRandom(seed + 977);
  const kept: SampledEdge[] = [];
  if (!edges.length) return kept;
  const last = edges[edges.length - 1].t0;
  for (let t = Math.floor(edges[0].t0 / tick) * tick; t <= last; t += tick) {
    const cap = Math.round(base + extra * load(t));
    for (let i = lowerBound(edges, 't0', t), n = 0; i < lowerBound(edges, 't0', t + tick) && n < cap; i++, n++) {
      kept.push({ ...edges[i], n: rnd.int(4, 9), spacing: rnd.range(0.0025, 0.005), alpha: rnd.range(0.5, 1), twist: rnd.range(-0.25, 0.25) });
    }
  }
  return kept;
}

export function hopEnds(e: Edge, t: number, rings: HopRing[]): { A: HopRing; B: HopRing; a: number; b: number } {
  const A = rings[e.from];
  const B = rings[e.to];
  const a = A.angleOf(e.fromGroup, e.fromId, t);
  const target = B.angleOf(e.toGroup, e.toId, t);
  const diff = Math.atan2(Math.sin(target - a), Math.cos(target - a));
  return { A, B, a, b: a + clamp(diff, -MAX_SWEEP, MAX_SWEEP) };
}

export function drawChains(ctx: Ctx, edges: SampledEdge[], t: number, rings: HopRing[]): void {
  ctx.lineCap = 'round';
  for (let i = lowerBound(edges, 't0', t - MAX_HOP); i < lowerBound(edges, 't0', t); i++) {
    const e = edges[i];
    const u = (t - e.t0) / (e.t1 - e.t0);
    if (u > 1 + TRAIL) continue;
    const { A, B, a, b } = hopEnds(e, t, rings);
    const ink = A.look.ink;
    const r0 = A.ro + 6;
    const r1 = B.ri - 6;
    const head = easeInOut(clamp(u, 0, 1)) + Math.max(0, u - 1);
    const s1 = Math.min(1, head);
    const s0 = Math.max(0, head - TRAIL);
    if (s1 <= s0) continue;
    const point = (s: number, o: number): Point => {
      const r = r0 + (r1 - r0) * s;
      const th = a + (b - a) * easeInOut(s) + e.twist * Math.sin(s * Math.PI) + o * e.spacing * Math.sin(s * Math.PI) * 4 + o * e.spacing;
      return [A.cx + Math.cos(th) * r, A.cy + Math.sin(th) * r];
    };
    for (let j = 0; j < e.n; j++) {
      const o = j - (e.n - 1) / 2;
      const alpha = e.alpha * (0.55 + 0.45 * hash(i * 7 + j));
      const segs = 6;
      for (let q = 0; q < segs; q++) {
        const from = s0 + ((s1 - s0) * q) / segs;
        const to = s0 + ((s1 - s0) * (q + 1)) / segs;
        ctx.strokeStyle = rgba(ink, alpha * Math.pow((q + 1) / segs, 2.2));
        ctx.lineWidth = q === segs - 1 ? 1.15 : 0.75;
        ctx.beginPath();
        for (let st = 0; st <= 6; st++) {
          const [x, y] = point(from + ((to - from) * st) / 6, o);
          if (st === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    if (u <= 1) {
      const [hx, hy] = point(s1, 0);
      ctx.fillStyle = rgba(B.look.ink, 0.95);
      ctx.beginPath();
      ctx.arc(hx, hy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export interface HopTraceOptions {
  window?: number;
  fade?: number;
  strength?: number;
}

export function drawHopTraces(ctx: Ctx, edges: (Edge & Partial<Strands>)[], t: number, rings: HopRing[], { window = 9, fade = 3.5, strength = 0.22 }: HopTraceOptions = {}): void {
  ctx.lineWidth = 0.7;
  for (let i = lowerBound(edges, 't0', t - window); i < lowerBound(edges, 't0', t); i++) {
    const e = edges[i];
    const age = t - e.t1;
    if (age < 0) continue;
    const { A, B, a, b } = hopEnds(e, e.t1, rings);
    const r0 = A.ro + 6;
    const r1 = B.ri - 6;
    const twist = e.twist ?? (hash(e.toId * 0.37) - 0.5) * 0.5;
    ctx.strokeStyle = rgba(A.look.ink, strength * (e.alpha ?? 0.4 + 0.5 * hash(e.toId)) * Math.exp(-age / fade));
    ctx.beginPath();
    for (let st = 0; st <= 24; st++) {
      const s = st / 24;
      const r = r0 + (r1 - r0) * s;
      const th = a + (b - a) * easeInOut(s) + twist * Math.sin(s * Math.PI);
      const x = A.cx + Math.cos(th) * r;
      const y = A.cy + Math.sin(th) * r;
      if (st === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}
