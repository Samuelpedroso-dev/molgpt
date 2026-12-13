import { hash, type Random } from '../core/random.ts';
import type { Frame } from '../types.ts';
import { context, offscreen, type Ctx } from './canvas.ts';

export function createGrain(rnd: Random, size = 512): HTMLCanvasElement {
  const canvas = offscreen(size, size);
  const g = context(canvas);
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(rnd.next() * 255);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

export interface FinishOptions {
  vignette?: number;
  noise?: number;
}

export function drawFinish(ctx: Ctx, geo: Frame, grain: HTMLCanvasElement, frame: number, { vignette = 0.45, noise = 0.045 }: FinishOptions = {}): void {
  const { w, h } = geo;
  const v = ctx.createRadialGradient(w * 0.5, h * 0.4, h * 0.3, w * 0.5, h * 0.45, h * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, `rgba(0,0,0,${vignette})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = noise;
  ctx.globalCompositeOperation = 'overlay';
  const size = grain.width;
  const ox = Math.floor(hash(frame) * size);
  const oy = Math.floor(hash(frame + 0.5) * size);
  for (let x = -ox; x < w; x += size) for (let y = -oy; y < h; y += size) ctx.drawImage(grain, x, y);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
