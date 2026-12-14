// Onde a molécula age, do corpo até a célula.
// Três níveis: silhueta com os tecidos onde o alvo é relevante, um trecho de via
// povoado de células, e uma célula com a quinase e o acoplamento.
// Os modos de ligação são os descritos na literatura de inibidores de quinase.
// Nada aqui é previsão do modelo, é ilustração do modo que você escolher.

export type Modo = "I" | "II" | "III" | "IV" | "V" | "VI";

export const MODOS: { id: Modo; nome: string; linha: string }[] = [
  { id: "I", nome: "Type I", linha: "ATP pocket, active kinase, DFG in" },
  { id: "II", nome: "Type II", linha: "ATP pocket plus the back pocket that opens when DFG flips out" },
  { id: "III", nome: "Type III", linha: "allosteric pocket next to the ATP site, ATP site left free" },
  { id: "IV", nome: "Type IV", linha: "allosteric site far from the ATP pocket" },
  { id: "V", nome: "Type V", linha: "bivalent, two arms on two regions of the kinase" },
  { id: "VI", nome: "Type VI", linha: "covalent, a bond forms with a cysteine" },
];

export interface Tecido { nome: string; x: number; y: number; r: number }
export interface MolDes {
  atoms: { el: string }[];
  bonds: { a: number; b: number; o?: number }[];
  pos: { x: number; y: number }[];
}

/** Tecidos onde cada alvo importa. Fato de bula, não saída do modelo. */
export const TECIDOS: Record<string, Tecido[]> = {
  ABL1: [{ nome: "bone marrow", x: .5, y: .605, r: .062 }, { nome: "sternum", x: .5, y: .375, r: .042 }],
  EGFR: [{ nome: "lung", x: .415, y: .345, r: .055 }, { nome: "lung", x: .585, y: .345, r: .055 }, { nome: "skin", x: .5, y: .52, r: .038 }],
  BRAF: [{ nome: "skin", x: .63, y: .44, r: .045 }, { nome: "thyroid", x: .5, y: .215, r: .032 }],
  MAPK14: [{ nome: "joints", x: .435, y: .78, r: .04 }, { nome: "joints", x: .565, y: .78, r: .04 }, { nome: "immune", x: .5, y: .5, r: .04 }],
  CDK2: [{ nome: "proliferating tissue", x: .5, y: .48, r: .058 }],
  KDR: [{ nome: "endothelium", x: .5, y: .42, r: .05 }, { nome: "endothelium", x: .46, y: .68, r: .04 }],
};

const suave = (u: number): number => u * u * (3 - 2 * u);
const mist = (a: number, b: number, t: number): number => a + (b - a) * t;

export class Corpo {
  alvo = "ABL1";
  modo: Modo = "I";
  mol: MolDes | null = null;
  zoom = 0;          // alvo do nível, 0 corpo, 1 via, 2 célula
  z = 0;             // valor suavizado
  private fase = 0;  // ciclo do acoplamento

  passo(dt: number): void {
    this.z += (this.zoom - this.z) * Math.min(1, dt * 3.2);
    this.fase = (this.fase + dt / 7) % 1;
  }

  desenhar(c: CanvasRenderingContext2D, W: number, H: number, t: number): void {
    c.clearRect(0, 0, W, H);
    const z = this.z;
    const aCorpo = Math.max(0, 1 - z);
    const aVia = Math.max(0, 1 - Math.abs(z - 1));
    const aCel = Math.max(0, z - 1);
    if (aCorpo > .01) { c.save(); c.globalAlpha = aCorpo; this.corpo(c, W, H, t, z); c.restore(); }
    if (aVia > .01) { c.save(); c.globalAlpha = aVia; this.via(c, W, H, t, z); c.restore(); }
    if (aCel > .01) { c.save(); c.globalAlpha = aCel; this.celula(c, W, H, t); c.restore(); }
  }

  /** Nível 0: silhueta e os tecidos. */
  private corpo(c: CanvasRenderingContext2D, W: number, H: number, t: number, z: number): void {
    const esc = Math.min(W / 1.1, H / 1.08) * (1 + z * 1.4);
    const cx = W / 2, cy = H / 2;
    const X = (u: number): number => cx + (u - .5) * esc * .62;
    const Y = (v: number): number => cy + (v - .5) * esc;
    c.lineWidth = 1;
    c.strokeStyle = "rgba(233,236,242,.3)";
    const p = new Path2D();
    p.moveTo(X(.5), Y(.055));
    p.bezierCurveTo(X(.565), Y(.06), X(.572), Y(.13), X(.53), Y(.158));
    p.lineTo(X(.535), Y(.195));
    p.bezierCurveTo(X(.66), Y(.215), X(.705), Y(.265), X(.715), Y(.35));
    p.bezierCurveTo(X(.735), Y(.44), X(.75), Y(.5), X(.745), Y(.545));
    p.lineTo(X(.70), Y(.55));
    p.bezierCurveTo(X(.695), Y(.49), X(.675), Y(.43), X(.665), Y(.40));
    p.bezierCurveTo(X(.655), Y(.50), X(.655), Y(.56), X(.645), Y(.615));
    p.bezierCurveTo(X(.64), Y(.70), X(.615), Y(.80), X(.60), Y(.93));
    p.lineTo(X(.535), Y(.935));
    p.bezierCurveTo(X(.528), Y(.82), X(.515), Y(.72), X(.5), Y(.655));
    p.bezierCurveTo(X(.485), Y(.72), X(.472), Y(.82), X(.465), Y(.935));
    p.lineTo(X(.40), Y(.93));
    p.bezierCurveTo(X(.385), Y(.80), X(.36), Y(.70), X(.355), Y(.615));
    p.bezierCurveTo(X(.345), Y(.56), X(.345), Y(.50), X(.335), Y(.40));
    p.bezierCurveTo(X(.325), Y(.43), X(.305), Y(.49), X(.30), Y(.55));
    p.lineTo(X(.255), Y(.545));
    p.bezierCurveTo(X(.25), Y(.5), X(.265), Y(.44), X(.285), Y(.35));
    p.bezierCurveTo(X(.295), Y(.265), X(.34), Y(.215), X(.465), Y(.195));
    p.lineTo(X(.47), Y(.158));
    p.bezierCurveTo(X(.428), Y(.13), X(.435), Y(.06), X(.5), Y(.055));
    p.closePath();
    c.stroke(p);
    c.fillStyle = "rgba(233,236,242,.025)";
    c.fill(p);

    const tecs = TECIDOS[this.alvo] || TECIDOS.ABL1;
    // vias saindo do eixo central até cada tecido, com células correndo nelas
    c.save(); c.clip(p);
    for (let i = 0; i < tecs.length; i++) {
      const te = tecs[i];
      const ax = X(.5), ay = Y(.26), bx = X(te.x), by = Y(te.y);
      for (let k = 0; k < 7; k++) {
        const d = (k - 3) * 5;
        c.beginPath();
        c.moveTo(ax + d * .3, ay);
        c.bezierCurveTo(ax + d, mist(ay, by, .4), bx + d * 1.4, mist(ay, by, .7), bx + d * .5, by);
        c.strokeStyle = "rgba(233,236,242,.16)";
        c.lineWidth = .7;
        c.stroke();
        // células descendo pela via
        for (let q = 0; q < 3; q++) {
          const u = ((t / 4200 + k * .13 + q * .33 + i * .2) % 1);
          const e = suave(u);
          const px = mist(ax + d * .3, bx + d * .5, e) + Math.sin(e * 3.1) * d * .6;
          const py = mist(ay, by, e);
          c.beginPath(); c.arc(px, py, 1.6, 0, 6.2832);
          c.fillStyle = "rgba(233,236,242,.5)"; c.fill();
        }
      }
    }
    c.restore();

    for (const te of tecs) {
      const x = X(te.x), y = Y(te.y), r = te.r * esc;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(233,236,242,.22)");
      g.addColorStop(1, "rgba(233,236,242,0)");
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
      c.strokeStyle = "rgba(233,236,242,.55)"; c.lineWidth = 1;
      c.beginPath(); c.arc(x, y, r * .42, 0, 6.2832); c.stroke();
      c.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      c.fillStyle = "rgba(233,236,242,.75)"; c.textAlign = "center";
      c.fillText(te.nome, x, y - r * .62);
    }
    c.textAlign = "left";
  }

  /** Nível 1: um trecho de via cheio de células. */
  private via(c: CanvasRenderingContext2D, W: number, H: number, t: number, z: number): void {
    const k = Math.min(W, H) * Math.max(.22, Math.min(2.4, .6 + (z - 1) * 2.2));
    const cx = W / 2, cy = H / 2;
    for (let i = 0; i < 9; i++) {
      const d = (i - 4) * k * .042;
      c.beginPath();
      c.moveTo(cx - W * .6, cy + d * 1.6);
      c.bezierCurveTo(cx - W * .2, cy + d - k * .12, cx + W * .2, cy + d + k * .12, cx + W * .6, cy + d * 1.6);
      c.strokeStyle = "rgba(233,236,242,.13)"; c.lineWidth = 1; c.stroke();
    }
    const n = 26;
    for (let i = 0; i < n; i++) {
      const u = ((i / n) + t / 9000) % 1;
      const x = mist(cx - W * .58, cx + W * .58, u);
      const y = cy + Math.sin(u * 6.2832 + i) * k * .17;
      const r = Math.max(1, k * (.05 + (i % 5) * .007));
      c.beginPath(); c.arc(x, y, r, 0, 6.2832);
      c.strokeStyle = "rgba(233,236,242,.4)"; c.lineWidth = 1; c.stroke();
      c.fillStyle = "rgba(233,236,242,.05)"; c.fill();
      c.beginPath(); c.arc(x + r * .18, y - r * .12, Math.max(.5, r * .34), 0, 6.2832);
      c.fillStyle = "rgba(233,236,242,.3)"; c.fill();
    }
    c.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
    c.fillStyle = "rgba(233,236,242,.55)";
    c.fillText("cells along the pathway", 18, H - 18);
  }

  /** Nível 2: a célula, a quinase e o acoplamento. */
  private celula(c: CanvasRenderingContext2D, W: number, H: number, t: number): void {
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * .44;
    // membrana
    c.beginPath(); c.arc(cx, cy, R, 0, 6.2832);
    c.strokeStyle = "rgba(233,236,242,.35)"; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.arc(cx, cy, R - 7, 0, 6.2832);
    c.strokeStyle = "rgba(233,236,242,.18)"; c.lineWidth = 1; c.stroke();
    for (let i = 0; i < 90; i++) {
      const a = i / 90 * 6.2832;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * (R - 7), cy + Math.sin(a) * (R - 7));
      c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      c.strokeStyle = "rgba(233,236,242,.14)"; c.lineWidth = 1; c.stroke();
    }
    // núcleo ao fundo
    c.beginPath(); c.arc(cx + R * .42, cy - R * .3, R * .3, 0, 6.2832);
    c.strokeStyle = "rgba(233,236,242,.16)"; c.lineWidth = 1; c.stroke();

    // a quinase: dois lobos e a fenda entre eles
    const kx = cx - R * .18, ky = cy + R * .08, ks = R * .62;
    const nLobo = { x: kx - ks * .02, y: ky - ks * .42, r: ks * .40 };
    const cLobo = { x: kx + ks * .06, y: ky + ks * .34, r: ks * .50 };
    for (const lo of [nLobo, cLobo]) {
      c.beginPath(); c.arc(lo.x, lo.y, lo.r, 0, 6.2832);
      c.strokeStyle = "rgba(233,236,242,.5)"; c.lineWidth = 1.4; c.stroke();
      c.fillStyle = "rgba(233,236,242,.04)"; c.fill();
    }
    // sítio do ATP, na fenda
    const atp = { x: kx + ks * .02, y: ky - ks * .03 };
    // bolso de trás, aberto só quando o DFG vira
    const tras = { x: kx - ks * .34, y: ky + ks * .12 };
    const longe = { x: cLobo.x + ks * .42, y: cLobo.y + ks * .22 };
    const cist = { x: nLobo.x + nLobo.r * .72, y: nLobo.y + nLobo.r * .28 };

    const m = this.modo;
    const ciclo = this.fase;
    const chegada = Math.min(1, ciclo / .42);
    const e = suave(chegada);
    const preso = ciclo > .42;
    // o DFG vira para fora nos modos II e III
    const vira = (m === "II" || m === "III") ? e : 0;

    // motivo DFG
    const dfgA = Math.atan2(atp.y - cLobo.y, atp.x - cLobo.x) + vira * 1.25;
    const dfx = cLobo.x + Math.cos(dfgA) * cLobo.r * .62;
    const dfy = cLobo.y + Math.sin(dfgA) * cLobo.r * .62;
    c.beginPath();
    c.moveTo(dfx, dfy);
    c.lineTo(dfx + Math.cos(dfgA + 2.3) * ks * .1, dfy + Math.sin(dfgA + 2.3) * ks * .1);
    c.lineTo(dfx + Math.cos(dfgA - 2.3) * ks * .1, dfy + Math.sin(dfgA - 2.3) * ks * .1);
    c.closePath();
    c.fillStyle = vira > .5 ? "rgba(233,236,242,.85)" : "rgba(233,236,242,.45)";
    c.fill();
    c.font = "9px ui-monospace, SFMono-Regular, Menlo, monospace";
    c.fillStyle = "rgba(233,236,242,.6)";
    c.fillText(vira > .5 ? "DFG out" : "DFG in", dfx + 10, dfy);

    // bolsos
    const bolsos: { p: { x: number; y: number }; r: number; rot: string; on: boolean }[] = [
      { p: atp, r: ks * .17, rot: "ATP pocket", on: m === "I" || m === "II" || m === "VI" || m === "V" },
      { p: tras, r: ks * .13, rot: "back pocket", on: (m === "II" || m === "III") && vira > .4 },
      { p: longe, r: ks * .12, rot: "allosteric site", on: m === "IV" || m === "V" },
    ];
    for (const b of bolsos) {
      c.beginPath(); c.arc(b.p.x, b.p.y, b.r, 0, 6.2832);
      c.setLineDash([3, 3]);
      c.strokeStyle = b.on ? "rgba(233,236,242,.7)" : "rgba(233,236,242,.2)";
      c.lineWidth = 1; c.stroke(); c.setLineDash([]);
      if (b.on) { c.fillStyle = "rgba(233,236,242,.55)"; c.fillText(b.rot, b.p.x - b.r, b.p.y - b.r - 5); }
    }
    if (m === "VI") {
      c.beginPath(); c.arc(cist.x, cist.y, 4, 0, 6.2832);
      c.fillStyle = preso ? "rgba(233,236,242,.95)" : "rgba(233,236,242,.4)"; c.fill();
      c.fillStyle = "rgba(233,236,242,.6)"; c.fillText("Cys", cist.x + 7, cist.y - 4);
    }

    // destino da molécula conforme o modo
    const destino = m === "III" ? tras : m === "IV" ? longe : atp;
    const partida = { x: cx + R * .78, y: cy - R * .52 };
    const mx = mist(partida.x, destino.x, e);
    const my = mist(partida.y, destino.y, e);
    this.desenhaMol(c, mx, my, ks * .34, m, e, preso, tras, cist);

    // rastro da chegada
    c.beginPath();
    c.moveTo(partida.x, partida.y);
    c.lineTo(mx, my);
    c.setLineDash([2, 4]);
    c.strokeStyle = "rgba(233,236,242,.2)"; c.lineWidth = 1; c.stroke(); c.setLineDash([]);

    c.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
    c.fillStyle = "rgba(233,236,242,.75)";
    const d = MODOS.find(x => x.id === m)!;
    c.fillText(d.nome + ", " + d.linha, 18, H - 34);
    c.fillStyle = "rgba(233,236,242,.45)";
    c.fillText("illustration of a known binding mode, not a prediction of this model", 18, H - 18);
  }

  private desenhaMol(
    c: CanvasRenderingContext2D, x: number, y: number, tam: number,
    m: Modo, e: number, preso: boolean,
    tras: { x: number; y: number }, cist: { x: number; y: number },
  ): void {
    const mol = this.mol;
    c.save();
    c.translate(x, y);
    if (!mol || !mol.pos.length) {
      c.beginPath(); c.arc(0, 0, tam * .5, 0, 6.2832);
      c.strokeStyle = "rgba(233,236,242,.8)"; c.lineWidth = 1.5; c.stroke();
      c.restore(); return;
    }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of mol.pos) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const k = tam / Math.max(x1 - x0, y1 - y0, 1e-6) * 1.7;
    const ox = (x0 + x1) / 2, oy = (y0 + y1) / 2;
    c.rotate(-.4 + e * .5);
    c.lineWidth = Math.max(1, tam * .035);
    c.strokeStyle = "rgba(233,236,242,.9)";
    for (const b of mol.bonds) {
      const A = mol.pos[b.a], B = mol.pos[b.b];
      if (!A || !B) continue;
      c.beginPath();
      c.moveTo((A.x - ox) * k, (A.y - oy) * k);
      c.lineTo((B.x - ox) * k, (B.y - oy) * k);
      c.stroke();
    }
    c.restore();
    // ligação covalente formada
    if (m === "VI" && preso) {
      c.beginPath(); c.moveTo(x, y); c.lineTo(cist.x, cist.y);
      c.strokeStyle = "rgba(233,236,242,.95)"; c.lineWidth = 2.4; c.stroke();
    }
    // o braço do tipo II alcança o bolso de trás, e o tipo V tem dois braços
    if ((m === "II" || m === "V") && e > .5) {
      c.beginPath(); c.moveTo(x, y);
      c.lineTo(tras.x, tras.y);
      c.strokeStyle = "rgba(233,236,242,.6)"; c.lineWidth = 1.6; c.stroke();
    }
  }
}
