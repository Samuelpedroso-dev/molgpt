import gsap from "gsap";
import { MolGPT, decodeF16 } from "./engine/motor.js";
import { Triagem } from "./engine/triagem.js";
import { parseSmiles, layout, hidrogenios, propriedades, valida } from "./engine/quimica.js";
import { relaxar } from "./relaxa";
import { digital } from "./engine/digital.js";
import { buscarEstrutura, poseIlustrativa, Estrutura } from "./structure";
import { Visor } from "./viewer";
import { NAME } from "./brand";
import { montarFundo } from "./cine/fundo";
import { montarCirculo, Feita } from "./cine/circulo";
import { montarDossie, Contexto } from "./dossie";
import { montarConfig, ajustes, aoAjustar } from "./config";
import { aplicar, aoTrocar, t as tr } from "./idioma";
import { previsto, Previsto } from "./alphafold";
import { Vias, MolVia, RealVia, familiaDe } from "./vias";
import { cenaConsola, MolEvento } from "./consola";
import { lerPedido, atende, Pedido } from "./pedido";
import type { Scene } from "./kit/types.ts";
import { parecidas, alvoDe, atividades, linkMol, rotuloFase, Achado, Atividade } from "./rag";

interface Alvo { davis: string; pdb: string; lig: string; nome: string }
const ALVOS: Alvo[] = [
  { davis: "ABL1", pdb: "1IEP", lig: "STI", nome: "ABL1, chronic myeloid leukemia kinase" },
  { davis: "EGFR", pdb: "1M17", lig: "AQ4", nome: "EGFR, growth factor receptor" },
  { davis: "BRAF", pdb: "1UWH", lig: "BAX", nome: "BRAF, melanoma kinase" },
  { davis: "p38-alpha", pdb: "1A9U", lig: "SB2", nome: "p38 alpha, stress kinase" },
  { davis: "CDK2", pdb: "1HCK", lig: "ATP", nome: "CDK2, cell cycle kinase" },
  { davis: "VEGFR2", pdb: "4ASD", lig: "BAX", nome: "VEGFR2, angiogenesis receptor" },
];

const BASE = import.meta.env.BASE_URL;
const virg = (n: number, d = 2) => n.toFixed(d);
const pct = (x: number) => Math.max(0, Math.min(100, x));

interface Mol { atoms: any[]; bonds: any[]; pos: { x: number; y: number }[]; hs: number[]; nasc?: number[] | null }
interface Stats { sas: number; toxP: number; toxA: string; mw: number; fp: ArrayLike<number>; u: any }
interface Guardada extends Stats { smiles: string; mol: Mol }
const tani = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
  let c = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { if (a[i]) na++; if (b[i]) nb++; if (a[i] && b[i]) c++; }
  return c / Math.max(1, na + nb - c);
};
const AXES: Record<string, { nome: string; v: (g: Guardada, af: number) => number; fixo?: [number, number] }> = {
  sas: { nome: "Synthesizability, 1 easy to 10 hard", v: g => g.sas },
  af: { nome: "Affinity percentile", v: (_g, af) => af, fixo: [0, 100] },
  tox: { nome: "Toxicity alert percentile", v: g => g.toxP, fixo: [0, 100] },
  mw: { nome: "Molecular weight", v: g => g.mw },
};

function monta(smiles: string, anterior: Mol | null, iters: number): Mol {
  const { atoms, bonds } = parseSmiles(smiles);
  const pos = atoms.length ? (layout as any)(atoms, bonds, iters, anterior ? anterior.pos : null) : [];
  // no desenho final arruma os anéis e tira ligação cruzada; durante o crescimento não, para não travar
  if (atoms.length && iters >= 200) relaxar(pos, bonds, atoms.length, 700);
  return { atoms, bonds, pos, hs: hidrogenios(atoms, bonds) };
}

function rotulo(a: any, h: number): string | null {
  if (a.el === "C" && !a.carga) return null;
  let t = a.el;
  if (h > 0 && a.el !== "C") t += "H" + (h > 1 ? h : "");
  if (a.carga > 0) t += a.carga > 1 ? "+" + a.carga : "+";
  if (a.carga < 0) t += a.carga < -1 ? "-" + (-a.carga) : "-";
  return t;
}

/** Desenho 2D da molécula, adaptado do desenho da página original do Synthra. */
function desenha2D(c: CanvasRenderingContext2D, W: number, H: number, mol: Mol, agora: number, novo: number, pad: number): void {
  const { atoms, bonds, pos, hs } = mol;
  c.clearRect(0, 0, W, H);
  if (!atoms.length || !pos.length) return;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of pos) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const esc = Math.max(8, Math.min(70, Math.min((W - pad * 2) / Math.max(.9, x1 - x0), (H - pad * 2) / Math.max(.9, y1 - y0))));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const px = (p: { x: number; y: number }) => ({ x: W / 2 + (p.x - cx) * esc, y: H / 2 + (p.y - cy) * esc });
  const alfa = (i: number) => mol.nasc ? Math.max(0, Math.min(1, (agora - (mol.nasc[i] || 0)) / 260)) : 1;
  const viz: number[][] = atoms.map(() => []);
  for (const b of bonds) { viz[b.a].push(b.b); viz[b.b].push(b.a); }
  c.lineCap = "round";
  const lg = Math.max(1, esc * .055);
  for (const b of bonds) {
    const al = Math.min(alfa(b.a), alfa(b.b));
    if (al <= .02) continue;
    const A = px(pos[b.a]), B = px(pos[b.b]);
    c.strokeStyle = `rgba(255,255,255,${.93 * al})`; c.lineWidth = lg;
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
    const ra = rotulo(atoms[b.a], hs[b.a]) ? esc * .26 : 0, rb = rotulo(atoms[b.b], hs[b.b]) ? esc * .26 : 0;
    const a0 = { x: A.x + ux * ra, y: A.y + uy * ra }, b0 = { x: B.x - ux * rb, y: B.y - uy * rb };
    const sep = Math.max(2, esc * .12);
    const linha = (o: number, f = 1) => {
      const mx = (a0.x + b0.x) / 2, my = (a0.y + b0.y) / 2;
      c.beginPath();
      c.moveTo(mx + (a0.x - mx) * f + nx * o, my + (a0.y - my) * f + ny * o);
      c.lineTo(mx + (b0.x - mx) * f + nx * o, my + (b0.y - my) * f + ny * o);
      c.stroke();
    };
    if (b.o === 2) { linha(sep * .5); linha(-sep * .5); }
    else if (b.o === 3) { linha(0); linha(sep * .85); linha(-sep * .85); }
    else if (b.o === 4) {
      linha(0);
      const mx = (pos[b.a].x + pos[b.b].x) / 2, my = (pos[b.a].y + pos[b.b].y) / 2;
      let vx = 0, vy = 0, nv = 0;
      for (const k of viz[b.a]) if (k !== b.b) { vx += pos[k].x; vy += pos[k].y; nv++; }
      for (const k of viz[b.b]) if (k !== b.a) { vx += pos[k].x; vy += pos[k].y; nv++; }
      const para = Math.sign(((nv ? vx / nv : mx) - mx) * nx + ((nv ? vy / nv : my) - my) * ny) || 1;
      c.lineWidth = lg * .8; c.strokeStyle = `rgba(255,255,255,${.62 * al})`;
      linha(-para * sep * .95, .64);
    } else linha(0);
  }
  const fs = Math.max(8, Math.min(20, esc * .42));
  c.font = `500 ${fs}px ui-monospace, Menlo, monospace`; c.textAlign = "center"; c.textBaseline = "middle";
  atoms.forEach((a, i) => {
    const t = rotulo(a, hs[i]); const al = alfa(i);
    if (al <= .02) return;
    const P = px(pos[i]);
    if (t) {
      const w = c.measureText(t).width;
      c.fillStyle = "#000"; c.beginPath(); c.ellipse(P.x, P.y, w / 2 + fs * .2, fs * .66, 0, 0, 6.2832); c.fill();
      c.fillStyle = a.el === "N" ? `rgba(90,168,255,${al})` : a.el === "O" ? `rgba(255,143,134,${al})` : `rgba(255,255,255,${al})`;
      c.fillText(t, P.x, P.y + fs * .04);
    }
    if (i === novo) {
      const f = (agora % 900) / 900;
      c.strokeStyle = `rgba(92,255,176,${(1 - f) * .6 * al})`; c.lineWidth = 1;
      c.beginPath(); c.arc(P.x, P.y, fs * .5 + f * fs * 1.5, 0, 6.2832); c.stroke();
    }
  });
}

function deBase64(b64: string): ArrayBuffer {
  const bruto = atob(b64.trim());
  const u8 = new Uint8Array(bruto.length);
  for (let i = 0; i < bruto.length; i++) u8[i] = bruto.charCodeAt(i);
  return u8.buffer;
}

export function montarBancada(raiz: HTMLElement): () => void {
  raiz.innerHTML = `
  <div class="bancada aba-cons">
    <header class="topo"><a class="marca" href="#">${NAME}</a>
      <span class="estado"><i id="ponto"></i><span id="estado">Loading</span></span>
      <a class="btn suave" href="#" style="padding:7px 14px;font-size:12px" data-i18n="lab.back">Back</a></header>
    <aside class="lado" id="cartaoE">
      <div class="campo"><select id="alvo" aria-label="Target protein"></select></div>
      <div class="campo">
        <textarea id="pedido" rows="3" placeholder="a small molecule, easy to make, low toxicity, two rings, for ABL1"></textarea>
        <button class="btn" id="b-pedido" data-i18n="lab.search">Search for one</button>
        <p class="nota" id="pedido-lido"></p>
      </div>
      <button class="btn cheio" id="gerar" disabled data-i18n="lab.generate">Generate molecule</button>
      <button class="btn" id="seq" aria-pressed="false" data-i18n="lab.keep">Keep generating</button>
      <div class="cartaoMol" id="inset"><div class="smi" id="smi"></div><canvas id="mol2d"></canvas></div>
      <div id="chips"></div>
      <div class="linha"><span data-i18n="lab.formula">Formula</span><b id="p-form">&mdash;</b></div>
      <div class="linha"><span data-i18n="lab.mass">Mass</span><b id="p-mw">&mdash;</b></div>
      <div class="linha"><span data-i18n="lab.rings">Rings</span><b id="p-an">&mdash;</b></div>
      <details class="extra"><summary data-i18n="lab.design">Design</summary>
        <div class="campo"><label>Temperature <b id="v-temp">0.80</b></label><input id="temp" type="range" min="0.4" max="1.1" step="0.05" value="0.8"></div>
        <div class="campo"><label>Lipophilicity band <b id="v-faixa">2</b></label><div class="faixas" id="faixas"></div></div>
      </details>
      <details class="extra" open><summary data-i18n="lab.screening">Screening</summary>
        <div class="linha"><span data-i18n="lab.synth">Synthesizability</span><b id="t-sas">&mdash;</b></div><div class="barra"><i id="t-sasb"></i></div><p class="nota" id="t-sasn"></p>
        <div class="linha"><span id="t-toxe">Toxicity alert</span><b id="t-tox">&mdash;</b></div><div class="barra"><i id="t-toxb"></i></div><p class="nota" id="t-toxn"></p>
        <div class="linha"><span data-i18n="lab.aff">Affinity percentile</span><b id="t-af">&mdash;</b></div><div class="barra"><i id="t-afb"></i></div><p class="nota" id="t-afp"></p><p class="nota" id="t-dom"></p>
      </details>
      <details class="extra"><summary data-i18n="lab.grounding">Grounding in real data</summary>
        <div id="rag"><p class="nota">Generate a molecule to search ChEMBL.</p></div>
      </details>
      <details class="extra"><summary data-i18n="lab.more">More about the molecule</summary>
        <div class="linha"><span data-i18n="lab.heavy">Heavy atoms</span><b id="p-at">&mdash;</b></div>
        <div class="linha"><span data-i18n="lab.hbond">Donors, acceptors</span><b id="p-h">&mdash;</b></div>
      </details>
      <details class="extra"><summary data-i18n="lab.where">Where it acts</summary>
        <div id="atua"><p class="nota">Generate a molecule to see the pocket.</p></div>
      </details>
      <details class="extra"><summary data-i18n="lab.session">This session</summary>
        <div class="tiras" id="tiras"></div><p class="vazio" id="vazio">Nothing yet.</p>
        <div class="minigrafo"><span>Session graph</span><canvas id="grafo"></canvas></div>
      </details>
      <details class="extra"><summary data-i18n="lab.map">Candidate map</summary>
        <div class="mapa">
          <div class="cab"><span>Candidate map</span>
            <label>X <select id="ax-x"></select></label><label>Y <select id="ax-y"></select></label>
            <span class="dica2">color is toxicity alert, size is weight</span></div>
          <canvas id="dispersao"></canvas><div class="dica-tip" id="tip"></div>
        </div>
      </details>
      <details class="extra"><summary data-i18n="lab.origin">Where each piece comes from</summary>
        <div class="origem" id="origem"></div>
      </details>
    </aside>
    <section class="centro">
      <div class="viz">
        <canvas class="visor" id="visor" aria-label="3D protein structure" hidden></canvas>
        <canvas class="visor vias" id="vias" aria-label="Pathways between molecules and real compounds" hidden></canvas>
        <canvas class="visor consola" id="consola" aria-label="Session console"></canvas>
        <canvas class="circulo" id="circulo" aria-label="Creation circle, the molecule being written and how it was screened"></canvas>
        <div class="abas"><button class="aba on" id="ab-cons">Console</button><button class="aba" id="ab-est">Structure</button><button class="aba" id="ab-vias">Pathways</button></div>
        <div class="selo"><b id="s-nome">Choose a target</b><span id="s-sub"></span></div>
        <div class="controles"><button class="btn suave" id="b-bolso" disabled>Go to pocket</button><button class="btn suave" id="b-tudo" disabled>Show all</button></div>
        <p class="avisoviz" id="aviso"></p>
        <div class="legenda" id="legenda0"><div><i style="background:#5cffb0"></i>binding pocket</div><div><i style="background:#fff"></i>candidate molecule</div><div><i style="background:rgba(244,244,242,.5)"></i>protein</div></div>
      </div>
    </section>
  </div>`;

  const $ = <T extends HTMLElement = HTMLElement>(id: string) => raiz.querySelector("#" + id) as T;
  const visor = new Visor($<HTMLCanvasElement>("visor"));
  const vias = new Vias();
  const ragMap = new Map<string, Achado[] | null>();
  const ativMap = new Map<string, Atividade[] | null>();
  let viaAceso = -1, aba: "est" | "vias" | "cons" = "cons";
  let cena: Scene | null = null, consSujo = true, consW = 0, consH = 0, consQ = 0;
  // rampa da rotação: sobe em 0,9 s ao começar a escrever e desce em 1,5 s ao parar
  let consR = 0, consT = 0;
  let viaW = 0, viaH = 0, viaSujo = true;
  const mc = $<HTMLCanvasElement>("mol2d"), mctx = mc.getContext("2d")!;
  let mw = 1, mh = 1;
  const medir2d = () => {
    const r = mc.getBoundingClientRect(); const d = Math.min(2, window.devicePixelRatio || 1);
    mw = Math.max(1, Math.round(r.width)); mh = Math.max(1, Math.round(r.height));
    mc.width = Math.round(mw * d); mc.height = Math.round(mh * d); mctx.setTransform(d, 0, 0, d, 0, 0);
    const vr = $("visor").getBoundingClientRect(), ir = $("inset").getBoundingClientRect();
    visor.ancora = { x: ir.left - vr.left + ir.width, y: ir.top - vr.top + 6 };
  };
  const ro = new ResizeObserver(medir2d); ro.observe(mc); ro.observe($("visor")); medir2d();

  // generic crisp canvas
  function tela(id: string) {
    const cv = $<HTMLCanvasElement>(id), c = cv.getContext("2d")!;
    const o = { cv, c, w: 1, h: 1 };
    const m = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); o.w = Math.max(1, Math.round(r.width)); o.h = Math.max(1, Math.round(r.height)); cv.width = Math.round(o.w * d); cv.height = Math.round(o.h * d); c.setTransform(d, 0, 0, d, 0, 0); };
    const r2 = new ResizeObserver(m); r2.observe(cv); m();
    return { ...o, ro: r2, get w() { return o.w; }, get h() { return o.h; } };
  }
  const disp = tela("dispersao"), graf = tela("grafo");

  const E = {
    modelo: null as any, tri: null as any, gen: null as Generator | null,
    smiles: "", mol: null as Mol | null, nasc: [] as number[], novo: -1,
    gerando: false, seq: false, temp: .8, faixa: 2, alvo: 0, proxTok: 0, fim: 0,
    est: null as Estrutura | null, estOk: false, hist: [] as Guardada[], atual: -1,
    hover: -1, hoverVisto: -2, ax: "sas", ay: "af", vivo: true,
  };

  // ---- controls ----
  const sel = $<HTMLSelectElement>("alvo");
  ALVOS.forEach((a, i) => { const o = document.createElement("option"); o.value = String(i); o.textContent = a.nome; sel.appendChild(o); });
  const fx = $("faixas");
  for (let f = 0; f < 5; f++) {
    const b = document.createElement("button");
    b.textContent = String(f); b.setAttribute("aria-pressed", String(f === E.faixa));
    b.addEventListener("click", () => { E.faixa = f; [...fx.children].forEach((c, i) => c.setAttribute("aria-pressed", String(i === f))); $("v-faixa").textContent = String(f); });
    fx.appendChild(b);
  }
  $<HTMLInputElement>("temp").addEventListener("input", e => { E.temp = parseFloat((e.target as HTMLInputElement).value); $("v-temp").textContent = virg(E.temp); });
  const axX = $<HTMLSelectElement>("ax-x"), axY = $<HTMLSelectElement>("ax-y");
  for (const k of Object.keys(AXES)) for (const s2 of [axX, axY]) { const o = document.createElement("option"); o.value = k; o.textContent = AXES[k].nome; s2.appendChild(o); }
  axX.value = E.ax; axY.value = E.ay;
  axX.addEventListener("change", () => { E.ax = axX.value; }); axY.addEventListener("change", () => { E.ay = axY.value; });

  const setEstado = (t: string, vivo = true) => { $("estado").textContent = t; $("ponto").className = vivo ? "" : "parado"; };
  setEstado("Loading weights", true);

  function origem(): void {
    // credito do kit usado na consola
    const e = E.est;
    const linhas = [
      "Molecule, written by the generator in this browser, no server",
      "Validity, local check, more permissive than RDKit",
      "Screening, three models trained on ZINC250k, Tox21 and Davis",
      e && e.ligante ? `Pocket, residues within 4.5 angstroms of the ${e.ligante.nome} ligand crystallized in ${e.id}` : "Pocket, unavailable for this structure",
      "Molecule position, illustrative, laid in the ligand plane. This is not docking",
      "Graph edges, Tanimoto similarity of the fingerprints of your generated molecules",
      "Console drawing, pretty-events by Moulik Agarwal, MIT licence",
      "Grounding, ChEMBL at the EMBL-EBI, fetched live in your browser",
    ];
    $("origem").innerHTML = linhas.map(l => `<div>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</div>`).join("");
  }
  origem();

  // ---- affinity per molecule, recomputed when the target changes ----
  const afDe = (g: Guardada): number => {
    const T = E.tri; if (!T) return 0;
    const idx = T.m.afinidade.proteinas.indexOf(ALVOS[E.alvo].davis);
    if (idx < 0) return 0;
    return T.percentil(T.quantisAfinidade(idx), T.afinidade(g.u, idx));
  };

  // ---- structure ----
  let resSel: number | null = null;
  async function carregaAlvo(i: number): Promise<void> {
    E.alvo = i; E.est = null; E.estOk = false; resSel = null;
    const a = ALVOS[i];
    visor.definirEstrutura(null); visor.definirMolecula(null); visor.focarResiduo(null);
    $("s-nome").textContent = a.nome; $("s-sub").textContent = `structure ${a.pdb}, loading`;
    $("aviso").textContent = "Fetching the structure from the protein data bank";
    ($("b-bolso") as HTMLButtonElement).disabled = true; ($("b-tudo") as HTMLButtonElement).disabled = true;
    try {
      const est = await buscarEstrutura(a.pdb, a.lig);
      if (E.alvo !== i || !E.vivo) return;
      E.est = est; E.estOk = true; visor.definirEstrutura(est);
      $("aviso").textContent = "";
      $("s-sub").textContent = `structure ${est.id}, ${est.res.length} residues, ${est.bolso.length} in the pocket`;
      ($("b-bolso") as HTMLButtonElement).disabled = !est.ligante; ($("b-tudo") as HTMLButtonElement).disabled = false;
      origem();
      if (E.mol && E.atual >= 0) mostraAtua(); else pintaAtua(null);
      if (E.atual >= 0 && E.hist[E.atual]) pintaStats(E.hist[E.atual]);
    } catch (err) {
      if (E.alvo !== i || !E.vivo) return;
      $("aviso").textContent = "Could not fetch this protein structure. Generation and screening still work.";
      $("s-sub").textContent = `structure ${a.pdb}, unavailable`;
      console.warn("structure", err);
    }
  }
  sel.addEventListener("change", () => { void carregaAlvo(+sel.value); if (E.atual >= 0 && E.hist[E.atual]) pintaStats(E.hist[E.atual]); });

  // ---- where it acts ----
  function pintaAtua(info: { pose: boolean } | null): void {
    const e = E.est, c = $("atua");
    if (!e) { c.innerHTML = `<p class="nota">${E.estOk ? "" : "The structure has not arrived yet."}</p>`; return; }
    if (!e.ligante) { c.innerHTML = `<p class="nota ruim">This structure has no ligand, so the pocket could not be marked.</p>`; return; }
    c.innerHTML = `<span class="chip ok">KNOWN POCKET</span><span class="chip">${info && info.pose ? "ILLUSTRATIVE POSE" : "NO MOLECULE YET"}</span>
      <div class="linha"><span>Target</span><b>${ALVOS[E.alvo].davis}</b></div>
      <div class="linha"><span>Structure</span><b>${e.id}</b></div>
      <div class="linha"><span>Reference ligand</span><b>${e.ligante.nome}</b></div>
      <div class="linha"><span>Pocket residues</span><b>${e.bolso.length}</b></div>
      <div class="res" id="res"></div>
      <p class="nota">The pocket is where a known ligand really binds. The pose of the generated molecule is only an illustration inside it. The model does not compute binding yet. Click a residue to find it in 3D.</p>`;
    const box = c.querySelector("#res")!;
    for (const r of e.bolso) {
      const b = document.createElement("button"); b.textContent = `${r.nome}${r.num}`; b.setAttribute("aria-pressed", String(resSel === r.num));
      b.addEventListener("click", () => { resSel = resSel === r.num ? null : r.num; visor.focarResiduo(resSel); [...box.children].forEach((x, k) => x.setAttribute("aria-pressed", String(e.bolso[k].num === resSel))); });
      box.appendChild(b);
    }
  }
  function mostraAtua(): void {
    const e = E.est, m = E.mol;
    if (!e || !m || !m.atoms.length) return;
    const pts = poseIlustrativa(m.pos, m.bonds, e);
    if (!pts) { pintaAtua(null); return; }
    visor.definirMolecula({ atoms: m.atoms, bonds: m.bonds, pts });
    pintaAtua({ pose: true }); visor.irAoBolso();
  }
  $("b-bolso").addEventListener("click", () => visor.irAoBolso());
  $("b-tudo").addEventListener("click", () => { resSel = null; visor.focarResiduo(null); visor.verTudo(); });

  // ---- screening ----
  function limpaTriagem(): void {
    for (const id of ["t-sas", "t-tox", "t-af"]) $(id).innerHTML = "&mdash;";
    for (const id of ["t-sasb", "t-toxb", "t-afb"]) $(id).style.width = "0%";
    for (const id of ["t-sasn", "t-toxn", "t-afp", "t-dom"]) { $(id).textContent = ""; $(id).className = "nota"; }
  }
  function calcula(m: Mol): Stats | null {
    const T = E.tri;
    if (!T || m.atoms.length < 2) return null;
    const fp = digital(m.atoms, m.bonds, 1024);
    const fpt = T.m.tox.nin === 1024 ? fp : digital(m.atoms, m.bonds, T.m.tox.nin);
    const sas = T.sintetizabilidade(fp);
    const lg = T.toxicologia(fpt);
    let melhor = 0, mp = -1;
    for (let j = 0; j < lg.length; j++) { const q = T.percentil(T.quantisTox(j), lg[j]); if (q > mp) { mp = q; melhor = j; } }
    return { sas, toxP: mp, toxA: T.m.tox.ensaios[melhor], mw: propriedades(m.atoms, m.bonds).mw, fp, u: T.codifica(fp) };
  }
  function pintaStats(g: Stats): void {
    const T = E.tri; if (!T) return;
    $("t-sas").textContent = virg(g.sas); $("t-sasb").style.width = pct((g.sas - 1) / 9 * 100) + "%";
    $("t-sasn").textContent = `Scale 1 to 10, ZINC median ${virg(T.m.sas.zinc.mediana)}`;
    $("t-toxe").textContent = "Toxicity alert, " + g.toxA; $("t-tox").textContent = g.toxP.toFixed(0) + "th"; $("t-toxb").style.width = pct(g.toxP) + "%";
    const auc = (T.m.tox.auc_3_sementes || {})[g.toxA]; $("t-toxn").textContent = auc ? "AUC of this assay " + virg(auc, 3) : "";
    const idx = T.m.afinidade.proteinas.indexOf(ALVOS[E.alvo].davis);
    if (idx < 0) { $("t-afp").textContent = "target outside the affinity model"; return; }
    const pk = T.afinidade(g.u, idx), q = T.percentil(T.quantisAfinidade(idx), pk);
    $("t-af").textContent = q.toFixed(0) + "th"; $("t-afb").style.width = pct(q) + "%";
    $("t-afp").textContent = `pKd ${virg(pk)}, against 2 thousand ZINC molecules on the same target`;
    const tan = T.tanimotoDavis(g.fp), fora = tan < .3;
    $("t-dom").textContent = `Max Tanimoto ${virg(tan)} against Davis${fora ? ", outside the training domain, read it as a guess" : ", inside the domain"}`;
    $("t-dom").className = "nota" + (fora ? " ruim" : "");
  }
  function propsNaTela(m: Mol): void {
    if (!m.atoms.length) return;
    const p = propriedades(m.atoms, m.bonds);
    $("p-form").textContent = p.formula || "-"; $("p-mw").textContent = virg(p.mw);
    $("p-at").textContent = String(p.pesados); $("p-an").textContent = String(p.aneis); $("p-h").textContent = `${p.hbd}, ${p.hba}`;
  }
  function chips(texto: string, ok: boolean | null): void {
    $("chips").innerHTML = texto ? `<span class="chip ${ok === true ? "ok" : ok === false ? "ruim" : ""}">${texto.toUpperCase().replace(/</g, "")}</span>` : "";
  }

  // ---- history ----
  function guarda(m: Mol, smiles: string, st: Stats): void {
    E.hist.unshift({ smiles, mol: { ...m, nasc: null }, ...st });
    if (E.hist.length > 14) E.hist.pop();
    E.atual = 0; desenhaTiras(); montaVias(); consSujo = true; void buscaReal(smiles);
    dispatchEvent(new CustomEvent("synthra:mol", { detail: smiles }));
  }
  function desenhaTiras(): void {
    const alvo = $("tiras"); alvo.textContent = "";
    $("vazio").style.display = E.hist.length ? "none" : "";
    E.hist.forEach((g, idx) => {
      const b = document.createElement("button"); b.className = "tira"; b.title = g.smiles;
      b.setAttribute("aria-current", String(idx === E.atual));
      const cv = document.createElement("canvas"); const lado = 112, d = Math.min(2, window.devicePixelRatio || 1);
      cv.width = lado * d; cv.height = lado * d;
      const c2 = cv.getContext("2d")!; c2.setTransform(d, 0, 0, d, 0, 0);
      desenha2D(c2, lado, lado, g.mol, 0, -1, 16);
      const i = document.createElement("i"); i.textContent = g.smiles;
      b.appendChild(cv); b.appendChild(i);
      b.addEventListener("click", () => inspeciona(idx));
      b.addEventListener("mouseenter", () => { E.hover = idx; }); b.addEventListener("mouseleave", () => { E.hover = -1; });
      alvo.appendChild(b);
    });
  }
  function inspeciona(idx: number): void {
    const g = E.hist[idx]; if (!g) return;
    E.gerando = false; E.gen = null; E.seq = false; $("seq").setAttribute("aria-pressed", "false");
    ($("gerar") as HTMLButtonElement).disabled = false;
    E.atual = idx; E.smiles = g.smiles; E.mol = { ...g.mol, nasc: null }; E.novo = -1;
    $("smi").textContent = g.smiles; propsNaTela(E.mol); chips("Kept in this session", null);
    pintaStats(g); mostraAtua(); desenhaTiras(); setEstado("Inspecting", false); void buscaReal(g.smiles);
  }

  // ---- generation ----
  function comeca(): void {
    feitio++;
    cicloAte = performance.now() + VOLTA;
    giroCheio = false;
    consSujo = true;
    if (!E.modelo) return;
    E.gen = E.modelo.fluxo({ temp: E.temp, faixaLogP: E.faixa, maxTokens: 110 });
    E.smiles = ""; E.mol = null; E.nasc = []; E.novo = -1; E.gerando = true; E.atual = -1;
    dispatchEvent(new CustomEvent("synthra:inicio"));
    $("smi").innerHTML = '<span class="cur"></span>';
    limpaTriagem(); chips("Writing", null); setEstado("Generating live", true);
    ($("gerar") as HTMLButtonElement).disabled = true; visor.definirMolecula(null);
    if (E.est) { pintaAtua(null); visor.verTudo(); }
    desenhaTiras();
  }
  function passo(agora: number): void {
    const r = E.gen!.next();
    if (r.done) {
      E.gerando = false; E.gen = null;
      const m = monta(E.smiles, E.mol, 320); E.mol = m; $("smi").textContent = E.smiles;
      const v = valida(E.smiles);
      ($("gerar") as HTMLButtonElement).disabled = false;
      chips(v.ok ? "Accepted by the check" : "Rejected, " + v.motivo, v.ok);
      setEstado(v.ok ? "Accepted" : "Rejected", false);
      propsNaTela(m);
      const st = v.ok && m.atoms.length > 2 ? calcula(m) : null;
      if (st) { guarda(m, E.smiles, st); pintaStats(st); mostraAtua(); } else limpaTriagem();
      E.fim = agora;
      if (pedido) {
        pedTent++;
        const prop = propriedades(m.atoms, m.bonds);
        const serve = !!st && atende(pedido, {
          mw: st.mw, sas: st.sas, toxP: st.toxP, afP: afPercentil(st.u), aneis: prop.aneis,
        });
        if (serve) {
          $("pedido-lido").textContent = `Found one after ${pedTent} ${pedTent === 1 ? "try" : "tries"}.`;
          setEstado("Found", false); pedido = null;
        } else if (pedTent < MAXTENT) {
          setEstado(`Searching, try ${pedTent}`, true);
          $("pedido-lido").textContent = `Searching, ${pedTent} written so far.`;
          window.setTimeout(() => { if (E.vivo && pedido) comeca(); }, 40);
        } else {
          $("pedido-lido").textContent = `Nothing matched in ${MAXTENT} molecules. Loosen the request.`;
          setEstado("Gave up", false); pedido = null;
        }
      }
      return;
    }
    const { sim } = r.value as { sim: string };
    E.smiles += sim;
    dispatchEvent(new CustomEvent("synthra:escrita", { detail: E.smiles }));
    const antes = E.mol ? E.mol.atoms.length : 0;
    const m = monta(E.smiles, E.mol, 34);
    for (let i = antes; i < m.atoms.length; i++) E.nasc[i] = agora;
    m.nasc = E.nasc; E.mol = m; E.novo = m.atoms.length - 1;
    $("smi").innerHTML = E.smiles.replace(/</g, "") + '<span class="cur"></span>';
  }
  // ---- pedido escrito, traduzido para os controles do modelo ----
  let pedido: Pedido | null = null, pedTent = 0;
  const MAXTENT = 60;
  function afPercentil(u: unknown): number {
    const T = E.tri; if (!T) return 0;
    const nomes: string[] = T.m.afinidade.proteinas;
    const gene = ALVOS[E.alvo]?.davis || "";
    let iAlvo = nomes.indexOf(gene);
    if (iAlvo < 0) iAlvo = nomes.findIndex(n => n.replace(/\(.*$/, "") === gene);
    if (iAlvo < 0) return 0;
    const vAlvo = T.afinidade(u, iAlvo);
    let abaixo = 0;
    for (let i = 0; i < nomes.length; i++) if (T.afinidade(u, i) < vAlvo) abaixo++;
    return Math.round(abaixo / nomes.length * 100);
  }
  function paraPedido(txt: string): void {
    if (!txt || !E.modelo) return;
    pedido = lerPedido(txt, ALVOS);
    pedTent = 0;
    if (pedido.temp !== null) {
      E.temp = pedido.temp;
      ($("temp") as HTMLInputElement).value = String(E.temp);
      $("v-temp").textContent = E.temp.toFixed(2);
    }
    if (pedido.faixa !== null) {
      E.faixa = pedido.faixa;
      [...$("faixas").children].forEach((c, i) => c.setAttribute("aria-pressed", String(i === E.faixa)));
      $("v-faixa").textContent = String(E.faixa);
    }
    if (pedido.alvo !== null && pedido.alvo !== E.alvo) {
      ($("alvo") as HTMLSelectElement).value = String(pedido.alvo);
      ($("alvo") as HTMLSelectElement).dispatchEvent(new Event("change"));
    }
    $("pedido-lido").textContent = pedido.lidos.length
      ? "Reading " + pedido.lidos.join(", ") + ". The generator does not read text. This turns your words into the two controls it has, temperature and lipophilicity, and filters what it writes."
      : "Nothing recognised. Try words like small, easy to make, low toxicity, potent, two rings, or a target name.";
    E.seq = false; $("seq").setAttribute("aria-pressed", "false");
    comeca();
  }
  $("b-pedido").addEventListener("click", () => paraPedido(($("pedido") as HTMLTextAreaElement).value.trim()));
  $("pedido").addEventListener("keydown", ev => {
    const e = ev as KeyboardEvent;
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) paraPedido(($("pedido") as HTMLTextAreaElement).value.trim());
  });

  $("gerar").addEventListener("click", () => { pedido = null; if (E.modelo) comeca(); });
  $("seq").addEventListener("click", () => { E.seq = !E.seq; $("seq").setAttribute("aria-pressed", String(E.seq)); if (E.seq && !E.gerando && E.modelo) comeca(); });

  // ---- candidate map, scatter ----
  const corTox = (t: number) => `hsl(${Math.round(170 - 1.7 * t)} 90% 62%)`;
  let pontosDisp: { x: number; y: number; i: number }[] = [];
  function desenhaDisp(): void {
    const { c, w, h } = disp;
    c.clearRect(0, 0, w, h);
    const AX = AXES[E.ax], AY = AXES[E.ay];
    const L = 54, Rr = 18, T = 14, B = 30;
    c.strokeStyle = "rgba(244,244,242,.12)"; c.lineWidth = 1; c.strokeRect(L, T, w - L - Rr, h - T - B);
    c.fillStyle = "rgba(244,244,242,.5)"; c.font = "10px ui-monospace, Menlo, monospace";
    c.textAlign = "center"; c.fillText(AX.nome, L + (w - L - Rr) / 2, h - 8);
    c.save(); c.translate(12, T + (h - T - B) / 2); c.rotate(-Math.PI / 2); c.fillText(AY.nome, 0, 0); c.restore();
    pontosDisp = [];
    if (!E.hist.length) { c.textAlign = "center"; c.fillText("Generated molecules will appear here", L + (w - L - Rr) / 2, T + (h - T - B) / 2); return; }
    const afs = E.hist.map(afDe);
    const val = (ax: typeof AX, k: number) => ax.v(E.hist[k], afs[k]);
    const dom = (ax: typeof AX, ks: number[]): [number, number] => {
      if (ax.fixo) return ax.fixo;
      const vs = ks.map(k => val(ax, k)); let a = Math.min(...vs), b = Math.max(...vs); if (b - a < 1e-6) { a -= 1; b += 1; }
      const pad = (b - a) * .15; return [a - pad, b + pad];
    };
    const ks = E.hist.map((_, k) => k);
    const [x0, x1] = dom(AX, ks), [y0, y1] = dom(AY, ks);
    const sx = (v: number) => L + (v - x0) / (x1 - x0) * (w - L - Rr), sy = (v: number) => h - B - (v - y0) / (y1 - y0) * (h - T - B);
    c.textAlign = "right"; c.fillText(y1.toFixed(AY.fixo ? 0 : 1), L - 6, T + 8); c.fillText(y0.toFixed(AY.fixo ? 0 : 1), L - 6, h - B);
    c.textAlign = "left"; c.fillText(x0.toFixed(AX.fixo ? 0 : 1), L, h - B + 14); c.textAlign = "right"; c.fillText(x1.toFixed(AX.fixo ? 0 : 1), w - Rr, h - B + 14);
    // links between similar molecules
    for (let a = 0; a < E.hist.length; a++) for (let b = a + 1; b < E.hist.length; b++) {
      const t = tani(E.hist[a].fp, E.hist[b].fp);
      if (t < .3) continue;
      c.strokeStyle = `rgba(244,244,242,${Math.min(.5, t * .8)})`; c.lineWidth = 1;
      c.beginPath(); c.moveTo(sx(val(AX, a)), sy(val(AY, a))); c.lineTo(sx(val(AX, b)), sy(val(AY, b))); c.stroke();
    }
    E.hist.forEach((g, k) => {
      const x = sx(val(AX, k)), y = sy(val(AY, k));
      const r = 4 + Math.max(0, Math.min(1, (g.mw - 150) / 350)) * 8;
      pontosDisp.push({ x, y, i: k });
      c.fillStyle = corTox(g.toxP); c.globalAlpha = .9; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); c.globalAlpha = 1;
      if (k === E.atual || k === E.hover) { c.strokeStyle = "#fff"; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r + 4, 0, 6.283); c.stroke(); }
    });
  }
  // ---- session graph, nodes are molecules, edges are similarity ----
  let nosGraf: { x: number; y: number; i: number }[] = [];
  function desenhaGrafo(): void {
    const { c, w, h } = graf; c.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2 + 6, R = Math.min(w, h) * .36;
    const n = E.hist.length; nosGraf = [];
    c.font = "9px ui-monospace, Menlo, monospace"; c.textAlign = "center";
    c.fillStyle = "rgba(244,244,242,.9)"; c.beginPath(); c.arc(cx, cy, 5, 0, 6.283); c.fill();
    c.fillStyle = "rgba(244,244,242,.55)"; c.fillText(ALVOS[E.alvo].davis, cx, cy + 17);
    const afs = E.hist.map(afDe);
    E.hist.forEach((g, k) => {
      const ang = -Math.PI / 2 + (k / Math.max(1, n)) * 6.2832, rr = R * (.55 + .45 * (1 - afs[k] / 100));
      nosGraf.push({ x: cx + Math.cos(ang) * rr, y: cy + Math.sin(ang) * rr, i: k });
    });
    nosGraf.forEach(p => { c.strokeStyle = `rgba(92,255,176,${.08 + .3 * afs[p.i] / 100})`; c.lineWidth = 1; c.beginPath(); c.moveTo(cx, cy); c.lineTo(p.x, p.y); c.stroke(); });
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      const t = tani(E.hist[a].fp, E.hist[b].fp);
      if (t < .3) continue;
      c.strokeStyle = `rgba(244,244,242,${Math.min(.6, t)})`; c.beginPath(); c.moveTo(nosGraf[a].x, nosGraf[a].y); c.lineTo(nosGraf[b].x, nosGraf[b].y); c.stroke();
    }
    nosGraf.forEach(p => {
      const g = E.hist[p.i], ativo = p.i === E.atual || p.i === E.hover;
      c.fillStyle = corTox(g.toxP); c.beginPath(); c.arc(p.x, p.y, ativo ? 6 : 4, 0, 6.283); c.fill();
      if (ativo) { c.strokeStyle = "#fff"; c.beginPath(); c.arc(p.x, p.y, 9, 0, 6.283); c.stroke(); }
    });
  }
  function pega(lista: { x: number; y: number; i: number }[], ev: MouseEvent, el: HTMLElement): number {
    const r = el.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    let best = -1, bd = 16;
    for (const p of lista) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p.i; } }
    return best;
  }
  const tip = $("tip");
  disp.cv.addEventListener("mousemove", ev => {
    E.hover = pega(pontosDisp, ev, disp.cv);
    if (E.hover >= 0) {
      const r = disp.cv.getBoundingClientRect(); const g = E.hist[E.hover];
      tip.style.display = "block"; tip.textContent = g.smiles; tip.style.left = Math.min(r.width - 270, ev.clientX - r.left + 12) + "px"; tip.style.top = (ev.clientY - r.top - 4 + disp.cv.offsetTop) + "px";
    } else tip.style.display = "none";
  });
  disp.cv.addEventListener("mouseleave", () => { E.hover = -1; tip.style.display = "none"; });
  disp.cv.addEventListener("click", ev => { const i = pega(pontosDisp, ev, disp.cv); if (i >= 0) inspeciona(i); });
  graf.cv.addEventListener("mousemove", ev => { E.hover = pega(nosGraf, ev, graf.cv); });
  graf.cv.addEventListener("mouseleave", () => { E.hover = -1; });
  graf.cv.addEventListener("click", ev => { const i = pega(nosGraf, ev, graf.cv); if (i >= 0) inspeciona(i); });

  // ---- grounding in real data ----
  const CORV = ["#5cffb0", "#7cc4ff", "#c58cff", "#ffb35b", "#ff7f9a"];
  const perfCache = new Map<string, Float32Array>();
  /** Afinidade prevista contra cada uma das 442 quinases do painel Davis. */
  function perfil(g: Guardada): Float32Array | null {
    const T = E.tri; if (!T) return null;
    const achado = perfCache.get(g.smiles); if (achado) return achado;
    const nomes: string[] = T.m.afinidade.proteinas;
    const out = new Float32Array(nomes.length);
    for (let i = 0; i < nomes.length; i++) out[i] = T.afinidade(g.u, i);
    perfCache.set(g.smiles, out);
    return out;
  }
  function montaVias(): void {
    if (!E.tri) return;
    const mols: MolVia[] = [], reais: RealVia[] = [];
    E.hist.slice(0, 4).forEach((g, i) => {
      const pf = perfil(g); if (!pf) return;
      const cor = CORV[i % CORV.length];
      mols.push({ id: "m" + i, rot: g.smiles.slice(0, 30), cor, idx: i, perfil: pf });
      const hits = ragMap.get(g.smiles);
      if (hits) hits.slice(0, 4).forEach((h, k) => reais.push({
        id: "r" + i + "_" + k,
        rot: (h.nome ? h.nome.toLowerCase() : h.id) + ", " + h.sim + "%",
        cor, de: "m" + i, forca: h.sim / 100,
      }));
    });
    vias.definir(mols, reais);
    viaSujo = true;
  }
  function pintaRag(smiles: string): void {
    const el = $("rag");
    const hits = ragMap.get(smiles);
    if (hits === undefined) { el.innerHTML = '<p class="nota">Generate a molecule to search ChEMBL.</p>'; return; }
    if (hits === null) { el.innerHTML = '<p class="nota">Searching ChEMBL for real molecules like this one.</p>'; return; }
    if (!hits.length) {
      el.innerHTML = '<p class="nota">Nothing in ChEMBL is 40 per cent similar to this molecule. For a generator that cuts both ways, it is new, and nothing measured supports it.</p>';
      return;
    }
    let html = "";
    for (const h of hits) {
      const at = ativMap.get(h.id + "|" + E.alvo);
      let medida = "";
      if (at && at.length) {
        const a = at[0];
        medida = `<span class="med">${a.tipo} ${a.valor != null ? a.valor : "?"} ${a.unidade || ""} on ${a.alvo}</span>`;
      }
      html += `<a class="achado" href="${linkMol(h.id)}" target="_blank" rel="noopener">
        <span class="sim">${h.sim}%</span>
        <span class="nm">${h.nome ? h.nome.toLowerCase() : h.id}${h.retirado ? " (withdrawn)" : ""}</span>
        <span class="fs">${rotuloFase(h.fase)}${h.ano ? ", " + h.ano : ""}</span>${medida}</a>`;
    }
    el.innerHTML = html + '<p class="nota">Fetched live from ChEMBL, the bioactivity database of the EMBL-EBI. The model wrote the molecule, these numbers were measured in a laboratory by someone else.</p>';
  }
  async function buscaReal(smiles: string): Promise<void> {
    if (!smiles || ragMap.has(smiles)) { pintaRag(smiles); return; }
    ragMap.set(smiles, null);
    if (E.smiles === smiles) pintaRag(smiles);
    const hits = await parecidas(smiles, 40, 6);
    if (!E.vivo) return;
    ragMap.set(smiles, hits);
    montaVias(); consSujo = true;
    if (E.smiles === smiles) pintaRag(smiles);
    if (!hits || !hits.length) return;
    const gene = ALVOS[E.alvo]?.davis;
    if (!gene) return;
    const idAlvo = await alvoDe(gene);
    if (!idAlvo || !E.vivo) return;
    for (const h of hits.slice(0, 3)) {
      const ch = h.id + "|" + E.alvo;
      if (ativMap.has(ch)) continue;
      const at = await atividades(h.id, idAlvo, 3);
      if (!E.vivo) return;
      ativMap.set(ch, at);
      if (E.smiles === smiles) pintaRag(smiles);
    }
  }

  const viasT = tela("vias");
  function trocaAba(q: "est" | "vias" | "cons"): void {
    aba = q;
    const r = raiz.querySelector(".bancada") as HTMLElement;
    r.classList.remove("aba-est", "aba-vias", "aba-cons");
    r.classList.add("aba-" + q);
    $("ab-est").classList.toggle("on", q === "est");
    $("ab-vias").classList.toggle("on", q === "vias");
    $("ab-cons").classList.toggle("on", q === "cons");
    ($("visor") as HTMLCanvasElement).hidden = q !== "est";
    ($("vias") as HTMLCanvasElement).hidden = q !== "vias";
    ($("consola") as HTMLCanvasElement).hidden = q !== "cons";
    viaSujo = true; consSujo = true;
  }
  $("ab-est").addEventListener("click", () => trocaAba("est"));
  $("ab-vias").addEventListener("click", () => trocaAba("vias"));
  $("ab-cons").addEventListener("click", () => trocaAba("cons"));
  trocaAba("cons");

  // ---- consola, o kit de eventos alimentado pela sessão ----
  const consCv = $<HTMLCanvasElement>("consola");
  // em alta enquanto está parado, mais leve enquanto gira
  const SUPER_PARADO = window.innerWidth > 1100 ? 2.4 : 1.5;
  const SUPER_MOV = 1;
  let consUlt = 0, movAntes = false, consPinta = true, consMov = false;
  // cada molécula roda uma volta inteira do anel, de 4,2 s, antes da próxima
  const VOLTA = 4200;
  let cicloAte = 0, giroCheio = true, feitio = 0;
  function indiceAlvo(nomes: string[]): number {
    const gene = ALVOS[E.alvo]?.davis || "";
    let i = nomes.indexOf(gene);
    if (i >= 0) return i;
    i = nomes.findIndex(n => n.replace(/\(.*$/, "") === gene);
    return i;
  }
  function montaConsola(): void {
    const T = E.tri;
    if (!T || !E.hist.length) { cena = null; return; }
    const nomes: string[] = T.m.afinidade.proteinas;
    const iAlvo = indiceAlvo(nomes);
    const lista: MolEvento[] = [];
    for (const g of [...E.hist].reverse()) {
      const pf = perfil(g); if (!pf) continue;
      let top = 0;
      for (let i = 1; i < pf.length; i++) if (pf[i] > pf[top]) top = i;
      let abaixo = 0;
      const vAlvo = iAlvo >= 0 ? pf[iAlvo] : pf[top];
      for (let i = 0; i < pf.length; i++) if (pf[i] < vAlvo) abaixo++;
      lista.push({
        smiles: g.smiles, sas: g.sas, toxP: g.toxP,
        afP: Math.round(abaixo / pf.length * 100),
        familia: familiaDe(nomes[top]), topKin: nomes[top],
        reais: (ragMap.get(g.smiles) || []).length,
      });
    }
    const r = consCv.getBoundingClientRect();
    const d = Math.min(2, window.devicePixelRatio || 1) * (consMov ? SUPER_MOV : SUPER_PARADO);
    cena = cenaConsola(consCv, lista, ALVOS[E.alvo]?.nome || "", Math.round(r.width * d), Math.round(r.height * d), feitio);
    consW = Math.round(r.width); consH = Math.round(r.height);
  }
  viasT.cv.addEventListener("mousemove", ev => {
    const r = viasT.cv.getBoundingClientRect();
    viaAceso = vias.achar(ev.clientX - r.left, ev.clientY - r.top);
  });
  viasT.cv.addEventListener("mouseleave", () => { viaAceso = -1; });

  // cartões flutuantes, entrada e recolher
  gsap.from([$("cartaoE")], {
    opacity: 0, y: 16, duration: .7, stagger: .09, ease: "power3.out", delay: .1, clearProps: "transform",
  });
  gsap.from(raiz.querySelector(".viz .abas"), { opacity: 0, y: 14, duration: .6, ease: "power3.out", delay: .3 });

  const CONSOLA = false as boolean;
  // o laboratório agora mostra só o círculo da criação
  const circ = montarCirculo($<HTMLCanvasElement>("circulo"));
  const fundo = montarFundo(raiz);
  const enquadra = () => { circ.medir(); fundo.enquadrar(circ.geo.cx, circ.geo.cy, circ.geo.R); };
  enquadra(); addEventListener("resize", enquadra);
  let feitas: Feita[] = [], chaveFeitas = "";
  const fonte = () => {
    const k = E.hist.length + (E.hist[0]?.smiles || "");
    if (k !== chaveFeitas) { chaveFeitas = k; feitas = E.hist.map(g => ({ smiles: g.smiles, sas: g.sas, toxP: g.toxP, af: afPercentil(g.u) })); }
    return { smiles: E.smiles, gerando: E.gerando, hist: feitas, alvo: ALVOS[E.alvo]?.davis || "", temp: E.temp };
  };
  let afold: Previsto | null = null, afoldDe = "";
  function buscaAF(): void {
    const d = ALVOS[E.alvo]?.davis; if (!d || d === afoldDe) return;
    afoldDe = d; afold = null;
    void previsto(d).then(p => { if (ALVOS[E.alvo]?.davis === afoldDe) { afold = p; pintaAF(); } });
    pintaAF();
  }
  function pintaAF(): void {
    const el = document.getElementById("afbox"); if (!el) return;
    el.innerHTML = afold
      ? `<span data-i18n="af.title"></span><b>${afold.id}</b><i>${afold.conf.toFixed(0)} <span data-i18n="af.conf"></span></i><a href="${afold.link}" target="_blank" rel="noopener" data-i18n="af.src"></a>`
      : "";
    aplicar(el);
  }
  function contexto(): Contexto | null {
    const g = E.hist[E.atual >= 0 ? E.atual : 0];
    if (!g) return null;
    const pr = propriedades(g.mol.atoms, g.mol.bonds);
    const hits = ragMap.get(g.smiles) || [];
    return {
      smiles: g.smiles, alvo: ALVOS[E.alvo].davis, alvoNome: ALVOS[E.alvo].nome, pdb: ALVOS[E.alvo].pdb,
      sas: g.sas, toxP: g.toxP, toxA: g.toxA, af: afPercentil(g.u),
      formula: pr.formula, mw: pr.mw, aneis: pr.aneis,
      bolso: (E.est?.bolso || []).map(r => `${r.nome}${r.num}`),
      reais: (hits || []).slice(0, 4).map(h => ({ nome: h.nome || h.id, sim: h.sim, fase: rotuloFase(h.fase) })),
      previsto: afold ? { id: afold.id, conf: afold.conf } : null,
    };
  }
  const dossie = montarDossie(raiz, contexto);
  const pararConfig = montarConfig(raiz.querySelector(".topo") as HTMLElement);
  const afEl = document.createElement("div"); afEl.id = "afbox"; dossie.el.prepend(afEl);
  buscaAF(); pintaAF();
  aplicar(raiz); aoTrocar(() => { aplicar(raiz); pintaAF(); });
  aoAjustar(a => { motorDens = a.densidade; });
  let motorDens = ajustes.densidade;

  let raf = 0;
  function laco(agora: number): void {
    if (!E.vivo) return;
    raf = requestAnimationFrame(laco);
    if (E.gerando && E.gen && agora >= E.proxTok) { E.proxTok = agora + 30; passo(agora); }
    if (E.mol) desenha2D(mctx, mw, mh, E.mol, agora, E.gerando ? E.novo : -1, 26); else mctx.clearRect(0, 0, mw, mh);
    desenhaDisp(); desenhaGrafo();
    giroCheio = agora >= cicloAte;
    circ.desenhar(agora, fonte());
    dossie.novaMolecula();
    if (CONSOLA && aba === "cons") {
      const r = consCv.getBoundingClientRect();
      if (consSujo || Math.round(r.width) !== consW || Math.round(r.height) !== consH) {
        consSujo = false; montaConsola(); consPinta = true;
      }
      if (cena) {
        const dt = consT ? Math.min(.05, (agora - consT) / 1000) : .016;
        consT = agora;
        giroCheio = agora >= cicloAte;
        const rodando = E.gerando || !giroCheio;
        const alvo = rodando ? 1 : 0;
        const taxa = rodando ? 1 / .9 : 1 / 1.5;
        const falta = alvo - consR;
        consR += Math.sign(falta) * Math.min(Math.abs(falta), taxa * dt);
        const v = consR * consR * (3 - 2 * consR);
        consQ += v;
        // a consola desenha a 30 quadros, de sobra para uma rotação lenta,
        // e assim sobra tempo de processador para o resto da página
        const mexendo = v > .001;
        // troca de resolução só quando a rotação de fato começa ou termina
        if (mexendo !== movAntes) { movAntes = mexendo; consMov = mexendo; consSujo = true; }
        if ((mexendo && agora - consUlt >= 32) || consPinta) {
          consUlt = agora; consPinta = false;
          cena.render(Math.floor(consQ) % cena.frames);
        }
      }
    }
    if (aba === "vias") {
      if (viaSujo || viasT.w !== viaW || viasT.h !== viaH) {
        viaW = viasT.w; viaH = viasT.h; viaSujo = false;
        vias.dispor(viaW, viaH);
      }
      vias.desenhar(viasT.c, viasT.w, viasT.h, agora, viaAceso);
    }
    if (E.hover !== E.hoverVisto) {
      E.hoverVisto = E.hover;
      [...$("tiras").children].forEach((b, k) => b.setAttribute("data-hover", String(k === E.hover)));
    }
    if (!E.gerando && E.seq && E.modelo && E.fim && giroCheio && agora - E.fim > 700) comeca();
  }
  raf = requestAnimationFrame(laco);

  // ---- weights ----
  (async () => {
    try {
      const [meta, resp] = await Promise.all([
        fetch(BASE + "molgpt.json").then(r => { if (!r.ok) throw new Error("json " + r.status); return r.json(); }),
        fetch(BASE + "molgpt.b64.txt").then(r => { if (!r.ok) throw new Error("weights " + r.status); return r.text(); }),
      ]);
      const buf = deBase64(resp);
      if (buf.byteLength !== meta.n_params * 2) throw new Error("unexpected size, " + buf.byteLength);
      E.modelo = new MolGPT(meta, decodeF16(buf));
      const [tm, ttxt] = await Promise.all([
        fetch(BASE + "triagem.json").then(r => { if (!r.ok) throw new Error("screening " + r.status); return r.json(); }),
        fetch(BASE + "triagem.b64.txt").then(r => { if (!r.ok) throw new Error("screening weights " + r.status); return r.text(); }),
      ]);
      E.tri = new Triagem(tm, decodeF16(deBase64(ttxt)));
      vias.kinome(E.tri.m.afinidade.proteinas);
      if (!E.vivo) return;
      ($("gerar") as HTMLButtonElement).disabled = false; setEstado("Ready", false); comeca();
    } catch (err) { setEstado("Weights did not load", false); chips("Failed, " + (err as Error).message, false); }
  })();
  void carregaAlvo(0);
  $("alvo").addEventListener("change", buscaAF);

  return () => {
    fundo.parar(); dossie.parar(); pararConfig(); removeEventListener("resize", enquadra);
    E.vivo = false; cancelAnimationFrame(raf); ro.disconnect(); disp.ro.disconnect(); graf.ro.disconnect(); visor.destruir(); gsap.killTweensOf("*");
  };
}
