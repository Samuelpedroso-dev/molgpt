import type { Point, Rgb } from '../types.ts';

export type Ctx = CanvasRenderingContext2D;

export const FONT = 'Menlo, "SF Mono", Consolas, monospace';

export function offscreen(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(width);
  c.height = Math.ceil(height);
  return c;
}

export function context(canvas: HTMLCanvasElement): Ctx {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d context unavailable');
  return ctx;
}

export const rgba = (rgb: Rgb, a: number): string => `rgba(${rgb},${a})`;

export interface TextStyle {
  size?: number;
  color: string;
  weight?: string;
  align?: CanvasTextAlign;
}

export function text(ctx: Ctx, x: number, y: number, value: string, { size = 8, color, weight = '', align = 'left' }: TextStyle): void {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
  ctx.textAlign = 'left';
}

export function quadPoint(p0: Point, c: Point, p1: Point, s: number): Point {
  const u = 1 - s;
  return [u * u * p0[0] + 2 * u * s * c[0] + s * s * p1[0], u * u * p0[1] + 2 * u * s * c[1] + s * s * p1[1]];
}
