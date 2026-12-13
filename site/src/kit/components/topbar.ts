import { TOP } from '../scene/geometry.ts';
import type { Frame, Phase, Stat, Theme } from '../types.ts';
import { FONT, rgba, text, type Ctx } from './canvas.ts';

export interface TopBarState {
  t: number;
  duration: number;
  title: string;
  subtitle: string;
  stats: Stat[];
  phases: Phase[];
}

export function drawTopBar(ctx: Ctx, geo: Frame, theme: Theme, { t, duration, title, subtitle, stats, phases }: TopBarState): void {
  const { w } = geo;
  const top = TOP;
  ctx.save();
  ctx.translate(0, geo.barY ?? 0);
  ctx.fillStyle = theme.hud;
  ctx.fillRect(0, 0, w, top);
  ctx.strokeStyle = rgba(theme.ink, 0.14);
  ctx.beginPath();
  ctx.moveTo(0, top + 0.5);
  ctx.lineTo(w, top + 0.5);
  ctx.stroke();

  text(ctx, 18, 27, title, { size: 17, color: rgba(theme.ink, 0.95), weight: 'bold' });
  ctx.font = `bold 17px ${FONT}`;
  const after = 18 + ctx.measureText(title).width + 20;
  text(ctx, after, 27, subtitle, { size: 8, color: rgba(theme.ink, 0.4) });

  let active: Phase | null = null;
  if (phases.length) {
    let ph = 0;
    phases.forEach((p, i) => {
      if (t >= p.at) ph = i;
    });
    active = phases[ph];
    let x = 18;
    phases.forEach((p, i) => {
      const on = i === ph;
      const label = on ? `● ${p.name}` : p.name;
      const color = on ? rgba(p.alert ? theme.accent : theme.ink, 0.95) : rgba(theme.ink, 0.28);
      text(ctx, x, 45, label, { size: 7.5, color, weight: on ? 'bold' : '' });
      ctx.font = `${on ? 'bold' : ''} 7.5px ${FONT}`;
      x += ctx.measureText(label).width + 14;
    });
  }

  ctx.font = `8px ${FONT}`;
  const x0 = Math.max(392, after + ctx.measureText(subtitle).width + 36);
  const columns = Math.min(stats.length, Math.floor((w - x0) / 110));
  const cw = (w - x0 - 10) / columns;
  stats.slice(0, columns).forEach((s, i) => {
    const x = x0 + i * cw;
    text(ctx, x, 20, s.label, { size: 7.5, color: rgba(theme.ink, 0.4) });
    text(ctx, x, 41, s.value, { size: 15, color: s.hot ? rgba(theme.accent, 0.95) : rgba(theme.ink, 0.92) });
  });

  ctx.fillStyle = rgba(theme.ink, 0.08);
  ctx.fillRect(0, top - 2, w, 2);
  ctx.fillStyle = active?.alert ? rgba(theme.accent, 0.95) : rgba(theme.ink, 0.85);
  ctx.fillRect(0, top - 2, (t / duration) * w, 2);
  ctx.restore();
}
