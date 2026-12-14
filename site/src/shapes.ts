// Formas para as partículas do hero. Cada função devolve N pontos 3D e uma cor por ponto.
// Color is a gradient over space, bucket 0 to 9, plus 10 for white sparks.
import { parseSmiles, layout } from "./engine/quimica.js";
import { relaxar } from "./relaxa";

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
  const pos: { x: number; y: number }[] = (layout(atoms, bonds, 420, null) as { x: number; y: number }[])
    .map(q => ({ x: q.x, y: q.y }));
  relaxar(pos, bonds, atoms.length);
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
  // tira a molécula do plano, para ela ter volume quando gira
  const torcao = (x: number, y: number): number =>
    .30 * Math.sin(x * 1.15 + .4) + .17 * Math.sin(y * 1.9 - x * .8) + .09 * Math.sin(x * 3.1 + y * 2.2);
  for (let i = 0; i < n; i++) {
    if (R() < .64 && bonds.length) {
      const b = bonds[Math.floor(R() * bonds.length)];
      const t = R(), A = P[b.a], B = P[b.b];
      f.p[i * 3] = A[0] + (B[0] - A[0]) * t + gauss() * .0013;
      f.p[i * 3 + 1] = A[1] + (B[1] - A[1]) * t + gauss() * .0013;
      f.p[i * 3 + 2] = gauss() * .004
        + torcao(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t);
      f.c[i] = 0;
    } else {
      const k = Math.floor(R() * atoms.length), A = P[k], el = atoms[k].el;
      const r = (el === "C" ? .03 : .058) * Math.cbrt(R());
      const d = dirAleatoria();
      f.p[i * 3] = A[0] + d[0] * r; f.p[i * 3 + 1] = A[1] + d[1] * r;
      f.p[i * 3 + 2] = d[2] * r + torcao(A[0], A[1]);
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

/** Cérebro amostrado de uma imagem anatômica, assado em tempo de build. */
export async function cerebroReal(n: number): Promise<Forma | null> {
  try {
    const base = import.meta.env.BASE_URL || "/";
    const [meta, txt] = await Promise.all([
      fetch(base + "cerebro.json").then(r => r.json()),
      fetch(base + "cerebro.b64.txt").then(r => r.text()),
    ]);
    const bin = atob(txt.trim());
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const q = new Int16Array(buf.buffer, 0, bin.length >> 1);
    const M = meta.n as number, esc = meta.escala as number;
    const f = nova(n);
    for (let i = 0; i < n; i++) {
      const k = (i % M) * 3;
      f.p[i * 3] = q[k] / esc;
      f.p[i * 3 + 1] = q[k + 1] / esc;
      f.p[i * 3 + 2] = q[k + 2] / esc;
    }
    return f;
  } catch {
    return null;
  }
}

/** Célula em 3D: membrana, citoplasma, núcleo com nucléolo, mitocôndrias, Golgi, retículo e vesículas. */
export function celula(n: number): Forma {
  const f = nova(n);
  const NC: [number, number, number] = [.20, .07, .04];
  const RN = .44;
  const NO: [number, number, number] = [NC[0] - .13, NC[1] - .13, NC[2] + .07];
  const longe = (c: number[]): number => Math.hypot(c[0] - NC[0], c[1] - NC[1], c[2] - NC[2]);

  // mitocôndrias, cápsulas espalhadas no citoplasma
  const NM = 17, mit: number[] = [];
  for (let i = 0; i < NM; i++) {
    let c: number[] = [0, 0, 0];
    for (let k = 0; k < 40; k++) {
      const d = dirAleatoria(), r = .58 + R() * .40;
      c = [d[0] * r, d[1] * r, d[2] * r];
      if (longe(c) > RN + .14) break;
    }
    const e = dirAleatoria();
    mit.push(c[0], c[1], c[2], e[0], e[1], e[2], .10 + R() * .07);
  }
  // vesículas
  const NV = 30, ves: number[] = [];
  for (let i = 0; i < NV; i++) {
    let c: number[] = [0, 0, 0];
    for (let k = 0; k < 40; k++) {
      const d = dirAleatoria(), r = .5 + R() * .5;
      c = [d[0] * r, d[1] * r, d[2] * r];
      if (longe(c) > RN + .1) break;
    }
    ves.push(c[0], c[1], c[2], .028 + R() * .032);
  }
  // retículo, tubos que serpenteiam ao redor do núcleo
  const NT = 11, tubo: number[] = [];
  for (let i = 0; i < NT; i++) {
    const a0 = R() * 6.283, b0 = R() * 3.1416;
    tubo.push(a0, b0, .54 + R() * .22, 2.4 + R() * 3.2, .8 + R() * 2.4);
  }

  for (let i = 0; i < n; i++) {
    const q = R();
    let x = 0, y = 0, z = 0, cor = 0;
    if (q < .26) {                       // membrana
      const d = dirAleatoria();
      const r = 1.10 * (1 + .035 * Math.sin(5 * d[0] + 3 * d[1]) * Math.sin(4 * d[2] - 2 * d[1])) + gauss() * .012;
      x = d[0] * r; y = d[1] * r; z = d[2] * r;
      cor = R() < .12 ? 1 : 0;
    } else if (q < .38) {                // citoplasma
      let c: number[] = [0, 0, 0];
      for (let k = 0; k < 20; k++) {
        const d = dirAleatoria(), r = Math.cbrt(R()) * 1.05;
        c = [d[0] * r, d[1] * r, d[2] * r];
        if (longe(c) > RN + .04) break;
      }
      x = c[0]; y = c[1]; z = c[2]; cor = 0;
    } else if (q < .54) {                // envoltório do núcleo
      const d = dirAleatoria();
      const r = RN * (1 + .03 * Math.sin(7 * d[1] + 2 * d[2])) + gauss() * .008;
      x = NC[0] + d[0] * r; y = NC[1] + d[1] * r; z = NC[2] + d[2] * r;
      cor = 2;
    } else if (q < .64) {                // cromatina dentro do núcleo
      const d = dirAleatoria(), r = Math.cbrt(R()) * RN * .9;
      const w = .055 * Math.sin(9 * d[0] + 4 * d[1]);
      x = NC[0] + d[0] * (r + w); y = NC[1] + d[1] * (r + w); z = NC[2] + d[2] * (r + w);
      cor = R() < .4 ? 3 : 2;
    } else if (q < .72) {                // nucléolo
      const d = dirAleatoria(), r = Math.cbrt(R()) * .145;
      x = NO[0] + d[0] * r; y = NO[1] + d[1] * r; z = NO[2] + d[2] * r;
      cor = 5;
    } else if (q < .85) {                // mitocôndrias com cristas
      const k = Math.floor(R() * NM) * 7;
      const cxx = mit[k], cyy = mit[k + 1], czz = mit[k + 2];
      const ex = mit[k + 3], ey = mit[k + 4], ez = mit[k + 5], L = mit[k + 6];
      let ux = -ey, uy = ex, uz = 0;
      const un = Math.hypot(ux, uy, uz) || 1; ux /= un; uy /= un; uz /= un;
      const vx2 = ey * uz - ez * uy, vy2 = ez * ux - ex * uz, vz2 = ex * uy - ey * ux;
      const tt = (R() * 2 - 1);
      const raio = .042 * Math.sqrt(Math.max(0, 1 - tt * tt * .82));
      const crista = R() < .45 ? .55 : 1;
      const ang = R() * 6.283;
      const rr = raio * crista * (R() < .5 ? 1 : Math.cbrt(R()));
      x = cxx + ex * tt * L + (Math.cos(ang) * ux + Math.sin(ang) * vx2) * rr;
      y = cyy + ey * tt * L + (Math.cos(ang) * uy + Math.sin(ang) * vy2) * rr;
      z = czz + ez * tt * L + (Math.cos(ang) * uz + Math.sin(ang) * vz2) * rr;
      cor = 6;
    } else if (q < .91) {                // complexo de Golgi, folhas empilhadas
      const k = Math.floor(R() * 5);
      const a = -.9 + R() * 1.9;
      const rr = .30 + k * .038;
      const bx = -.07, by = -.34, bz = .12;
      x = bx + Math.cos(a) * rr;
      y = by + Math.sin(a) * rr * .42 + k * .012;
      z = bz + (R() - .5) * .14;
      cor = 8;
    } else if (q < .97) {                // retículo
      const k = Math.floor(R() * NT) * 5;
      const t = R() * 6.283;
      const a = tubo[k] + t, b = tubo[k + 1] + Math.sin(t * tubo[k + 3]) * .5;
      const r = tubo[k + 2] + Math.sin(t * tubo[k + 4]) * .07;
      x = Math.cos(a) * Math.sin(b) * r + NC[0] * .5;
      y = Math.cos(b) * r + NC[1] * .5;
      z = Math.sin(a) * Math.sin(b) * r + NC[2] * .5;
      cor = 4;
    } else {                             // vesículas
      const k = Math.floor(R() * NV) * 4;
      const d = dirAleatoria(), r = Math.cbrt(R()) * ves[k + 3];
      x = ves[k] + d[0] * r; y = ves[k + 1] + d[1] * r; z = ves[k + 2] + d[2] * r;
      cor = 9;
    }
    f.p[i * 3] = x * 1.12; f.p[i * 3 + 1] = y * 1.12; f.p[i * 3 + 2] = z * 1.12;
    f.c[i] = cor;
  }
  return f;
}

/** Atrator de Lorenz: o espaço onde o modelo procura. Várias trajetórias dão corpo à borboleta. */
export function atrator(n: number): Forma {
  const f = nova(n);
  const NT = 52, passos = Math.ceil(n / NT);
  const sig = 10, rho = 28, bet = 8 / 3, h = .0042;
  const bruto = new Float32Array(n * 3);
  let k = 0;
  for (let t = 0; t < NT && k < n; t++) {
    let x = .1 + (R() - .5) * 3, y = (R() - .5) * 3, z = 20 + (R() - .5) * 10;
    for (let i = 0; i < 1100; i++) {
      const dx = sig * (y - x), dy = x * (rho - z) - y, dz = x * y - bet * z;
      x += dx * h; y += dy * h; z += dz * h;
    }
    for (let i = 0; i < passos && k < n; i++) {
      const dx = sig * (y - x), dy = x * (rho - z) - y, dz = x * y - bet * z;
      x += dx * h; y += dy * h; z += dz * h;
      bruto[k * 3] = x; bruto[k * 3 + 1] = z; bruto[k * 3 + 2] = y;
      k++;
    }
  }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < n; i++) {
    x0 = Math.min(x0, bruto[i * 3]); x1 = Math.max(x1, bruto[i * 3]);
    y0 = Math.min(y0, bruto[i * 3 + 1]); y1 = Math.max(y1, bruto[i * 3 + 1]);
    z0 = Math.min(z0, bruto[i * 3 + 2]); z1 = Math.max(z1, bruto[i * 3 + 2]);
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  const esc = Math.min(2.85 / (x1 - x0), 2.35 / (y1 - y0), 1.9 / (z1 - z0));
  (f as any).lorenz = [cx, cy, cz, esc];
  for (let i = 0; i < n; i++) {
    f.p[i * 3] = (bruto[i * 3] - cx) * esc + gauss() * .006;
    f.p[i * 3 + 1] = (bruto[i * 3 + 1] - cy) * esc + gauss() * .006;
    f.p[i * 3 + 2] = (bruto[i * 3 + 2] - cz) * esc + gauss() * .006;
    f.c[i] = R() < .09 ? 1 + Math.floor(R() * 4) : 0;
  }
  return f;
}

/** O próprio modelo: quatro camadas de fichas com as ligações de atenção entre elas. */
export function transformador(n: number): Forma {
  const f = nova(n);
  const T = 13, L = 4, HZ = 3;
  const nx = (i: number): number => (i / (T - 1) - .5) * 2.3;
  const ny = (l: number): number => (l / (L - 1) - .5) * 1.34 + .22;
  const nz = (hh: number): number => (hh / (HZ - 1) - .5) * .66;
  for (let i = 0; i < n; i++) {
    const q = R();
    let x: number, y: number, z: number, cor = 0;
    if (q < .34) {
      const ti = (R() * T) | 0, li = (R() * L) | 0, hi = (R() * HZ) | 0;
      const d = dirAleatoria(), r = Math.cbrt(R()) * .046;
      x = nx(ti) + d[0] * r; y = ny(li) + d[1] * r; z = nz(hi) + d[2] * r;
      cor = R() < .3 ? 2 : 0;
    } else if (q < .90) {
      const li = (R() * (L - 1)) | 0;
      const a = (R() * T) | 0;
      let b = a + Math.round(gauss() * 3.2);
      b = Math.max(0, Math.min(T - 1, b));
      const ha = (R() * HZ) | 0, hb = (R() * HZ) | 0;
      const t = R();
      const ax = nx(a), ay = ny(li), az = nz(ha);
      const bx = nx(b), by = ny(li + 1), bz = nz(hb);
      x = ax + (bx - ax) * t + gauss() * .0035;
      y = ay + (by - ay) * t + gauss() * .0035;
      z = az + (bz - az) * t + gauss() * .0035;
      cor = 0;
    } else {
      const ti = (R() * T) | 0;
      const t = R();
      x = nx(ti) + gauss() * .01;
      y = -.92 + t * (ny(0) + .92);
      z = gauss() * .03;
      cor = 4;
    }
    f.p[i * 3] = x * .84; f.p[i * 3 + 1] = y * .84; f.p[i * 3 + 2] = z * .84;
    f.c[i] = cor;
  }
  return f;
}
