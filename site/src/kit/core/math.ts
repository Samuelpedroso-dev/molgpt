export const TAU = Math.PI * 2;

export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));

export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export const easeOut = (u: number): number => 1 - Math.pow(1 - u, 3);

export const easeInOut = (u: number): number => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

export const wrap = (a: number): number => ((a % TAU) + TAU) % TAU;

export function lowerBound<K extends string>(items: readonly Record<K, number>[], key: K, x: number): number {
  let lo = 0;
  let hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (items[mid][key] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export const formatInt = (n: number): string => Math.round(n).toLocaleString('en-US');

export const hex = (n: number, len = 6): string => Math.floor(n).toString(16).padStart(len, '0').slice(-len);

export function quantile(sorted: readonly number[], p: number): number {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
}
