// Formas para as partículas do hero. Cada função devolve N pontos 3D e uma cor por ponto.
// Color is a gradient over space, bucket 0 to 9, plus 10 for white sparks.
import { parseSmiles, layout } from "./engine/quimica.js";

export interface Forma { p: Float32Array; c: Uint8Array }

const R = Math.random;
function gauss(): number { return (R() + R() + R() + R() - 2) / 0.58; }
function dirAleatoria(): [number, number, number] {
  let x = gauss(), y = gauss(), z = gauss();
  const n = Math.hypot(x, y, z) || 1;
  x /= n; y /= n; z /= n;
  return [x, y, z];
}
function nova(n: number): Forma { return { p: new Float32Array(n * 3), c: new Uint8Array(n) }; }

export function ruido(n: number): Forma {
  const f = nova(n);
  for (let i = 0; i < n; i++) {
    const d = dirAleatoria();
    const r = 1.1 + Math.cbrt(R()) * 1.5;
    f.p[i * 3] = d[0] * r * 1.35; f.p[i * 3 + 1] = d[1] * r * .8; f.p[i * 3 + 2] = d[2] * r;
    f.c[i] = R() < .08 ? 1 + Math.floor(R() * 4) : 0;
  }
  return f;
}

/** Globo em rede: casca com adensamentos, filamentos retos cruzando o interior e faíscas soltas. */
export function esfera(n: number): Forma {
  const f = nova(n);
  const NF = 110;
  const fil: number[] = [];
  for (let i = 0; i < NF; i++) {
    const a = dirAleatoria(), b = dirAleatoria();
    fil.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  }
  for (let i = 0; i < n; i++) {
    const q = R();
    let x: number, y: number, z: number;
    if (q < .64) {
      const d = dirAleatoria();
      const m = 1 + .075 * Math.sin(5.2 * d[0] + 2.1 * d[1]) * Math.sin(4.4 * d[2] - 1.7 * d[1])
        + .042 * Math.sin(11 * d[1] + 3 * d[2]) + .02 * Math.sin(23 * d[0] - 7 * d[2]);
      const r = .99 * m + gauss() * .026;
      x = d[0] * r; y = d[1] * r; z = d[2] * r;
      f.c[i] = R() < .09 ? 1 + Math.floor(R() * 4) : 0;
    } else if (q < .9) {
      const k = Math.floor(R() * NF) * 6;
      const t = R();
      const ax = fil[k], ay = fil[k + 1], az = fil[k + 2];
      const bx = fil[k + 3], by = fil[k + 4], bz = fil[k + 5];
      x = (ax + (bx - ax) * t) * .99 + gauss() * .005;
      y = (ay + (by - ay) * t) * .99 + gauss() * .005;
      z = (az + (bz - az) * t) * .99 + gauss() * .005;
      f.c[i] = 0;
    } else {
      const d = dirAleatoria(), r = Math.cbrt(R()) * .92;
      x = d[0] * r; y = d[1] * r; z = d[2] * r;
      f.c[i] = R() < .3 ? 2 : 0;
    }
    f.p[i * 3] = x; f.p[i * 3 + 1] = y; f.p[i * 3 + 2] = z;
  }
  return f;
}

export function cerebro(n: number): Forma {
  const f = nova(n);
  for (let i = 0; i < n; i++) {
    const s = R();
    let x: number, y: number, z: number;
    if (s < .8) {
      let d = dirAleatoria();
      for (let t = 0; t < 34; t++) {
        const f = Math.abs(Math.sin(8 * d[2] + 3 * d[0] + 2 * d[1])) * Math.abs(Math.sin(7 * d[1] + 2 * d[2] - 2 * d[0]));
        const fenda = Math.abs(d[0]) < .05 && d[1] > -.1;
        if (f < .3 && !fenda) break;
        d = dirAleatoria();
      }
      let [dx, dy, dz] = d;
      const sulco = 1 - .22 * Math.exp(-Math.pow(dx / .085, 2)) * Math.max(0, dy + .2);
      const giro = 1 + .1 * Math.sin(9 * dx + 3 * dy) * Math.sin(8 * dz + 2 * dy) + .06 * Math.sin(14 * dy + 5 * dz)
        + .032 * Math.sin(23 * dz + 8 * dx) * Math.sin(19 * dy + 4 * dx)
        + .018 * Math.sin(37 * dy + 13 * dx) * Math.sin(31 * dz - 11 * dy)
        + .009 * Math.sin(58 * dz + 17 * dy);
      const base = dy < -.3 ? .82 : 1;
      const k = sulco * giro;
      x = dx * .8 * k; y = dy * .6 * k * base + .12; z = dz * .98 * k;
      const lado = dx >= 0 ? 1 : -1;
      x += lado * .02;
      f.c[i] = R() < .1 ? 1 + Math.floor(R() * 4) : 0;
    } else if (s < .94) {
      const d = dirAleatoria();
      const [dx, dy, dz] = d;
      const lis = 1 + .08 * Math.sin(34 * dy);
      x = dx * .42 * lis; y = dy * .22 * lis - .46; z = dz * .3 * lis - .62;
      f.c[i] = R() < .2 ? 3 : 0;
    } else {
      const a = R() * 6.283, t = R();
      x = Math.cos(a) * .1; z = Math.sin(a) * .1 - .22 - t * .06; y = -.4 - t * .6;
      f.c[i] = 2;
    }
    f.p[i * 3] = x * 1.25; f.p[i * 3 + 1] = y * 1.25; f.p[i * 3 + 2] = z * 1.25;
  }
  return f;
}

export function molecula(n: number, smiles: string): Forma {
  const f = nova(n);
  const { atoms, bonds } = parseSmiles(smiles);
  const pos: { x: number; y: number }[] = layout(atoms, bonds, 420, null);
  // gira o desenho para o maior eixo ficar na horizontal
  const mx0 = pos.reduce((a, q) => a + q.x, 0) / pos.length, my0 = pos.reduce((a, q) => a + q.y, 0) / pos.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const q of pos) { const dx = q.x - mx0, dy = q.y - my0; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const ang = .5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(-ang), sa = Math.sin(-ang);
  const rot = pos.map(q => ({ x: (q.x - mx0) * ca - (q.y - my0) * sa, y: (q.x - mx0) * sa + (q.y - my0) * ca }));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const q of rot) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
  const esc = Math.min(2.7 / Math.max(.5, x1 - x0), 1.7 / Math.max(.5, y1 - y0));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const P = rot.map(q => [(q.x - cx) * esc, -(q.y - cy) * esc] as [number, number]);
  const cor = (el: string): number => el === "N" ? 2 : el === "O" ? 4 : el === "S" ? 3 : el === "C" ? 0 : 1;
  for (let i = 0; i < n; i++) {
    if (R() < .64 && bonds.length) {
      const b = bonds[Math.floor(R() * bonds.length)];
      const t = R(), A = P[b.a], B = P[b.b];
      f.p[i * 3] = A[0] + (B[0] - A[0]) * t + gauss() * .0013;
      f.p[i * 3 + 1] = A[1] + (B[1] - A[1]) * t + gauss() * .0013;
      f.p[i * 3 + 2] = gauss() * .004;
      f.c[i] = 0;
    } else {
      const k = Math.floor(R() * atoms.length), A = P[k], el = atoms[k].el;
      const r = (el === "C" ? .03 : .058) * Math.cbrt(R());
      const d = dirAleatoria();
      f.p[i * 3] = A[0] + d[0] * r; f.p[i * 3 + 1] = A[1] + d[1] * r; f.p[i * 3 + 2] = d[2] * r;
      f.c[i] = cor(el);
    }
  }
  return f;
}

export function proteina(n: number): Forma {
  const f = nova(n);
  const curva = (t: number): [number, number, number] =>
    [Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t), -Math.sin(3 * t)];
  const voltas = 72;
  for (let i = 0; i < n; i++) {
    const t = R() * 6.2832;
    const e = 1e-3;
    const A = curva(t), B = curva(t + e);
    let tx = B[0] - A[0], ty = B[1] - A[1], tz = B[2] - A[2];
    const tn = Math.hypot(tx, ty, tz) || 1; tx /= tn; ty /= tn; tz /= tn;
    // base ortonormal ao redor da tangente
    let ax = 0, ay = 1, az = 0;
    if (Math.abs(ty) > .9) { ax = 1; ay = 0; }
    let ux = ay * tz - az * ty, uy = az * tx - ax * tz, uz = ax * ty - ay * tx;
    const un = Math.hypot(ux, uy, uz) || 1; ux /= un; uy /= un; uz /= un;
    const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
    const ang = t * voltas + (R() < .5 ? 0 : 3.1416);
    const rr = (.3 + .07 * Math.sin(t * 5.1)) + gauss() * .006;
    const px = A[0] + (Math.cos(ang) * ux + Math.sin(ang) * vx) * rr;
    const py = A[1] + (Math.cos(ang) * uy + Math.sin(ang) * vy) * rr;
    const pz = A[2] + (Math.cos(ang) * uz + Math.sin(ang) * vz) * rr;
    const k = .36;
    f.p[i * 3] = px * k; f.p[i * 3 + 1] = py * k; f.p[i * 3 + 2] = pz * k;
    f.c[i] = t < 2.1 ? 1 : t < 4.2 ? 2 : 3;
    if (R() < .25) f.c[i] = 0;
  }
  return f;
}

export function dna(n: number): Forma {
  const f = nova(n);
  const inc = .38;
  const ci = Math.cos(inc), si = Math.sin(inc);
  for (let i = 0; i < n; i++) {
    const y = (R() - .5) * 2.7;
    const th = y * 3.2;
    const raio = .46;
    const q = R();
    let x: number, z: number, cor = 0;
    if (q < .38) { x = Math.cos(th) * raio; z = Math.sin(th) * raio; cor = 2; }
    else if (q < .76) { x = Math.cos(th + Math.PI) * raio; z = Math.sin(th + Math.PI) * raio; cor = 4; }
    else {
      const u = R() * 2 - 1;
      x = Math.cos(th) * raio * u; z = Math.sin(th) * raio * u;
      cor = (Math.floor(y * 16) % 2) ? 1 : 0;
      // só desenha degrau em alturas discretas
      const yy = Math.round(y * 16) / 16;
      const th2 = yy * 3.2;
      x = Math.cos(th2) * raio * u; z = Math.sin(th2) * raio * u;
      f.p[i * 3 + 1] = yy;
      const X = x, Y = yy;
      f.p[i * 3] = X * ci - Y * si; f.p[i * 3 + 1] = X * si + Y * ci; f.p[i * 3 + 2] = z;
      f.c[i] = cor;
      continue;
    }
    f.p[i * 3] = x * ci - y * si; f.p[i * 3 + 1] = x * si + y * ci; f.p[i * 3 + 2] = z;
    f.c[i] = cor;
  }
  return f;
}

/** Paints each particle by where it sits, teal on one side through violet to coral on the other. */
export function pintar(f: Forma, giro: number): Forma {
  const n = f.c.length;
  const ca = Math.cos(giro), sa = Math.sin(giro);
  for (let i = 0; i < n; i++) {
    const x = f.p[i * 3], y = f.p[i * 3 + 1], z = f.p[i * 3 + 2];
    const u = x * ca + y * sa;
    let t = .5 + u * .3 + z * .08 + (R() - .5) * .16;
    t = Math.max(0, Math.min(.999, t));
    f.c[i] = R() < .07 ? 10 : Math.floor(t * 10);
  }
  return f;
}
