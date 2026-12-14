// O círculo da criação. Tudo nele vem da geração real: os símbolos escritos, a sessão e a triagem
export interface Feita { smiles: string; sas: number; toxP: number; af: number }
export interface Fonte { smiles: string; gerando: boolean; hist: Feita[]; alvo: string; temp: number }

const TAU = Math.PI * 2;
const TONS = [[46, 230, 214], [52, 200, 240], [77, 163, 255], [123, 139, 255], [155, 123, 255], [196, 107, 255], [255, 107, 214], [255, 127, 154], [255, 143, 106], [255, 179, 91]];
const tom = (x: number, a = 1) => { const f = Math.max(0, Math.min(.999, x)) * (TONS.length - 1), i = Math.floor(f), k = f - i; const c = TONS[i].map((v, j) => Math.round(v + (TONS[i + 1][j] - v) * k)); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
const passou = (m: Feita) => (m.sas <= 4.5 ? 1 : 0) + (m.toxP < 70 ? 1 : 0) + (m.af >= 50 ? 1 : 0);

export function montarCirculo(cv: HTMLCanvasElement) {
  const c = cv.getContext("2d")!;
  let W = 0, H = 0, d = 1;
  const geo = { cx: 0, cy: 0, R: 0 };
  function medir(): void {
    d = Math.min(2.5, (devicePixelRatio || 1) * 1.25);
    W = innerWidth; H = innerHeight;
    cv.width = W * d | 0; cv.height = H * d | 0;
    const esq = W > 980 ? 304 : 0, dir = W > 980 ? 340 : 0;
    geo.cx = (esq + W - dir) / 2; geo.cy = H * .48;
    geo.R = Math.max(110, Math.min((W - esq - dir) * .42, H * .35));
  }
  medir();
  let ultimoTam = 0, mudou = 0, ultimaHist = 0, chegou = 0, aberturaTri = 0;
  function desenhar(agora: number, f: Fonte): void {
    const t = agora / 1000, { cx, cy, R } = geo;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, W, H);
    const sm = f.smiles || "", n = sm.length;
    if (n !== ultimoTam) { if (n > ultimoTam) mudou = agora; ultimoTam = n; }
    if (f.hist.length !== ultimaHist) { ultimaHist = f.hist.length; chegou = agora; }
    aberturaTri = Math.min(1, (agora - chegou) / 1400);
    const e3 = 1 - Math.pow(1 - aberturaTri, 3);
    c.save(); c.translate(cx, cy);

    // halo de fundo
    const g = c.createRadialGradient(0, 0, R * .2, 0, 0, R * 1.15);
    g.addColorStop(0, "rgba(120,110,255,.05)"); g.addColorStop(.7, "rgba(46,230,214,.025)"); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 1.15, 0, TAU); c.fill();

    // anel de marcações, gira devagar e acelera durante a escrita
    const giro = t * (f.gerando ? .12 : .03);
    c.lineWidth = 1;
    for (let i = 0; i < 360; i++) {
      const a = i / 360 * TAU + giro, l = i % 30 === 0 ? 16 : i % 6 === 0 ? 8 : 3;
      c.strokeStyle = i % 30 === 0 ? "rgba(242,241,238,.55)" : "rgba(242,241,238,.16)";
      c.beginPath(); c.moveTo(Math.cos(a) * R, Math.sin(a) * R); c.lineTo(Math.cos(a) * (R - l), Math.sin(a) * (R - l)); c.stroke();
    }
    c.font = `400 9px "JetBrains Mono",monospace`; c.fillStyle = "rgba(242,241,238,.4)"; c.textAlign = "center"; c.textBaseline = "middle";
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + giro; c.fillText(String(i * 30).padStart(3, "0"), Math.cos(a) * (R + 16), Math.sin(a) * (R + 16)); }

    // trilha da escrita, um símbolo por posição
    const RT = R * .84, total = Math.max(72, n + 14), passo = TAU / total, ini = -Math.PI / 2;
    c.strokeStyle = "rgba(242,241,238,.08)"; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, RT, 0, TAU); c.stroke();
    if (n) {
      const fimA = ini + n * passo;
      for (let i = 0; i < n; i++) {
        c.strokeStyle = tom(i / Math.max(1, n - 1), .9); c.lineWidth = 2.2;
        c.beginPath(); c.arc(0, 0, RT, ini + i * passo, ini + (i + 1) * passo - passo * .12); c.stroke();
      }
      c.font = `400 ${Math.max(10, R * .045)}px "JetBrains Mono",monospace`;
      for (let i = 0; i < n; i++) {
        const a = ini + (i + .5) * passo, novo = i === n - 1 ? Math.max(0, 1 - (agora - mudou) / 500) : 0;
        c.save(); c.rotate(a + Math.PI / 2); c.translate(0, -(RT - R * .06));
        c.fillStyle = novo > 0 ? `rgba(255,255,255,${.6 + novo * .4})` : tom(i / Math.max(1, n - 1), .85);
        if (novo > 0) { c.shadowColor = "#fff"; c.shadowBlur = 14 * novo; c.scale(1 + novo * .6, 1 + novo * .6); }
        c.fillText(sm[i], 0, 0); c.restore();
      }
      // cabeça de escrita
      const pulso = .5 + .5 * Math.sin(t * 9);
      c.save(); c.rotate(fimA);
      c.fillStyle = f.gerando ? "#fff" : tom(1, .9);
      c.shadowColor = "#fff"; c.shadowBlur = f.gerando ? 18 + pulso * 14 : 6;
      c.beginPath(); c.arc(RT, 0, f.gerando ? 3.5 + pulso * 1.5 : 2.5, 0, TAU); c.fill(); c.restore();
      if (f.gerando) { // varredura que segue a escrita
        const sw = c.createConicGradient(fimA - .9, 0, 0);
        sw.addColorStop(0, "rgba(155,123,255,0)"); sw.addColorStop(.143, "rgba(155,123,255,.16)"); sw.addColorStop(.144, "rgba(0,0,0,0)");
        c.fillStyle = sw; c.beginPath(); c.arc(0, 0, RT, 0, TAU); c.fill();
      }
    }

    // anel da sessão, uma molécula por segmento, cor pela triagem
    const RS = R * .7, hs = f.hist.slice(0, 24), cada = TAU / 24;
    hs.forEach((m, k) => {
      const ok = passou(m), a0 = ini + k * cada + .02, a1 = a0 + cada - .05;
      c.strokeStyle = ok === 3 ? "rgba(46,230,214,.95)" : ok === 2 ? "rgba(155,123,255,.85)" : ok === 1 ? "rgba(255,127,154,.75)" : "rgba(242,241,238,.25)";
      c.lineWidth = k === 0 ? 5 : 3; c.beginPath(); c.arc(0, 0, RS, a0, k === 0 ? a0 + (a1 - a0) * e3 : a1); c.stroke();
    });
    c.strokeStyle = "rgba(242,241,238,.06)"; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, RS, 0, TAU); c.stroke();

    // três arcos de triagem da molécula mais recente
    const m = f.hist[0];
    const arcos = m ? [
      ["SYNTHESIS", Math.max(0, Math.min(1, (10 - m.sas) / 9)), m.sas.toFixed(1)],
      ["SAFETY", 1 - m.toxP / 100, `${Math.round(m.toxP)}th alert`],
      ["AFFINITY", m.af / 100, `${Math.round(m.af)}th pct`],
    ] as [string, number, string][] : [];
    c.font = `400 9px "JetBrains Mono",monospace`; c.textAlign = "right";
    arcos.forEach(([nome, v, txt], k) => {
      const r = R * (.62 - k * .045), a0 = Math.PI * .62, span = Math.PI * 1.76 * Math.max(.01, v) * e3;
      c.strokeStyle = "rgba(242,241,238,.07)"; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r, a0, a0 + Math.PI * 1.76); c.stroke();
      const gr = c.createConicGradient(a0, 0, 0); gr.addColorStop(0, tom(k * .3)); gr.addColorStop(.5, tom(.4 + k * .25)); gr.addColorStop(1, tom(.9));
      c.strokeStyle = gr; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, r, a0, a0 + span); c.stroke();
      const af = a0 + span; c.fillStyle = tom(.9); c.beginPath(); c.arc(Math.cos(af) * r, Math.sin(af) * r, 2.2, 0, TAU); c.fill();
    });

    // leitura embaixo do círculo, o miolo fica só para a molécula
    c.textAlign = "center"; c.fillStyle = "rgba(242,241,238,.85)";
    c.font = `400 10px "JetBrains Mono",monospace`;
    const est = f.gerando ? `WRITING   ${n} SYMBOLS` : m ? (passou(m) === 3 ? "PASSED ALL THREE SCREENS" : `PASSED ${passou(m)} OF 3 SCREENS`) : "READY TO WRITE";
    const yb = R + 44;
    c.fillText(est, 0, yb);
    if (arcos.length && !f.gerando) {
      const partes = arcos.map(([nome, , txt]) => `${nome} ${txt}`), larg = partes.map(p => c.measureText(p).width + 26);
      let x = -larg.reduce((a, b) => a + b, 0) / 2;
      c.textAlign = "left";
      partes.forEach((p, k) => {
        c.fillStyle = tom(k * .3 + .1); c.beginPath(); c.arc(x + 4, yb + 19, 2.6, 0, TAU); c.fill();
        c.fillStyle = "rgba(242,241,238,.5)"; c.fillText(p, x + 12, yb + 22); x += larg[k];
      });
      c.textAlign = "center";
    }
    c.fillStyle = "rgba(242,241,238,.32)";
    c.fillText(`${f.alvo}     TEMPERATURE ${f.temp.toFixed(2)}     ${f.hist.length} IN SESSION`, 0, yb + 42);
    c.restore();
  }
  return { desenhar, medir, geo };
}
