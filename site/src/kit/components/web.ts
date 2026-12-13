import { TAU } from '../core/math.ts';
import type { Random } from '../core/random.ts';
import type { RingGeo, Theme } from '../types.ts';
import { context, offscreen, rgba, type Ctx } from './canvas.ts';

export interface Web {
  draw: (ctx: Ctx, rotation: number, alpha?: number) => void;
}

export function createWeb(geo: RingGeo, theme: Theme, rnd: Random): Web {
  const r = geo.ri;
  const size = r * 2 + 8;
  const canvas = offscreen(size, size);
  const g = context(canvas);
  g.translate(size / 2, size / 2);
  g.lineCap = 'round';

  const chords = Math.round(2600 * (r / 540));
  for (let i = 0; i < chords; i++) {
    const a0 = rnd.range(0, TAU);
    const a1 = a0 + rnd.range(0.15, Math.PI) * (rnd.chance(0.5) ? -1 : 1);
    const am = (a0 + a1) / 2;
    const k = rnd.range(0, 0.85);
    g.strokeStyle = rgba(theme.ink, rnd.range(0.025, 0.09));
    g.lineWidth = rnd.range(0.4, 0.9);
    g.beginPath();
    g.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
    g.quadraticCurveTo(Math.cos(am) * r * k, Math.sin(am) * r * k, Math.cos(a1) * r, Math.sin(a1) * r);
    g.stroke();
  }

  return {
    draw(ctx, rotation, alpha = 1) {
      ctx.save();
      ctx.rotate(rotation);
      ctx.globalAlpha = alpha;
      ctx.drawImage(canvas, -size / 2, -size / 2);
      ctx.restore();
    },
  };
}
