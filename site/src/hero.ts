import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ruido, esfera, cerebro, cerebroReal, celula, molecula, proteina, dna, pintar, Forma } from "./shapes";
import { NAME } from "./brand";

gsap.registerPlugin(ScrollTrigger);

// três inibidores de quinase de verdade, uma variação para cada
const MOLECULAS = [
  "Cc1ccc(NC(=O)c2ccc(CN3CCN(C)CC3)cc2)cc1Nc1nccc(-c2cccnc2)n1",
  "COc1cc2ncnc(Nc3ccc(F)c(Cl)c3)c2cc1OCCCN1CCOCC1",
  "C#Cc1cccc(Nc2ncnc3cc(OCCOC)c(OCCOC)cc23)c1",
];
const VARIANTES = 3;
const DUR = 3.0, FASE = .45;   // ida ao ruído e volta, em segundos
const ESPERA = 10000;          // tempo entre uma troca e a próxima
const VIAGEM = .85;            // a linha longa leva isso para alcançar o ponto
const PARADO = 2.0;            // e fica conectada isso, com o texto
const CORES = ["#2ee6d6", "#34c8f0", "#4da3ff", "#7b8bff", "#9b7bff", "#c46bff", "#ff6bd6", "#ff7f9a", "#ff8f6a", "#ffb35b", "#f4f4f2"];

const ETAPAS = [
  { rot: "Starting point", t: "A space of <span class='grad'>everything</span>.", s: "Every molecule that could be written, before any choice is made." },
  { rot: "The question", t: "Ask the <span class='grad'>question</span>.", s: "Which molecule could fit this problem?" },
  { rot: "The answer", t: "Write the <span class='grad'>molecule</span>.", s: "Atom by atom, in your browser, with no server." },
  { rot: "Where it acts", t: "Find the <span class='grad'>target</span>.", s: "The lab shows the pocket where it could act." },
  { rot: "Where it lands", t: "Reach the <span class='grad'>cell</span>.", s: "A target is a protein inside something alive." },
  { rot: "What holds it together", t: "Read the <span class='grad'>code</span>.", s: "From DNA to SMILES, a language a model can learn to read." },
];

/** Legendas finas presas a uma partícula, uma por etapa. */
const MARCAS: { txt: string; cor: number | null; alvo: [number, number, number] }[][] = [
  [{ txt: "Chemical space", cor: null, alvo: [-1.0, .35, 0] },
   { txt: "249k training molecules", cor: null, alvo: [.45, .95, 0] },
   { txt: "SMILES vocabulary", cor: null, alvo: [.6, -.8, 0] }],
  [{ txt: "Four layer transformer", cor: null, alvo: [-1.15, .15, 0] },
   { txt: "819,328 parameters", cor: null, alvo: [.3, 1.0, 0] }],
  [{ txt: "Aromatic ring", cor: null, alvo: [-1.25, -.1, 0] },
   { txt: "Hinge binder", cor: null, alvo: [.05, .55, 0] },
   { txt: "Solubilising tail", cor: null, alvo: [1.25, -.25, 0] }],
  [{ txt: "Kinase domain", cor: null, alvo: [-.95, .55, 0] },
   { txt: "Binding pocket", cor: null, alvo: [.85, -.6, 0] }],
  [{ txt: "Nucleus", cor: 2, alvo: [-.26, .30, .1] },
   { txt: "Mitochondrion", cor: 6, alvo: [-.78, .52, .2] },
   { txt: "Membrane", cor: 0, alvo: [-1.3, -.45, 0] }],
  [{ txt: "Base pairing", cor: null, alvo: [-.35, 1.25, 0] },
   { txt: "Read as text", cor: null, alvo: [.35, -1.25, 0] }],
];

/** Fração de cada trecho em que a forma fica parada. */
const PAUSA = .34;
const RAIO = 118;      // alcance do mouse, em pixels
const FORCA = 430;     // empurrão do mouse, em pixels por segundo
const KMOLA = 46, CMOLA = 5.4;

export function montarHero(raiz: HTMLElement): () => void {
  const leve = window.innerWidth < 760;
  const N = leve ? 9000 : 22000;
  const fabrica: ((k: number) => Forma)[] = [
    () => pintar(esfera(N), .25),
    () => pintar(cerebro(N), .6),
    (k: number) => pintar(molecula(N, MOLECULAS[k % MOLECULAS.length]), 0),
    () => pintar(proteina(N), 1.1),
    () => celula(N),
    () => pintar(dna(N), 1.57),
  ];
  const formas: Forma[] = fabrica.map((f, k) => f(k));
  const S = formas.length;

  raiz.innerHTML = `
  <canvas id="fundo" aria-hidden="true"></canvas>
  <nav class="nav"><a class="marca" href="#">${NAME}</a>
    <div class="acoes"><a class="btn suave" href="https://github.com/Samuelpedroso-dev/molgpt" target="_blank" rel="noopener">Method</a><a class="btn cheio" href="#bancada">Enter the lab</a></div></nav>
  <header class="trilha" id="trilha"><div class="palco">
    <div class="pontos" aria-hidden="true">${formas.map(() => "<i></i>").join("")}</div>
    <p class="etapa" id="etapa"></p><h1 id="titulo"></h1><p class="sub" id="sub"></p>
    <div class="rolar" id="rolar" aria-hidden="true"><span class="rato"><i></i></span><span class="rotulo">Scroll to transform</span></div>
    </div></header>
  <main class="corpo">
    <section class="sec"><span class="tag">What it is</span>
      <p class="lead">A small GPT that <span class="grad">writes</span> molecules and runs entirely in your browser.</p>
      <div class="passos">
        <div><small>1</small><h3>Pick a target</h3><p>One of the kinases from the Davis set, with a 3D structure so you can see the protein.</p></div>
        <div><small>2</small><h3>Watch it write</h3><p>The model decides one symbol at a time. You see the graph grow at its own pace.</p></div>
        <div><small>3</small><h3>See where it acts</h3><p>The lab highlights the binding pocket and shows what screening thinks of the candidate.</p></div>
      </div></section>
    <section class="sec claro"><span class="tag">Measured, not promised</span>
      <p class="lead">Every number comes from data the model has <span class="grad">never seen</span>.</p>
      <div class="num">
        <div><b>819K</b><span>parameters in a four layer transformer</span></div>
        <div><b>92.4%</b><span>valid molecules by RDKit, at temperature 0.6</span></div>
        <div><b>99.8%</b><span>novel compared with the 249 thousand it trained on</span></div>
        <div><b>3 ms</b><span>per token, straight in the browser</span></div>
      </div></section>
    <section class="sec"><span class="tag">Limits</span>
      <div class="limite"><p class="lead" style="max-width:20ch">What this is not.</p>
      <p>The model writes plausible molecules. The three screening models rank candidates, and they are good for discarding bad ones, not for pointing at good ones.</p>
      <p>No number here proves that a molecule binds a protein, can be made, or is safe. Only a laboratory can answer that.</p></div></section>
    <section class="sec fim"><span class="tag">The lab</span>
      <p class="lead">Choose a protein and ask for a <span class="grad">molecule</span>.</p>
      <a class="btn cheio" href="#bancada">Enter the lab</a></section>
    <footer class="rodape"><span>${NAME}, by Samuel Pedroso. MIT license.</span><a href="https://github.com/Samuelpedroso-dev/molgpt" target="_blank" rel="noopener">Code and methods</a></footer>
  </main>`;

  const cv = raiz.querySelector("#fundo") as HTMLCanvasElement;
  const ctx = cv.getContext("2d")!;
  const trilha = raiz.querySelector("#trilha") as HTMLElement;
  const etapaEl = raiz.querySelector("#etapa") as HTMLElement;
  const tituloEl = raiz.querySelector("#titulo") as HTMLElement;
  const subEl = raiz.querySelector("#sub") as HTMLElement;
  const rolarEl = raiz.querySelector("#rolar") as HTMLElement;
  const pts = [...raiz.querySelectorAll(".pontos i")] as HTMLElement[];

  let W = 0, H = 0, dpr = 1;
  const medir = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  medir();
  window.addEventListener("resize", medir);

  const sem = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fase = new Float32Array(N), tam = new Float32Array(N);
  const faseB = new Float32Array(N), ritmo = new Float32Array(N), bri = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    fase[i] = Math.random() * 6.283;
    faseB[i] = Math.random() * 6.283;
    ritmo[i] = 1.1 + Math.random() * 2.6;
    const u = Math.random();
    tam[i] = u < .035 ? 1.9 + Math.random() * 1.4 : .55 + u * 1.05;
  }
  const sx = new Float32Array(N), sy = new Float32Array(N), zz = new Float32Array(N), cc = new Uint8Array(N);
  // deslocamento do espalhar no mouse, com mola de volta
  const ox = new Float32Array(N), oy = new Float32Array(N), oz = new Float32Array(N);
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N);

  const balde: Int32Array[] = [];
  for (let c = 0; c < 11; c++) balde.push(new Int32Array(N));
  const quant = new Int32Array(11);

  // rede de ligações própria de cada estrutura
  const NH = leve ? 130 : 360;
  const hubs: number[] = [];
  for (let i = 0; i < NH; i++) hubs.push(Math.floor(Math.random() * N));
  function tecer(f: Forma): Int32Array {
    const par: number[] = [];
    const visto = new Set<number>();
    for (let a = 0; a < NH; a++) {
      const ia = hubs[a] * 3;
      let d1 = 1e9, d2 = 1e9, d3 = 1e9, j1 = -1, j2 = -1, j3 = -1;
      for (let b = 0; b < NH; b++) {
        if (a === b) continue;
        const ib = hubs[b] * 3;
        const dx = f.p[ia] - f.p[ib], dy = f.p[ia + 1] - f.p[ib + 1], dz = f.p[ia + 2] - f.p[ib + 2];
        const d = dx * dx + dy * dy + dz * dz;
        if (d < d1) { d3 = d2; j3 = j2; d2 = d1; j2 = j1; d1 = d; j1 = hubs[b]; }
        else if (d < d2) { d3 = d2; j3 = j2; d2 = d; j2 = hubs[b]; }
        else if (d < d3) { d3 = d; j3 = hubs[b]; }
      }
      for (const j of [j1, j2, j3]) {
        if (j < 0) continue;
        const lo = Math.min(hubs[a], j), hi = Math.max(hubs[a], j);
        const ch = lo * 100000 + hi;
        if (lo === hi || visto.has(ch)) continue;
        visto.add(ch); par.push(lo, hi);
      }
    }
    return Int32Array.from(par);
  }
  let redes: Int32Array[] = formas.map(tecer);

  // nuvem de ruído por onde a forma passa ao trocar de variação
  const RUIDO = ruido(N);
  for (let i = 0; i < N; i++) {
    RUIDO.p[i * 3] *= .33; RUIDO.p[i * 3 + 1] *= .56; RUIDO.p[i * 3 + 2] *= .50;
  }

  // variações guardadas de cada família, construídas sem travar a abertura
  const variantes: Forma[][] = formas.map(f => [f]);
  interface Troca { a: Forma; b: Forma | null; t: number; idx: number }
  const estado: Troca[] = formas.map(f => ({ a: f, b: null, t: -1, idx: 0 }));
  let fila: number[] = [];
  for (let k = 1; k < VARIANTES; k++) for (let e = 0; e < formas.length; e++) fila.push(e);
  let tarefa = 0;
  function moer(): void {
    if (tarefa >= fila.length) return;
    const e = fila[tarefa++];
    if (e === 1) {
      // o cérebro varia deformando a nuvem de verdade, não sorteando outro
      const base = variantes[1][0];
      const sem2 = variantes[1].length * 2.3;
      const g: Forma = { p: new Float32Array(base.p.length), c: Uint8Array.from(base.c) };
      for (let i = 0; i < N; i++) {
        const x = base.p[i * 3], y = base.p[i * 3 + 1], z = base.p[i * 3 + 2];
        const d = .06 * Math.sin(x * 3.1 + sem2) * Math.sin(y * 2.7 - sem2)
          + .032 * Math.sin(y * 5.3 + z * 2.1 + sem2 * 2);
        g.p[i * 3] = x * (1 + d) + .025 * Math.sin(y * 4 + sem2);
        g.p[i * 3 + 1] = y * (1 + d * .8);
        g.p[i * 3 + 2] = z * (1 + d * 1.25);
      }
      variantes[1].push(g);
    } else {
      variantes[e].push(fabrica[e](variantes[e].length));
    }
    setTimeout(moer, 90);
  }
  setTimeout(moer, 700);

  // cada legenda se prende à partícula certa daquela forma
  function ancorar(f: Forma, cor: number | null, a: [number, number, number]): number {
    let melhor = -1, md = 1e9;
    for (let i = 0; i < N; i += 2) {
      if (cor !== null && f.c[i] !== cor) continue;
      const dx = f.p[i * 3] - a[0], dy = f.p[i * 3 + 1] - a[1], dz = f.p[i * 3 + 2] - a[2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < md) { md = d; melhor = i; }
    }
    return melhor < 0 ? 0 : melhor;
  }
  const ancoras: number[][] = MARCAS.map((lista, k) =>
    lista.map(m => ancorar(formas[k], m.cor, m.alvo)));

  // o cérebro de verdade entra assim que chega
  cerebroReal(N).then(f => {
    if (!f) return;
    const b = pintar(f, .62);
    variantes[1] = [b];
    estado[1] = { a: b, b: null, t: -1, idx: 0 };
    formas[1] = b;
    redes[1] = tecer(b);
    ancoras[1] = MARCAS[1].map(m => ancorar(b, m.cor, m.alvo));
  });

  let prog = 0, vel = 0, alvoProg = 0, scrollProg = 0;
  let mx = 0, my = 0, tmx = 0, tmy = 0, etapaAtual = -1;
  let pmx = -9999, pmy = -9999, mouseVivo = 0;
  let ultimoScroll = performance.now(), ultimaTroca = performance.now();

  // duas sondas: disparam uma linha longa, prendem num ponto, mostram o texto e saem
  interface Sonda { de: number; para: number; t: number; preso: boolean; espera: number; txt: number; cor: number }
  const SONDAS: Sonda[] = [
    { de: 0, para: 0, t: 1, preso: true, espera: PARADO, txt: 0, cor: 0 },
    { de: 0, para: 0, t: 1, preso: true, espera: PARADO * 1.7, txt: 1, cor: 9 },
  ];

  function trocar(k: number): void {
    const lista = variantes[k];
    if (lista.length < 2) return;
    const st = estado[k];
    if (st.t >= 0) return;
    st.idx = (st.idx + 1) % lista.length;
    st.b = lista[st.idx];
    st.t = 0;
  }
  const suave = (u: number): number => u * u * u * (u * (u * 6 - 15) + 10);
  function pesos(st: Troca): [number, number, number] {
    if (st.t < 0) return [1, 0, 0];
    if (st.t < FASE) { const w = suave(st.t / FASE); return [1 - w, w, 0]; }
    const w = suave((st.t - FASE) / (1 - FASE)); return [0, 1 - w, w];
  }
  const quieto = (st: Troca): number => st.t < 0 ? 1 : 1 - Math.sin(Math.PI * st.t);

  function texto(i: number): void {
    if (i === etapaAtual) return;
    etapaAtual = i;
    pts.forEach((p, k) => p.classList.toggle("on", k === i));
    const e = ETAPAS[i];
    gsap.killTweensOf([etapaEl, tituloEl, subEl]);
    gsap.to([etapaEl, tituloEl, subEl], {
      opacity: 0, y: 10, duration: .16, ease: "power1.in",
      onComplete: () => {
        etapaEl.textContent = e.rot; tituloEl.innerHTML = e.t; subEl.textContent = e.s;
        gsap.fromTo([etapaEl, tituloEl, subEl], { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .5, stagger: .05, ease: "power3.out" });
      },
    });
  }
  texto(0);

  const st = ScrollTrigger.create({
    trigger: trilha, start: "top top", end: "bottom bottom",
    onUpdate: self => {
      scrollProg = self.progress;
      ultimoScroll = performance.now();
      rolarEl.classList.toggle("sumiu", self.progress > .01);
    },
  });

  const onMove = (e: PointerEvent) => {
    tmx = e.clientX / W - .5; tmy = e.clientY / H - .5;
    pmx = e.clientX; pmy = e.clientY; mouseVivo = performance.now();
  };
  const onOut = () => { pmx = -9999; pmy = -9999; };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerleave", onOut);

  // revelação e parallax das seções
  const revela: gsap.core.Tween[] = [];
  raiz.querySelectorAll(".corpo .lead, .corpo .passos div, .corpo .num div, .corpo .limite p, .corpo .btn").forEach(el => {
    revela.push(gsap.from(el, { opacity: 0, y: 28, duration: .8, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } }));
  });
  raiz.querySelectorAll(".corpo .sec").forEach(sec => {
    const prof: [string, number][] = [[".tag", -70], [".lead", -34], [".passos", 26], [".num", 26], [".limite", 22]];
    for (const [sel, dy] of prof) {
      const el = sec.querySelector(sel);
      if (!el) continue;
      revela.push(gsap.fromTo(el, { y: -dy }, {
        y: dy, ease: "none",
        scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: .6 },
      }));
    }
  });

  let raf = 0, t0 = performance.now();
  function quadro(agora: number): void {
    const dt = Math.min(.04, (agora - t0) / 1000); t0 = agora;

    alvoProg = scrollProg * (S - 1);

    // mola: acelera, desacelera e para
    if (sem) { prog = alvoProg; vel = 0; }
    else {
      vel += ((alvoProg - prog) * 112 - vel * 21.6) * dt;
      prog += vel * dt;
    }

    // de tempos em tempos a forma vira ruído e remonta noutra variação da mesma família
    const etapaViva = Math.round(Math.max(0, Math.min(S - 1, prog)));
    if (!sem && agora - ultimoScroll > 2200 && agora - ultimaTroca > ESPERA) {
      trocar(etapaViva); ultimaTroca = agora;
    }
    for (let k = 0; k < S; k++) {
      const st = estado[k];
      if (st.t < 0) continue;
      st.t += dt / DUR;
      if (st.t >= 1) {
        st.t = -1; st.a = st.b!; st.b = null;
        formas[k] = st.a; redes[k] = tecer(st.a);
        ancoras[k] = MARCAS[k].map(m => ancorar(st.a, m.cor, m.alvo));
      }
    }

    mx += (tmx - mx) * .05; my += (tmy - my) * .05;

    const s = Math.max(0, Math.min(S - 1, prog));
    const i = Math.min(S - 2, Math.floor(s));
    const bruto = s - i;
    const u = Math.max(0, Math.min(1, (bruto - PAUSA) / (1 - 2 * PAUSA)));
    const e = u * u * u * (u * (u * 6 - 15) + 10);
    texto(Math.round(s));

    const stA = estado[i], stB = estado[i + 1];
    const [wa0, wr0, wb0] = pesos(stA), [wa1, wr1, wb1] = pesos(stB);
    const A0 = stA.a, A1 = stA.b ?? stA.a, B0 = stB.a, B1 = stB.b ?? stB.a;
    const corA = stA.t >= FASE ? A1 : A0, corB = stB.t >= FASE ? B1 : B0;
    const t = agora / 1000;
    // giro preso perto da frente, no máximo cerca de 45 graus
    const yaw = (-.26 + s * .105) + (sem ? 0 : Math.sin(t * .16) * .17) + mx * .30;
    const pit = (sem ? 0 : Math.sin(t * .11) * .06) + my * .26 - .05;
    const cy_ = Math.cos(yaw), sy_ = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
    const sc = Math.min(W, H) * (W < 760 ? .32 : .335);
    const cx0 = W * (W < 760 ? .5 : .665), cy0 = H * (W < 760 ? .32 : .42);
    const amp = Math.sin(Math.PI * e) * .40;
    const temMouse = agora - mouseVivo < 2200 && pmx > -999;
    const R2 = RAIO * RAIO, inv = 1 / sc;

    quant.fill(0);
    let bx0 = 1e9, bx1 = -1e9;
    for (let q = 0; q < N; q++) {
      const q3 = q * 3;
      // empurrão do mouse na posição que a partícula tinha no quadro anterior
      if (temMouse) {
        const ex = sx[q] - pmx, ey = sy[q] - pmy;
        const d2 = ex * ex + ey * ey;
        if (d2 < R2) {
          const d = Math.sqrt(d2) || 1;
          const g = (1 - d / RAIO) * FORCA * inv;
          vx[q] += (ex / d * g) + (Math.random() - .5) * g * 1.7;
          vy[q] += (-ey / d * g) + (Math.random() - .5) * g * 1.7;
          vz[q] += (Math.random() - .5) * g * 2.1;
        }
      }
      // mola de volta ao lugar certo
      vx[q] += (-KMOLA * ox[q] - CMOLA * vx[q]) * dt;
      vy[q] += (-KMOLA * oy[q] - CMOLA * vy[q]) * dt;
      vz[q] += (-KMOLA * oz[q] - CMOLA * vz[q]) * dt;
      ox[q] += vx[q] * dt; oy[q] += vy[q] * dt; oz[q] += vz[q] * dt;

      const ax = wa0 * A0.p[q3] + wr0 * RUIDO.p[q3] + wb0 * A1.p[q3];
      const ay = wa0 * A0.p[q3 + 1] + wr0 * RUIDO.p[q3 + 1] + wb0 * A1.p[q3 + 1];
      const az = wa0 * A0.p[q3 + 2] + wr0 * RUIDO.p[q3 + 2] + wb0 * A1.p[q3 + 2];
      const bx2 = wa1 * B0.p[q3] + wr1 * RUIDO.p[q3] + wb1 * B1.p[q3];
      const by2 = wa1 * B0.p[q3 + 1] + wr1 * RUIDO.p[q3 + 1] + wb1 * B1.p[q3 + 1];
      const bz2 = wa1 * B0.p[q3 + 2] + wr1 * RUIDO.p[q3 + 2] + wb1 * B1.p[q3 + 2];
      let x = ax + (bx2 - ax) * e + ox[q];
      let y = ay + (by2 - ay) * e + oy[q];
      let z = az + (bz2 - az) * e + oz[q];
      if (!sem) {
        const ph = fase[q] + t * 2.4;
        const lat = .015 + amp;
        const s1 = Math.sin(ph), c1 = Math.cos(ph * 1.3);
        x += s1 * lat; y += c1 * lat; z += s1 * c1 * lat;
      }
      const x1 = x * cy_ + z * sy_, z1 = -x * sy_ + z * cy_;
      const y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      const pers = 3.4 / (3.4 + z2);
      sx[q] = cx0 + x1 * pers * sc; sy[q] = cy0 - y1 * pers * sc; zz[q] = pers;
      bri[q] = .52 + .48 * Math.sin(faseB[q] + t * ritmo[q]);
      const c = e < .5 ? corA.c[q] : corB.c[q];
      cc[q] = c;
      balde[c][quant[c]++] = q;
      if (sx[q] < bx0) bx0 = sx[q];
      if (sx[q] > bx1) bx1 = sx[q];
    }

    ctx.clearRect(0, 0, W, H);

    // ligações, as da estrutura que sai e as da que entra
    const parada = 1 - Math.sin(Math.PI * e);
    const lim = Math.min(W, H) * .3;
    const corte = [lim * .34, lim * .64, lim];
    ctx.lineWidth = .7;
    for (const [rede, mist] of [[redes[i], (1 - e) * quieto(stA)], [redes[i + 1], e * quieto(stB)]] as [Int32Array, number][]) {
      const NL = rede.length / 2;
      if (!NL || mist < .02) continue;
      const forca = (parada * .72 + .28) * mist;
      for (let faixa = 0; faixa < 3; faixa++) {
        ctx.strokeStyle = CORES[2 + faixa * 3];
        ctx.globalAlpha = (.36 - faixa * .1) * forca;
        const d0 = faixa ? corte[faixa - 1] * corte[faixa - 1] : 0;
        const d1 = corte[faixa] * corte[faixa];
        ctx.beginPath();
        for (let l = 0; l < NL; l++) {
          const a = rede[l * 2], b = rede[l * 2 + 1];
          const dx = sx[a] - sx[b], dy = sy[a] - sy[b];
          const d = dx * dx + dy * dy;
          if (d < d0 || d >= d1) continue;
          ctx.moveTo(sx[a], sy[a]); ctx.lineTo(sx[b], sy[b]);
        }
        ctx.stroke();
      }
    }

    for (let c = 0; c < 11; c++) {
      const lista = balde[c], m = quant[c];
      if (!m) continue;
      ctx.fillStyle = CORES[c];
      for (let n = 0; n < m; n++) {
        const q = lista[n];
        const z = zz[q];
        ctx.globalAlpha = Math.max(.07, Math.min(1, z * z * .95 * (.42 + .72 * bri[q])));
        const r = tam[q] * z;
        ctx.fillRect(sx[q], sy[q], r, r);
      }
    }

    // sondas: linha longa que prende num ponto, mostra o texto e parte para outro
    const et = Math.round(s);
    const perto = 1 - Math.min(1, Math.abs(s - et) * 3.2);
    const viva = parada * perto * Math.min(quieto(stA), quieto(stB));
    const lista = MARCAS[et];
    function novoAlvo(atual: number): number {
      let melhor = hubs[(Math.random() * NH) | 0], md = -1;
      for (let k = 0; k < 7; k++) {
        const c = hubs[(Math.random() * NH) | 0];
        const dx = sx[c] - sx[atual], dy = sy[c] - sy[atual];
        const d = dx * dx + dy * dy;
        if (d > md) { md = d; melhor = c; }
      }
      return melhor;
    }
    if (!leve) {
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textBaseline = "middle";
      for (let n = 0; n < SONDAS.length; n++) {
        const so = SONDAS[n];
        if (!so.para) { so.de = hubs[(n * 37) % NH]; so.para = novoAlvo(so.de); }
        if (so.preso) {
          so.espera -= dt;
          if (so.espera <= 0) {
            so.de = so.para; so.para = novoAlvo(so.de);
            so.t = 0; so.preso = false;
            so.txt = lista.length ? (so.txt + SONDAS.length) % lista.length : 0;
          }
        } else {
          so.t += dt / VIAGEM;
          if (so.t >= 1) { so.t = 1; so.preso = true; so.espera = PARADO; }
        }
        if (viva < .05) continue;
        const ax = sx[so.de], ay = sy[so.de];
        const u = so.preso ? 1 : suave(so.t);
        const px = ax + (sx[so.para] - ax) * u, py = ay + (sy[so.para] - ay) * u;
        ctx.strokeStyle = CORES[so.cor];
        ctx.lineWidth = 1;
        ctx.globalAlpha = viva * (so.preso ? .62 : .82);
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(px, py); ctx.stroke();
        ctx.globalAlpha = viva * .85;
        ctx.beginPath(); ctx.arc(px, py, so.preso ? 3.6 : 2.2, 0, 6.2832); ctx.stroke();
        if (!so.preso || !lista.length) continue;
        const fade = Math.max(0, Math.min(1, Math.min(so.espera / .35, (PARADO - so.espera) / .35)));
        if (fade < .03 || py < 46 || py > H - 26) continue;
        const txt = lista[so.txt].txt;
        const larg = ctx.measureText(txt).width;
        let lado = px > (bx0 + bx1) / 2 ? 1 : -1;
        if (lado > 0 && bx1 + larg + 46 > W - 14) lado = -1;
        const fx = lado > 0 ? Math.min(bx1 + 26, W - 22 - larg) : Math.max(bx0 - 26, 22 + larg);
        const fy = py - 16;
        ctx.globalAlpha = viva * fade * .45;
        ctx.strokeStyle = "#8a8f99"; ctx.lineWidth = .8;
        ctx.beginPath();
        ctx.moveTo(px + lado * 6, py); ctx.lineTo(px + lado * 22, fy); ctx.lineTo(fx, fy);
        ctx.stroke();
        ctx.globalAlpha = viva * fade * .78;
        ctx.fillStyle = "#c9ced8";
        ctx.textAlign = lado > 0 ? "left" : "right";
        ctx.fillText(txt, fx + lado * 7, fy);
      }
      ctx.textAlign = "left";
    }

    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(quadro);
  }
  raf = requestAnimationFrame(quadro);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", medir);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerleave", onOut);
    st.kill();
    revela.forEach(r => { r.scrollTrigger?.kill(); r.kill(); });
    gsap.killTweensOf([etapaEl, tituloEl, subEl]);
  };
}
