import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { esfera, cerebro, molecula, proteina, dna, pintar, Forma } from "./shapes";
import { NAME } from "./brand";

gsap.registerPlugin(ScrollTrigger);

const IMATINIBE = "Cc1ccc(NC(=O)c2ccc(CN3CCN(C)CC3)cc2)cc1Nc1nccc(-c2cccnc2)n1";
const CORES = ["#2ee6d6", "#34c8f0", "#4da3ff", "#7b8bff", "#9b7bff", "#c46bff", "#ff6bd6", "#ff7f9a", "#ff8f6a", "#ffb35b", "#f4f4f2"];

const ETAPAS = [
  { rot: "Starting point", t: "A space of <span class='grad'>everything</span>.", s: "Every molecule that could be written, before any choice is made." },
  { rot: "The question", t: "Ask the <span class='grad'>question</span>.", s: "Which molecule could fit this problem?" },
  { rot: "The answer", t: "Write the <span class='grad'>molecule</span>.", s: "Atom by atom, in your browser, with no server." },
  { rot: "Where it acts", t: "Find the <span class='grad'>target</span>.", s: "The lab shows the pocket where it could act." },
  { rot: "What holds it together", t: "Read the <span class='grad'>code</span>.", s: "From DNA to SMILES, a language a model can learn to read." },
];

/** Fração de cada trecho de rolagem em que a forma fica parada, antes e depois do morph. */
const PAUSA = .33;

export function montarHero(raiz: HTMLElement): () => void {
  const leve = window.innerWidth < 760;
  const N = leve ? 9000 : 22000;
  const formas: Forma[] = [
    pintar(esfera(N), .25),
    pintar(cerebro(N), .6),
    pintar(molecula(N, IMATINIBE), 0),
    pintar(proteina(N), 1.1),
    pintar(dna(N), 1.57),
  ];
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
  const fase = new Float32Array(N);
  const tam = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    fase[i] = Math.random() * 6.283;
    const u = Math.random();
    tam[i] = u < .035 ? 1.9 + Math.random() * 1.5 : .55 + u * 1.05;
  }
  const sx = new Float32Array(N), sy = new Float32Array(N), cc = new Uint8Array(N), zz = new Float32Array(N);

  // baldes por cor, para desenhar tudo com uma troca de cor por quadro
  const balde: Int32Array[] = [];
  for (let c = 0; c < 11; c++) balde.push(new Int32Array(N));
  const quant = new Int32Array(11);

  // rede de ligações: pares fixos de partículas, calculados na forma de abertura
  const base = formas[0];
  const NH = leve ? 110 : 300;
  const hubs: number[] = [];
  for (let i = 0; i < NH; i++) hubs.push(Math.floor(Math.random() * N));
  const laco: number[] = [];
  const vistos = new Set<number>();
  for (let a = 0; a < NH; a++) {
    const ia = hubs[a] * 3;
    let d1 = 1e9, d2 = 1e9, j1 = -1, j2 = -1;
    for (let b = 0; b < NH; b++) {
      if (a === b) continue;
      const ib = hubs[b] * 3;
      const dx = base.p[ia] - base.p[ib], dy = base.p[ia + 1] - base.p[ib + 1], dz = base.p[ia + 2] - base.p[ib + 2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < d1) { d2 = d1; j2 = j1; d1 = d; j1 = hubs[b]; }
      else if (d < d2) { d2 = d; j2 = hubs[b]; }
    }
    for (const j of [j1, j2]) {
      if (j < 0) continue;
      const lo = Math.min(hubs[a], j), hi = Math.max(hubs[a], j);
      const chave = lo * 100000 + hi;
      if (lo === hi || vistos.has(chave)) continue;
      vistos.add(chave);
      laco.push(lo, hi);
    }
  }
  const NL = laco.length / 2;

  let prog = 0, alvoProg = 0, scrollProg = 0, mx = 0, my = 0, tmx = 0, tmy = 0, etapaAtual = -1;
  let ocioso = false, ocioAlvo = 0, ocioDir = 1, ocioQuando = 0, ultimoScroll = performance.now();

  function texto(i: number): void {
    if (i === etapaAtual) return;
    etapaAtual = i;
    pts.forEach((p, k) => p.classList.toggle("on", k === i));
    const e = ETAPAS[i];
    gsap.killTweensOf([etapaEl, tituloEl, subEl]);
    gsap.to([etapaEl, tituloEl, subEl], {
      opacity: 0, y: 10, duration: .18, ease: "power1.in",
      onComplete: () => {
        etapaEl.textContent = e.rot; tituloEl.innerHTML = e.t; subEl.textContent = e.s;
        gsap.fromTo([etapaEl, tituloEl, subEl], { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .55, stagger: .06, ease: "power3.out" });
      },
    });
  }
  texto(0);

  const st = ScrollTrigger.create({
    trigger: trilha, start: "top top", end: "bottom bottom",
    onUpdate: self => {
      scrollProg = self.progress;
      ultimoScroll = performance.now();
      ocioso = false;
      rolarEl.classList.toggle("sumiu", self.progress > .01);
    },
  });

  const onMove = (e: PointerEvent) => { tmx = e.clientX / W - .5; tmy = e.clientY / H - .5; };
  window.addEventListener("pointermove", onMove);

  // revelação das seções
  const revela: gsap.core.Tween[] = [];
  raiz.querySelectorAll(".corpo .lead, .corpo .passos div, .corpo .num div, .corpo .limite p, .corpo .btn").forEach(el => {
    revela.push(gsap.from(el, { opacity: 0, y: 28, duration: .8, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } }));
  });

  let raf = 0, t0 = performance.now();
  function quadro(agora: number): void {
    const dt = Math.min(.05, (agora - t0) / 1000); t0 = agora;

    // sem rolagem e no topo, a figura troca de forma sozinha
    const parado = agora - ultimoScroll > 4600;
    if (parado && scrollProg < .02 && !sem) {
      if (!ocioso) { ocioso = true; ocioAlvo = 0; ocioDir = 1; ocioQuando = agora; }
      if (agora - ocioQuando > 3800) {
        ocioAlvo += ocioDir;
        if (ocioAlvo >= S - 1) { ocioAlvo = S - 1; ocioDir = -1; }
        else if (ocioAlvo <= 0) { ocioAlvo = 0; ocioDir = 1; }
        ocioQuando = agora;
      }
      alvoProg = ocioAlvo;
    } else {
      alvoProg = scrollProg * (S - 1);
    }

    const k = ocioso ? .33 : .0008;
    prog += (alvoProg - prog) * (sem ? 1 : 1 - Math.pow(k, dt));
    mx += (tmx - mx) * .05; my += (tmy - my) * .05;

    const s = Math.max(0, Math.min(S - 1, prog));
    const i = Math.min(S - 2, Math.floor(s));
    // pausa: a forma fica parada no começo e no fim de cada trecho
    const bruto = s - i;
    const u = Math.max(0, Math.min(1, (bruto - PAUSA) / (1 - 2 * PAUSA)));
    const e = u * u * (3 - 2 * u);
    texto(Math.round(s));

    const A = formas[i], B = formas[i + 1];
    const t = agora / 1000;
    const yaw = (sem ? .5 : Math.sin(t * .17) * .95 + .35) + mx * .8, pit = my * .5 - .1;
    const cy_ = Math.cos(yaw), sy_ = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
    const sc = Math.min(W, H) * (W < 760 ? .32 : .335);
    const cx0 = W * (W < 760 ? .5 : .665), cy0 = H * (W < 760 ? .32 : .42);
    const amp = Math.sin(Math.PI * e) * .42;
    quant.fill(0);
    for (let q = 0; q < N; q++) {
      const q3 = q * 3;
      let x = A.p[q3] + (B.p[q3] - A.p[q3]) * e;
      let y = A.p[q3 + 1] + (B.p[q3 + 1] - A.p[q3 + 1]) * e;
      let z = A.p[q3 + 2] + (B.p[q3 + 2] - A.p[q3 + 2]) * e;
      if (!sem) {
        const ph = fase[q] + t * 1.1;
        const lat = .009 + amp;
        const sp1 = Math.sin(ph), cp1 = Math.cos(ph * 1.3);
        x += sp1 * lat; y += cp1 * lat; z += (sp1 * cp1) * lat;
      }
      const x1 = x * cy_ + z * sy_, z1 = -x * sy_ + z * cy_;
      const y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      const pers = 3.4 / (3.4 + z2);
      sx[q] = cx0 + x1 * pers * sc; sy[q] = cy0 - y1 * pers * sc; zz[q] = pers;
      const c = e < .5 ? A.c[q] : B.c[q];
      cc[q] = c;
      balde[c][quant[c]++] = q;
    }

    ctx.clearRect(0, 0, W, H);

    // ligações entre os pontos, mais fortes quando a forma está parada
    if (NL) {
      const forca = (1 - Math.sin(Math.PI * e)) * .72 + .28;
      const lim = Math.min(W, H) * .3;
      const corte = [lim * .34, lim * .64, lim];
      ctx.lineWidth = .7;
      // três faixas por comprimento, para a linha sumir aos poucos em vez de cortar seco
      for (let faixa = 0; faixa < 3; faixa++) {
        ctx.strokeStyle = CORES[2 + faixa * 3];
        ctx.globalAlpha = (.34 - faixa * .1) * forca;
        const d0 = faixa ? corte[faixa - 1] * corte[faixa - 1] : 0;
        const d1 = corte[faixa] * corte[faixa];
        ctx.beginPath();
        for (let l = 0; l < NL; l++) {
          const a = laco[l * 2], b = laco[l * 2 + 1];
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
        ctx.globalAlpha = Math.max(.1, Math.min(1, z * z * .9));
        const r = tam[q] * z;
        ctx.fillRect(sx[q], sy[q], r, r);
      }
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(quadro);
  }
  raf = requestAnimationFrame(quadro);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", medir);
    window.removeEventListener("pointermove", onMove);
    st.kill();
    revela.forEach(r => { r.scrollTrigger?.kill(); r.kill(); });
    gsap.killTweensOf([etapaEl, tituloEl, subEl]);
  };
}
