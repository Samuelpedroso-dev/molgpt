// Vias de seletividade. No centro ficam as moléculas da sessão, na roda ficam as
// 442 quinases do painel Davis, agrupadas por família. Cada fibra é uma afinidade
// prevista pelo modelo, e corre pelo nó da família em vez de ir em linha reta,
// que é o agrupamento hierárquico de arestas.

export interface Pos { x: number; y: number }
export interface MolVia { id: string; rot: string; cor: string; idx: number; perfil: Float32Array }
export interface RealVia { id: string; rot: string; cor: string; de: string; forca: number }

const FAMILIAS: [string, RegExp][] = [
  ["TK", /^(ABL|SRC|EGFR|ERBB|HER|KIT|PDGFR|KDR|VEGFR|FLT|JAK|TYK|FGFR|INSR|IGF1R|MET|RON|ALK|LTK|RET|ROS|LCK|FYN|YES|HCK|LYN|BLK|FGR|FRK|SYK|ZAP70|BTK|BMX|ITK|TEC|TXK|CSF1R|AXL|MERTK|TYRO3|EPH|DDR|MUSK|NTRK|TRK|PTK|TNK|FES|FER|ABL2|CSK|MATK)/i],
  ["CMGC", /^(CDK|CDKL|MAPK|ERK|JNK|p38|PRKX|GSK3|CLK|DYRK|HIPK|SRPK|CK2|CSNK2|MAK|ICK|MOK)/i],
  ["AGC", /^(AKT|PKA|PRKA|PKC|PRKC|ROCK|RPS6K|S6K|SGK|PDPK|PKN|MAST|GRK|LATS|NDR|STK38|CIT|DMPK|MRCK|CDC42BP)/i],
  ["CAMK", /^(CAMK|DAPK|MARK|PIM|CHEK|CHK|MELK|SNF1|AMPK|PRKAA|BRSK|NUAK|QIK|QSK|SIK|MYLK|PHK|TSSK|DCAMKL|STK17|PASK|TRIO|OBSCN|SPEG|CASK|PSKH|STK33)/i],
  ["STE", /^(MAP2K|MEK|MAP3K|MAP4K|PAK|STK(3|4|24|25|26)|MST|SLK|LOK|TAO|OXSR|STLK|YSK|HGK|KHS|MINK|TNIK|NIK|GCK|ASK|COT|MOS)/i],
  ["TKL", /^(RAF|BRAF|ARAF|RIPK|IRAK|LRRK|LIMK|TESK|ACVR|BMPR|TGFBR|ALK[0-9]|MLK|ZAK|ILK|ANKK)/i],
  ["CK1", /^(CSNK1|CK1|TTBK|VRK)/i],
  ["atypical", /^(MTOR|FRAP|PI(3|4)K|PIK3|ATM|ATR|DNAPK|PRKDC|SMG1|TRRAP|ABC1|ADCK|RIO|BCKDK|PDK[0-9]|TAF|CHUK|IKB|IKK)/i],
];
export function familiaDe(nome: string): string {
  const base = nome.replace(/\(.*$/, "").replace(/[-,].*$/, "").trim();
  for (const [f, re] of FAMILIAS) if (re.test(base)) return f;
  return "other";
}
const familia = familiaDe;

function catmull(ps: Pos[], n: number): Pos[] {
  const ext = [ps[0], ...ps, ps[ps.length - 1]];
  const saida: Pos[] = [];
  for (let s = 0; s < n; s++) {
    const u = s / (n - 1) * (ext.length - 3);
    const i = Math.min(ext.length - 4, Math.floor(u));
    const t = u - i;
    const p0 = ext[i], p1 = ext[i + 1], p2 = ext[i + 2], p3 = ext[i + 3];
    const t2 = t * t, t3 = t2 * t;
    saida.push({
      x: .5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      y: .5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    });
  }
  return saida;
}

export interface Alvo { nome: string; fam: string; ang: number; p: Pos }

export class Vias {
  private kin: Alvo[] = [];
  private fams = new Map<string, Pos>();
  private mols: MolVia[] = [];
  private reais: RealVia[] = [];
  private posMol = new Map<string, Pos>();
  private posReal = new Map<string, Pos>();
  private fibras: { pts: Float32Array; cor: string; a: number; w: number }[] = [];
  private centro: Pos = { x: 0, y: 0 };
  private raio = 1;
  private nomes: string[] = [];

  kinome(nomes: string[]): void {
    this.nomes = nomes;
    this.kin = nomes.map(n => ({ nome: n, fam: familia(n), ang: 0, p: { x: 0, y: 0 } }));
    const ordem = ["TK", "TKL", "STE", "CMGC", "AGC", "CAMK", "CK1", "atypical", "other"];
    this.kin.sort((a, b) => (ordem.indexOf(a.fam) - ordem.indexOf(b.fam)) || a.nome.localeCompare(b.nome));
  }
  definir(mols: MolVia[], reais: RealVia[]): void { this.mols = mols; this.reais = reais; }
  get vazio(): boolean { return !this.mols.length; }

  dispor(W: number, H: number): void {
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * .40;
    this.centro = { x: cx, y: cy }; this.raio = R;
    const n = this.kin.length;
    if (!n) return;
    // folga entre famílias
    const fams = [...new Set(this.kin.map(k => k.fam))];
    const total = n + fams.length * 5;
    let passo = 0, atual = "";
    const soma = new Map<string, { s: number; c: number }>();
    for (const k of this.kin) {
      if (k.fam !== atual) { atual = k.fam; passo += 5; }
      const ang = (passo / total) * Math.PI * 2 - Math.PI / 2;
      k.ang = ang;
      k.p = { x: cx + Math.cos(ang) * R, y: cy + Math.sin(ang) * R };
      const acc = soma.get(k.fam) || { s: 0, c: 0 };
      acc.s += ang; acc.c++; soma.set(k.fam, acc);
      passo++;
    }
    this.fams.clear();
    for (const [f, a] of soma) {
      const m = a.s / a.c;
      this.fams.set(f, { x: cx + Math.cos(m) * R * .54, y: cy + Math.sin(m) * R * .54 });
    }
    // moléculas num anel pequeno no meio
    this.posMol.clear();
    this.mols.forEach((m, i) => {
      const a = this.mols.length === 1 ? 0 : (i / this.mols.length) * Math.PI * 2;
      const rr = this.mols.length === 1 ? 0 : R * .12;
      this.posMol.set(m.id, { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr });
    });
    // moléculas reais do ChEMBL, logo fora da roda
    this.posReal.clear();
    this.reais.forEach((r, i) => {
      const a = (i / Math.max(1, this.reais.length)) * Math.PI * 2 - Math.PI / 2 + .22;
      this.posReal.set(r.id, { x: cx + Math.cos(a) * R * 1.17, y: cy + Math.sin(a) * R * 1.17 });
    });
    this.tecer();
  }

  private tecer(): void {
    this.fibras = [];
    const AM = 26;
    for (const m of this.mols) {
      const pm = this.posMol.get(m.id)!;
      const perf = m.perfil;
      if (!perf || !perf.length) continue;
      let lo = Infinity, hi = -Infinity;
      for (const v of perf) { if (v < lo) lo = v; if (v > hi) hi = v; }
      const faixa = Math.max(1e-6, hi - lo);
      for (let i = 0; i < this.kin.length; i++) {
        const k = this.kin[i];
        const v = (perf[i] - lo) / faixa;
        if (v < .12) continue;
        const pf = this.fams.get(k.fam)!;
        const pts = catmull([pm, this.centro, pf, k.p], AM);
        const flat = new Float32Array(AM * 2);
        for (let q = 0; q < AM; q++) {
          const u = q / (AM - 1), env = Math.sin(Math.PI * u);
          const w = Math.sin(u * 9 + i * .7) * env * 2.2;
          flat[q * 2] = pts[q].x + w;
          flat[q * 2 + 1] = pts[q].y + w * .5;
        }
        this.fibras.push({ pts: flat, cor: m.cor, a: .035 + v * v * .5, w: .45 + v * 1.1 });
      }
    }
    for (const r of this.reais) {
      const pr = this.posReal.get(r.id)!, pm = this.posMol.get(r.de);
      if (!pm) continue;
      const pts = catmull([pm, { x: (pm.x + pr.x) / 2, y: (pm.y + pr.y) / 2 }, pr], AM);
      const flat = new Float32Array(AM * 2);
      for (let q = 0; q < AM; q++) { flat[q * 2] = pts[q].x; flat[q * 2 + 1] = pts[q].y; }
      this.fibras.push({ pts: flat, cor: r.cor, a: .3 + r.forca * .45, w: 1.1 });
    }
  }

  desenhar(c: CanvasRenderingContext2D, W: number, H: number, t: number, aceso: number): void {
    c.clearRect(0, 0, W, H);
    if (!this.mols.length) return;
    const pulso = .85 + .15 * Math.sin(t * .0008);
    c.save();
    c.translate(this.centro.x, this.centro.y);
    c.rotate(Math.sin(t * .00006) * .09);
    c.translate(-this.centro.x, -this.centro.y);
    for (const f of this.fibras) {
      c.beginPath();
      c.moveTo(f.pts[0], f.pts[1]);
      for (let q = 1; q < f.pts.length / 2; q++) c.lineTo(f.pts[q * 2], f.pts[q * 2 + 1]);
      c.strokeStyle = f.cor; c.globalAlpha = f.a * pulso; c.lineWidth = f.w;
      c.stroke();
    }
    // quinases
    c.globalAlpha = 1;
    for (let i = 0; i < this.kin.length; i++) {
      const k = this.kin[i];
      const on = i === aceso;
      c.beginPath(); c.arc(k.p.x, k.p.y, on ? 3.4 : 1.25, 0, 6.2832);
      c.fillStyle = on ? "#fff" : "#6f7682"; c.globalAlpha = on ? 1 : .6; c.fill();
    }
    // moléculas no meio
    for (const m of this.mols) {
      const p = this.posMol.get(m.id)!;
      c.beginPath(); c.arc(p.x, p.y, 4.4, 0, 6.2832);
      c.fillStyle = m.cor; c.globalAlpha = 1; c.fill();
    }
    // moléculas reais
    c.font = "9px ui-monospace, SFMono-Regular, Menlo, monospace";
    c.textBaseline = "middle";
    for (const r of this.reais) {
      const p = this.posReal.get(r.id)!;
      c.beginPath(); c.arc(p.x, p.y, 2.6, 0, 6.2832);
      c.fillStyle = "#e9ecf2"; c.globalAlpha = .9; c.fill();
      const lado = p.x > this.centro.x ? 1 : -1;
      c.textAlign = lado > 0 ? "left" : "right";
      c.globalAlpha = .65; c.fillStyle = "#c9ced8";
      c.fillText(r.rot, p.x + lado * 7, p.y);
    }
    c.restore();
    // rótulos das famílias, fora do giro
    c.textAlign = "center"; c.globalAlpha = .5; c.fillStyle = "#aeb4c0";
    for (const [f, p] of this.fams) {
      const dx = p.x - this.centro.x, dy = p.y - this.centro.y;
      const d = Math.hypot(dx, dy) || 1;
      c.fillText(f, this.centro.x + dx / d * this.raio * .76, this.centro.y + dy / d * this.raio * .76);
    }
    if (aceso >= 0 && aceso < this.kin.length) {
      const k = this.kin[aceso];
      const lado = k.p.x > this.centro.x ? 1 : -1;
      c.textAlign = lado > 0 ? "left" : "right";
      c.globalAlpha = 1; c.fillStyle = "#fff";
      c.fillText(k.nome, k.p.x + lado * 8, k.p.y);
    }
    c.globalAlpha = 1; c.textAlign = "left";
  }

  achar(x: number, y: number): number {
    let melhor = -1, md = 11 * 11;
    for (let i = 0; i < this.kin.length; i++) {
      const p = this.kin[i].p;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < md) { md = d; melhor = i; }
    }
    return melhor;
  }
  nomeDe(i: number): string { return this.nomes[this.kin[i]?.nome ? this.nomes.indexOf(this.kin[i].nome) : 0] || ""; }
  kinNome(i: number): string { return this.kin[i]?.nome || ""; }
  indiceOriginal(i: number): number { return this.nomes.indexOf(this.kin[i]?.nome || ""); }
}
