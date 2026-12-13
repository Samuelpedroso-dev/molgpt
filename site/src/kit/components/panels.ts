import { clamp, formatInt, hex, lowerBound, smoothstep } from '../core/math.ts';
import { hash } from '../core/random.ts';
import { PANEL_GAP, PANEL_HEIGHT } from '../scene/geometry.ts';
import type { Frame, PanelState, Theme } from '../types.ts';
import { rgba, text, type Ctx } from './canvas.ts';

type Panel = (ctx: Ctx, theme: Theme, x: number, y: number, w: number, h: number, s: PanelState) => void;

function frame(ctx: Ctx, theme: Theme, x: number, y: number, w: number, h: number, title: string, tag?: string): void {
  ctx.fillStyle = theme.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = rgba(theme.ink, 0.1);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  text(ctx, x + 9, y + 15, title, { size: 7.5, color: rgba(theme.ink, 0.62), weight: 'bold' });
  if (tag) text(ctx, x + w - 9, y + 15, tag, { size: 7, color: rgba(theme.ink, 0.35), align: 'right' });
}

const tail: Panel = (ctx, theme, x, y, w, h, s) => {
  frame(ctx, theme, x, y, w, h, 'STREAM / TAIL', `tick ${Math.round(s.timeline.tick * 1000)}ms`);
  const end = lowerBound(s.timeline.deliveries, 't', s.t);
  for (let i = 0; i < 11; i++) {
    const d = s.timeline.deliveries[end - 1 - i];
    if (!d) break;
    const yy = y + 30 + i * 11.5;
    const color = !d.ok ? rgba(theme.accent, 0.95) : rgba(theme.ink, i === 0 ? 0.95 : 0.62 - i * 0.04);
    text(ctx, x + 9, yy, hex(d.id, 4), { size: 7, color: rgba(theme.ink, 0.3) });
    text(ctx, x + 34, yy, d.type.slice(0, 31), { size: 7, color });
    text(ctx, x + w - 9, yy, d.ok ? `${d.latency.toFixed(0)}ms` : 'RETRY', { size: 7, color, align: 'right' });
  }
};

const batches: Panel = (ctx, theme, x, y, w, h, s) => {
  const { ticks, batch } = s.timeline;
  frame(ctx, theme, x, y, w, h, 'POLL / BATCH SIZE', `cap ${batch}`);
  const n = 36;
  const bw = (w - 18) / n;
  ctx.strokeStyle = rgba(theme.ink, 0.25);
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.moveTo(x + 9, y + 34);
  ctx.lineTo(x + w - 9, y + 34);
  ctx.stroke();
  ctx.setLineDash([]);
  const now = lowerBound(ticks, 't', s.t + 1e-9) - 1;
  for (let i = 0; i < n; i++) {
    const tk = ticks[now - (n - 1 - i)];
    if (!tk) continue;
    const bh = (tk.batch / batch) * (h - 50);
    ctx.fillStyle = rgba(theme.ink, i === n - 1 ? 0.95 : tk.batch >= batch ? 0.55 : 0.25);
    ctx.fillRect(x + 9 + i * bw, y + h - 12 - bh, bw - 1.5, bh);
  }
};

const handlers: Panel = (ctx, theme, x, y, w, h, s) => {
  const names = s.timeline.handlers.slice(0, 8);
  frame(ctx, theme, x, y, w, h, 'HANDLERS / ACTIVE', `${s.timeline.handlers.length} consumers`);
  const { deliveries } = s.timeline;
  const counts = new Map(names.map((n) => [n, 0]));
  const failing = new Set<string>();
  for (let i = lowerBound(deliveries, 't', s.t - 1); i < lowerBound(deliveries, 't', s.t); i++) {
    const d = deliveries[i];
    const count = counts.get(d.handler);
    if (count !== undefined) counts.set(d.handler, count + 1);
    if (!d.ok) failing.add(d.handler);
  }
  const peak = Math.max(10, ...counts.values());
  names.forEach((name, i) => {
    const count = counts.get(name) ?? 0;
    const yy = y + 31 + i * 15.5;
    const bad = failing.has(name);
    const color = bad ? rgba(theme.accent, 0.95) : rgba(theme.ink, 0.7);
    text(ctx, x + 9, yy, name.slice(0, 22), { size: 6.8, color });
    ctx.fillStyle = bad ? rgba(theme.accent, 0.8) : rgba(theme.ink, 0.12);
    ctx.fillRect(x + w - 82, yy - 6, 62, 6);
    ctx.fillStyle = bad ? rgba(theme.accent, 1) : rgba(theme.ink, 0.8);
    ctx.fillRect(x + w - 82, yy - 6, (count / peak) * 62, 6);
    text(ctx, x + w - 9, yy, formatInt(count * s.scale), { size: 6.8, color, align: 'right' });
  });
};

const heatmap: Panel = (ctx, theme, x, y, w, h, s) => {
  const { created, deliveries, tick } = s.timeline;
  frame(ctx, theme, x, y, w, h, 'GROUP × TIME', `${Math.round(tick * 1000)}ms bins`);
  const rows = s.topGroups.slice(0, 10);
  const cols = 30;
  const cw = (w - 70) / cols;
  const rh = (h - 34) / rows.length;
  const grid = rows.map((g) =>
    Array.from({ length: cols }, (_, c) => {
      const tt = s.t - (cols - 1 - c) * tick;
      let n = 0;
      for (let i = lowerBound(created, 't', tt - tick); i < lowerBound(created, 't', tt); i++) if (created[i].group === g) n++;
      let bad = false;
      for (let i = lowerBound(deliveries, 't', tt - tick); i < lowerBound(deliveries, 't', tt); i++) if (deliveries[i].group === g && !deliveries[i].ok) bad = true;
      return { n, bad };
    }),
  );
  const peak = Math.max(4, ...grid.flat().map((c) => c.n));
  rows.forEach((g, r) => {
    text(ctx, x + 9, y + 31 + r * rh, g.slice(0, 10), { size: 6.3, color: rgba(theme.ink, 0.45) });
    grid[r].forEach(({ n, bad }, c) => {
      const v = Math.min(1, n / peak);
      ctx.fillStyle = bad ? rgba(theme.accent, 0.25 + 0.7 * v) : rgba(theme.ink, 0.04 + 0.85 * v);
      ctx.fillRect(x + 62 + c * cw, y + 24 + r * rh, cw - 1.2, rh - 1.6);
    });
  });
};

const latency: Panel = (ctx, theme, x, y, w, h, s) => {
  frame(ctx, theme, x, y, w, h, 'LATENCY / PERCENTILES', 'ms');
  const keys = ['p50', 'p95', 'p99'] as const;
  const peak = Math.max(60, ...Array.from({ length: 61 }, (_, i) => s.timeline.binAt(s.t - (60 - i) * 0.1).p99));
  keys.forEach((key, k) => {
    const yy = y + 42 + k * 40;
    text(ctx, x + 9, yy, key, { size: 7, color: rgba(theme.ink, 0.5) });
    ctx.strokeStyle = rgba(theme.ink, k === 2 ? 0.95 : 0.55);
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const v = s.timeline.binAt(s.t - (60 - i) * 0.1)[key];
      const px = x + 36 + i * ((w - 90) / 60);
      const py = yy + 4 - (v / peak) * 26;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    const value = s.timeline.binAt(s.t)[key];
    text(ctx, x + w - 9, yy, value.toFixed(0), { size: 11, color: value > 300 ? rgba(theme.accent, 0.95) : rgba(theme.ink, 0.9), align: 'right' });
  });
};

const throughput: Panel = (ctx, theme, x, y, w, h, s) => {
  frame(ctx, theme, x, y, w, h, 'THROUGHPUT', 'delivered / s');
  text(ctx, x + 9, y + 52, formatInt(s.stats.perSecond), { size: 28, color: rgba(theme.ink, 0.95), weight: 'bold' });
  const failed = s.timeline.binAt(s.t).failed;
  text(ctx, x + 9, y + 68, `${formatInt(s.stats.total)} total · ${failed ? `${formatInt(failed * s.scale)} retrying` : 'all acked'}`, {
    size: 7,
    color: failed ? rgba(theme.accent, 0.9) : rgba(theme.ink, 0.45),
  });
  const n = 80;
  const base = y + h - 10;
  const peak = s.peakPerSecond;
  ctx.beginPath();
  ctx.moveTo(x + 9, base);
  for (let i = 0; i <= n; i++) {
    const v = s.timeline.binAt(s.t - (n - i) * 0.08).perSecond / peak;
    ctx.lineTo(x + 9 + i * ((w - 18) / n), base - v * 62);
  }
  ctx.lineTo(x + w - 9, base);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, base - 62, 0, base);
  g.addColorStop(0, rgba(theme.ink, 0.45));
  g.addColorStop(1, rgba(theme.ink, 0.02));
  ctx.fillStyle = g;
  ctx.fill();
};

const retries: Panel = (ctx, theme, x, y, w, h, s) => {
  frame(ctx, theme, x, y, w, h, 'RETRIES / BACKOFF', 'max 5');
  const cols = 16;
  const rows = 8;
  const cw = (w - 18) / cols;
  const rh = (h - 34) / rows;
  const cool = smoothstep(s.lastFailure + 0.4, s.lastFailure + 1.6, s.t);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const lit = idx < s.failures && cool < 1;
      ctx.fillStyle = lit ? rgba(theme.accent, (0.55 + 0.4 * hash(idx + Math.floor(s.t * 8))) * (1 - cool)) : rgba(theme.ink, 0.05 + 0.05 * hash(idx));
      ctx.fillRect(x + 9 + c * cw, y + 25 + r * rh, cw - 2, rh - 2);
    }
  }
};

const profile: Panel = (ctx, theme, x, y, w, h, s) => {
  frame(ctx, theme, x, y, w, h, 'LOAD / PROFILE', s.presetName);
  const { load, duration } = s.timeline;
  text(ctx, x + 9, y + 34, `load ${Math.round(load(s.t) * 100)}%`, { size: 9, color: rgba(theme.ink, 0.9) });
  text(ctx, x + 9, y + 47, `${formatInt(s.stats.perSecond)} ev/s · ${formatInt(s.stats.backlog)} queued`, { size: 6.8, color: rgba(theme.ink, 0.45) });
  const gx = x + 9;
  const gy = y + h - 12;
  const gw = w - 18;
  const gh = 70;
  ctx.strokeStyle = rgba(theme.ink, 0.12);
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(gx, gy - (gh * i) / 4);
    ctx.lineTo(gx + gw, gy - (gh * i) / 4);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba(theme.ink, 0.75);
  ctx.beginPath();
  for (let i = 0; i <= 100; i++) {
    const px = gx + (i / 100) * gw;
    const py = gy - 4 - load((i / 100) * duration) * (gh - 8);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  const px = gx + clamp(s.t / duration, 0, 1) * gw;
  ctx.fillStyle = rgba(theme.ink, 0.95);
  ctx.fillRect(px - 0.5, gy - gh, 1, gh);
  ctx.beginPath();
  ctx.arc(px, gy - 4 - load(s.t) * (gh - 8), 2.5, 0, Math.PI * 2);
  ctx.fill();
};

export const PANELS = { tail, batches, handlers, heatmap, latency, throughput, retries, profile };

export type PanelName = keyof typeof PANELS;

export const PANEL_SETS: Record<number, PanelName[]> = {
  1: ['tail', 'batches', 'throughput', 'heatmap'],
  2: ['tail', 'batches', 'handlers', 'heatmap', 'latency', 'throughput', 'retries', 'profile'],
};

export function drawPanels(ctx: Ctx, geo: Frame, theme: Theme, state: PanelState): void {
  if (!geo.rows) return;
  const { stageBottom, hudBottom, hudLeft, hudRight } = geo;
  const inset = hudLeft > 0 || hudRight < geo.w || hudBottom < geo.h;
  ctx.fillStyle = theme.hud;
  if (inset) ctx.globalAlpha = 0.88;
  ctx.fillRect(hudLeft, stageBottom, hudRight - hudLeft, hudBottom - stageBottom);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = rgba(theme.ink, 0.14);
  ctx.beginPath();
  ctx.moveTo(hudLeft, stageBottom + 0.5);
  ctx.lineTo(hudRight, stageBottom + 0.5);
  ctx.stroke();
  const mx = 12;
  const pw = (hudRight - hudLeft - mx * 2 - PANEL_GAP * 3) / 4;
  PANEL_SETS[geo.rows].forEach((name, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    PANELS[name](ctx, theme, hudLeft + mx + col * (pw + PANEL_GAP), stageBottom + 8 + row * (PANEL_HEIGHT + PANEL_GAP), pw, PANEL_HEIGHT, state);
  });
}
