// Arruma o desenho 2D que sai do layout do motor: comprimento de ligação igual,
// ângulos abertos, anéis fundidos montados por reflexão de aresta e sem ligação cruzada.
export interface Pt { x: number; y: number }
export interface Lig { a: number; b: number; o?: number }

function aneisDe(nAt: number, bonds: Lig[]): number[][] {
  const adj: [number, number][][] = Array.from({ length: nAt }, () => [] as [number, number][]);
  bonds.forEach((b, i) => { adj[b.a].push([b.b, i]); adj[b.b].push([b.a, i]); });
  const vistos = new Set<string>(), lista: number[][] = [];
  for (let i = 0; i < bonds.length; i++) {
    const { a, b } = bonds[i];
    const prev = new Array(nAt).fill(-1);
    prev[a] = a; const fila = [a]; let ok = false;
    for (let h = 0; h < fila.length && !ok; h++) {
      for (const [v, bi] of adj[fila[h]]) {
        if (bi === i || prev[v] !== -1) continue;
        prev[v] = fila[h]; fila.push(v);
        if (v === b) { ok = true; break; }
      }
    }
    if (prev[b] === -1) continue;
    const ciclo: number[] = []; let u = b;
    while (u !== a) { ciclo.push(u); u = prev[u]; }
    ciclo.push(a);
    if (ciclo.length < 3 || ciclo.length > 7) continue;
    const ch = [...ciclo].sort((x, y) => x - y).join(",");
    if (vistos.has(ch)) continue;
    vistos.add(ch); lista.push(ciclo);
  }
  return lista;
}

export function relaxar(P: Pt[], bonds: Lig[], nAt: number, passos = 1500): Pt[] {
  const comp = bonds.map(b => Math.hypot(P[b.a].x - P[b.b].x, P[b.a].y - P[b.b].y)).sort((x, y) => x - y);
  const L = comp[comp.length >> 1] || 1;
  const adj: number[][] = Array.from({ length: nAt }, () => []);
  const lig = new Set<number>();
  for (const b of bonds) { lig.add(b.a * 4096 + b.b); lig.add(b.b * 4096 + b.a); adj[b.a].push(b.b); adj[b.b].push(b.a); }
  const um3 = new Set<number>();
  for (let a = 0; a < nAt; a++)
    for (const u of adj[a]) for (const v of adj[a]) if (u !== v) { um3.add(u * 4096 + v); }
  const an = aneisDe(nAt, bonds);
  const sis = sistemas(an, nAt).map(g => idealSistema(g, L));
  const presoA = new Map<number, Pt>();   // atomo -> posicao rigida desejada
  const A13 = L * 1.70, REP = L * 1.45;
  const fx = new Float64Array(nAt), fy = new Float64Array(nAt);
  const PASSOS = passos;
  for (let passo = 0; passo < PASSOS; passo++) {
    fx.fill(0); fy.fill(0);
    const sep = (i: number, j: number, alvo: number, k: number, so_perto: boolean): void => {
      let dx = P[j].x - P[i].x, dy = P[j].y - P[i].y;
      let d = Math.hypot(dx, dy);
      if (d < 1e-4) { dx = (Math.random() - .5); dy = (Math.random() - .5); d = Math.hypot(dx, dy) || 1; }
      if (so_perto && d >= alvo) return;
      const g = k * (d - alvo) / d;
      fx[i] += dx * g; fy[i] += dy * g;
      fx[j] -= dx * g; fy[j] -= dy * g;
    };
    for (const b of bonds) sep(b.a, b.b, L, 1.0, false);
    for (const ch of um3) {
      const u = (ch / 4096) | 0, v = ch % 4096;
      if (u < v) sep(u, v, A13, .35, true);
    }
    for (let i = 0; i < nAt; i++) for (let j = i + 1; j < nAt; j++) {
      if (lig.has(i * 4096 + j) || um3.has(i * 4096 + j)) continue;
      sep(i, j, REP, .5, true);
    }
    const peso = passo < 180 ? .25 + passo / 180 * 1.9 : 2.6;
    if (passo % 30 === 0) {
      presoA.clear();
      for (const ideal of sis) {
        const fora = encaixar(ideal, P);
        for (const [k, v] of fora) presoA.set(k, v);
      }
    }
    for (const [k, v] of presoA) {
      fx[k] += (v.x - P[k].x) * peso;
      fy[k] += (v.y - P[k].y) * peso;
    }
    // desembaraça ligações que se cruzam, empurrando os meios para longe
    if (passo > 150) {
      const sg = (q: Pt, r: Pt, t: Pt): number => Math.sign((r.x - q.x) * (t.y - q.y) - (r.y - q.y) * (t.x - q.x));
      for (let i = 0; i < bonds.length; i++) for (let j = i + 1; j < bonds.length; j++) {
        const A = bonds[i], B = bonds[j];
        if (A.a === B.a || A.a === B.b || A.b === B.a || A.b === B.b) continue;
        const p1 = P[A.a], p2 = P[A.b], p3 = P[B.a], p4 = P[B.b];
        const d1 = sg(p1, p2, p3), d2 = sg(p1, p2, p4), d3 = sg(p3, p4, p1), d4 = sg(p3, p4, p2);
        if (!(d1 !== d2 && d3 !== d4 && d1 && d2 && d3 && d4)) continue;
        let mx = (p1.x + p2.x) / 2 - (p3.x + p4.x) / 2;
        let my = (p1.y + p2.y) / 2 - (p3.y + p4.y) / 2;
        const mn = Math.hypot(mx, my);
        if (mn < 1e-4) { mx = Math.random() - .5; my = Math.random() - .5; }
        else { mx /= mn; my /= mn; }
        const k = L * .40 * Math.min(1, (passo - 150) / 500);
        fx[A.a] += mx * k; fy[A.a] += my * k;
        fx[A.b] += mx * k; fy[A.b] += my * k;
        fx[B.a] -= mx * k; fy[B.a] -= my * k;
        fx[B.b] -= mx * k; fy[B.b] -= my * k;
      }
    }

    const MAXF = L * .9, h = .085;
    for (let i = 0; i < nAt; i++) {
      let gx = fx[i], gy = fy[i];
      const g = Math.hypot(gx, gy);
      if (!isFinite(g)) continue;
      if (g > MAXF) { gx *= MAXF / g; gy *= MAXF / g; }
      P[i].x += gx * h; P[i].y += gy * h;
    }
  }
  return P;
}


/** Agrupa anéis que dividem ligação e monta a geometria por reflexão de aresta. */
function sistemas(an: number[][], _nAt: number): number[][][] {
  const pai = Array.from({ length: an.length }, (_, i) => i);
  const acha = (i: number): number => pai[i] === i ? i : (pai[i] = acha(pai[i]));
  for (let i = 0; i < an.length; i++) for (let j = i + 1; j < an.length; j++) {
    const comum = an[i].filter(k => an[j].includes(k));
    if (comum.length >= 2) pai[acha(i)] = acha(j);
  }
  const grupos = new Map<number, number[][]>();
  for (let i = 0; i < an.length; i++) {
    const r = acha(i);
    if (!grupos.has(r)) grupos.set(r, []);
    grupos.get(r)!.push(an[i]);
  }
  return [...grupos.values()];
}

function idealSistema(grupo: number[][], L: number): Map<number, Pt> {
  const ideal = new Map<number, Pt>();
  const postos: number[][] = [];
  const r0 = grupo[0], m0 = r0.length, R0 = L / (2 * Math.sin(Math.PI / m0));
  for (let q = 0; q < m0; q++) {
    const a = q * 2 * Math.PI / m0;
    ideal.set(r0[q], { x: Math.cos(a) * R0, y: Math.sin(a) * R0 });
  }
  postos.push(r0);
  const faltam = grupo.slice(1);
  let voltas = 0;
  while (faltam.length && voltas++ < 60) {
    for (let i = 0; i < faltam.length; i++) {
      const r = faltam[i], m = r.length;
      // procura dois vizinhos no anel que ja estao postos
      let ia = -1;
      for (let q = 0; q < m; q++) {
        const a = r[q], b = r[(q + 1) % m];
        if (ideal.has(a) && ideal.has(b)) { ia = q; break; }
      }
      if (ia < 0) continue;
      const A = ideal.get(r[ia])!, B = ideal.get(r[(ia + 1) % m])!;
      const Rr = L / (2 * Math.sin(Math.PI / m));
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
      let ex = B.x - A.x, ey = B.y - A.y;
      const en = Math.hypot(ex, ey) || 1; ex /= en; ey /= en;
      const h = Math.sqrt(Math.max(0, Rr * Rr - (en / 2) ** 2));
      // o centro vai do lado oposto ao resto do sistema
      let sx = 0, sy = 0, c = 0;
      for (const [, p] of ideal) { sx += p.x; sy += p.y; c++; }
      sx /= c; sy /= c;
      const nx1 = -ey, ny1 = ex;
      const lado = ((mx + nx1 * h - sx) ** 2 + (my + ny1 * h - sy) ** 2) >
        ((mx - nx1 * h - sx) ** 2 + (my - ny1 * h - sy) ** 2) ? 1 : -1;
      const C = { x: mx + nx1 * h * lado, y: my + ny1 * h * lado };
      const angA = Math.atan2(A.y - C.y, A.x - C.x);
      const angB = Math.atan2(B.y - C.y, B.x - C.x);
      let dif = angB - angA;
      while (dif > Math.PI) dif -= 2 * Math.PI;
      while (dif < -Math.PI) dif += 2 * Math.PI;
      const dir = dif > 0 ? 1 : -1;
      for (let q = 0; q < m; q++) {
        const k = r[(ia + q) % m];
        if (ideal.has(k)) continue;
        const a = angA + dir * q * 2 * Math.PI / m;
        ideal.set(k, { x: C.x + Math.cos(a) * Rr, y: C.y + Math.sin(a) * Rr });
      }
      postos.push(r);
      faltam.splice(i, 1); i--;
    }
  }
  return ideal;
}

/** Encaixa o sistema rígido sobre onde ele já está, girando e transladando. */
function encaixar(ideal: Map<number, Pt>, P: Pt[]): Map<number, Pt> {
  const ks = [...ideal.keys()];
  let qx = 0, qy = 0, px = 0, py = 0;
  for (const k of ks) { const q = ideal.get(k)!; qx += q.x; qy += q.y; px += P[k].x; py += P[k].y; }
  const n = ks.length; qx /= n; qy /= n; px /= n; py /= n;
  let num = 0, den = 0;
  for (const k of ks) {
    const q = ideal.get(k)!, a = q.x - qx, b = q.y - qy;
    const c = P[k].x - px, d = P[k].y - py;
    num += a * d - b * c; den += a * c + b * d;
  }
  const th = Math.atan2(num, den), ct = Math.cos(th), st = Math.sin(th);
  const fora = new Map<number, Pt>();
  for (const k of ks) {
    const q = ideal.get(k)!, a = q.x - qx, b = q.y - qy;
    fora.set(k, { x: px + a * ct - b * st, y: py + a * st + b * ct });
  }
  return fora;
}

