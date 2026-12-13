// Estrutura da proteína a partir de um arquivo PDB, e o bolso de ligação.
// O bolso é o conjunto de resíduos a até 4,5 angstroms de um ligante cristalizado.
// Isso é o local real onde uma molécula conhecida se liga, não uma previsão do Synthra.

export interface Res { x: number; y: number; z: number; num: number; nome: string; cadeia: string; bolso: boolean }
export type V3 = [number, number, number];
export interface Estrutura {
  id: string; titulo: string; res: Res[]; bolso: Res[];
  ligante: { nome: string; atomos: { x: number; y: number; z: number }[] } | null;
  centro: V3; raio: number; eixos: { u: V3; v: V3; n: V3 } | null; centroBolso: V3;
}

const NAO_LIGANTE = new Set(["HOH", "WAT", "DOD", "SO4", "PO4", "GOL", "EDO", "PEG", "DMS", "ACT", "CL", "NA", "MG", "ZN", "K", "CA", "MN", "FMT", "TRS", "MPD", "BME", "IOD", "NO3", "EPE", "PGE", "PG4", "1PE", "SEP", "TPO", "PTR", "MSE"]);

interface Atomo { nome: string; res: string; cadeia: string; num: number; x: number; y: number; z: number; het: boolean }

function analisa(txt: string): { atomos: Atomo[]; titulo: string } {
  const atomos: Atomo[] = [];
  let titulo = "";
  for (const l of txt.split("\n")) {
    if (l.startsWith("ENDMDL")) break;
    if (!titulo && l.startsWith("COMPND") && l.includes("MOLECULE:")) titulo = l.split("MOLECULE:")[1].replace(/;/g, "").trim();
    const atom = l.startsWith("ATOM  "), het = l.startsWith("HETATM");
    if (!atom && !het) continue;
    const alt = l[16];
    if (alt !== " " && alt !== "A") continue;
    const x = parseFloat(l.slice(30, 38)), y = parseFloat(l.slice(38, 46)), z = parseFloat(l.slice(46, 54));
    if (!isFinite(x) || !isFinite(y) || !isFinite(z)) continue;
    const el = (l.slice(76, 78).trim() || l.slice(12, 16).trim()[0] || "").toUpperCase();
    if (el === "H" || el === "D") continue;
    atomos.push({ nome: l.slice(12, 16).trim(), res: l.slice(17, 20).trim(), cadeia: l[21], num: parseInt(l.slice(22, 26), 10), x, y, z, het });
  }
  return { atomos, titulo };
}

function jacobi(m: number[][]): { val: number[]; vec: number[][] } {
  const a = m.map(r => r.slice());
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 40; it++) {
    let p = 0, q = 1, mx = 0;
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (Math.abs(a[i][j]) > mx) { mx = Math.abs(a[i][j]); p = i; q = j; }
    if (mx < 1e-10) break;
    const th = .5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]);
    const c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) {
      const akp = a[k][p], akq = a[k][q];
      a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq;
    }
    for (let k = 0; k < 3; k++) {
      const apk = a[p][k], aqk = a[q][k];
      a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk;
    }
    for (let k = 0; k < 3; k++) {
      const vkp = v[k][p], vkq = v[k][q];
      v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq;
    }
  }
  return { val: [a[0][0], a[1][1], a[2][2]], vec: [0, 1, 2].map(j => [v[0][j], v[1][j], v[2][j]]) };
}

export function eixosDe(pts: { x: number; y: number; z: number }[]): { c: V3; u: V3; v: V3; n: V3 } {
  const c: V3 = [0, 0, 0];
  for (const p of pts) { c[0] += p.x; c[1] += p.y; c[2] += p.z; }
  c[0] /= pts.length; c[1] /= pts.length; c[2] /= pts.length;
  const cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of pts) {
    const d = [p.x - c[0], p.y - c[1], p.z - c[2]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i][j] += d[i] * d[j];
  }
  const { val, vec } = jacobi(cov);
  const ord = [0, 1, 2].sort((a, b) => val[b] - val[a]);
  const u = vec[ord[0]] as V3, n = vec[ord[2]] as V3;
  const v: V3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  return { c, u, v, n };
}

export function construir(id: string, txt: string, dica?: string): Estrutura {
  const { atomos, titulo } = analisa(txt);
  const cas = atomos.filter(a => !a.het && a.nome === "CA");
  if (cas.length < 30) throw new Error("estrutura sem cadeia de proteína");
  const cont: Record<string, number> = {};
  for (const a of cas) cont[a.cadeia] = (cont[a.cadeia] || 0) + 1;
  const cadeia = Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0];

  // ligante, o grupo HETATM com mais átomos, ou o que a dica nomeia
  const grupos = new Map<string, Atomo[]>();
  for (const a of atomos) {
    if (!a.het || NAO_LIGANTE.has(a.res)) continue;
    const k = a.res + "|" + a.cadeia + "|" + a.num;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k)!.push(a);
  }
  let lig: Atomo[] | null = null;
  for (const [k, g] of grupos) {
    if (g.length < 8) continue;
    const ehDica = dica && k.startsWith(dica + "|");
    const mesmaCadeia = g[0].cadeia === cadeia;
    const pontua = (ehDica ? 1000 : 0) + (mesmaCadeia ? 100 : 0) + g.length;
    const atual = lig ? ((dica && lig[0].res === dica ? 1000 : 0) + (lig[0].cadeia === cadeia ? 100 : 0) + lig.length) : -1;
    if (pontua > atual) lig = g;
  }

  const prot = atomos.filter(a => !a.het && a.cadeia === cadeia);
  const noBolso = new Set<number>();
  if (lig) {
    for (const a of prot) {
      if (noBolso.has(a.num)) continue;
      for (const b of lig) {
        const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
        if (dx * dx + dy * dy + dz * dz <= 20.25) { noBolso.add(a.num); break; }
      }
    }
  }
  const res: Res[] = cas.filter(a => a.cadeia === cadeia).map(a => ({ x: a.x, y: a.y, z: a.z, num: a.num, nome: a.res, cadeia: a.cadeia, bolso: noBolso.has(a.num) }));
  const centro: V3 = [0, 0, 0];
  for (const r of res) { centro[0] += r.x; centro[1] += r.y; centro[2] += r.z; }
  centro[0] /= res.length; centro[1] /= res.length; centro[2] /= res.length;
  let raio = 1;
  for (const r of res) raio = Math.max(raio, Math.hypot(r.x - centro[0], r.y - centro[1], r.z - centro[2]));
  const bolso = res.filter(r => r.bolso);
  let eixos: Estrutura["eixos"] = null;
  let centroBolso: V3 = centro;
  const ligante = lig ? { nome: lig[0].res, atomos: lig.map(a => ({ x: a.x, y: a.y, z: a.z })) } : null;
  if (ligante) {
    const e = eixosDe(ligante.atomos);
    eixos = { u: e.u, v: e.v, n: e.n }; centroBolso = e.c;
  } else if (bolso.length > 3) {
    const e = eixosDe(bolso); eixos = { u: e.u, v: e.v, n: e.n }; centroBolso = e.c;
  }
  return { id, titulo: titulo || id, res, bolso, ligante, centro, raio, eixos, centroBolso };
}

const cache = new Map<string, Estrutura>();
export async function buscarEstrutura(id: string, dica?: string): Promise<Estrutura> {
  const c = cache.get(id);
  if (c) return c;
  const r = await fetch(`https://files.rcsb.org/download/${id}.pdb`);
  if (!r.ok) throw new Error("banco de estruturas respondeu " + r.status);
  const e = construir(id, await r.text(), dica);
  cache.set(id, e);
  return e;
}

/** Posiciona o desenho 2D da molécula no bolso. Pose ilustrativa, não é docking. */
export function poseIlustrativa(pos: { x: number; y: number }[], bonds: { a: number; b: number }[], est: Estrutura): V3[] | null {
  if (!est.eixos || !pos.length) return null;
  const cx = pos.reduce((s, p) => s + p.x, 0) / pos.length, cy = pos.reduce((s, p) => s + p.y, 0) / pos.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const p of pos) { const dx = p.x - cx, dy = p.y - cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const ang = .5 * Math.atan2(2 * sxy, sxx - syy);
  const ca = Math.cos(-ang), sa = Math.sin(-ang);
  const comp = bonds.map(b => Math.hypot(pos[b.a].x - pos[b.b].x, pos[b.a].y - pos[b.b].y)).sort((a, b) => a - b);
  const med = comp.length ? comp[Math.floor(comp.length / 2)] : 1;
  const k = 1.45 / Math.max(1e-6, med);
  const { u, v } = est.eixos, c = est.centroBolso;
  return pos.map(p => {
    const dx = p.x - cx, dy = p.y - cy;
    const X = (dx * ca - dy * sa) * k, Y = (dx * sa + dy * ca) * k;
    return [c[0] + X * u[0] + Y * v[0], c[1] + X * u[1] + Y * v[1], c[2] + X * u[2] + Y * v[2]] as V3;
  });
}
