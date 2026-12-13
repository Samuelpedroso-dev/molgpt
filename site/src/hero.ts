import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ruido, cerebro, molecula, proteina, dna, pintar, Forma } from "./shapes";
import { NAME } from "./brand";

gsap.registerPlugin(ScrollTrigger);

const IMATINIBE = "Cc1ccc(NC(=O)c2ccc(CN3CCN(C)CC3)cc2)cc1Nc1nccc(-c2cccnc2)n1";
const CORES = ["#2ee6d6", "#34c8f0", "#4da3ff", "#7b8bff", "#9b7bff", "#c46bff", "#ff6bd6", "#ff7f9a", "#ff8f6a", "#ffb35b", "#f4f4f2"];

const ETAPAS = [
  { rot: "Starting point", t: "Start with <span class='grad'>noise</span>.", s: "Before there is an idea, there is a cloud of possibilities." },
  { rot: "The question", t: "Ask the <span class='grad'>question</span>.", s: "Which molecule could fit this problem?" },
  { rot: "The answer", t: "Write the <span class='grad'>molecule</span>.", s: "Atom by atom, in your browser, with no server." },
  { rot: "Where it acts", t: "Find the <span class='grad'>target</span>.", s: "The lab shows the pocket where it could act." },
  { rot: "What holds it together", t: "Read the <span class='grad'>code</span>.", s: "From DNA to SMILES, a language a model can learn to read." },
];

export function montarHero(raiz: HTMLElement): () => void {
  const leve = window.innerWidth < 760;
  const N = leve ? 2600 : 5400;
  const formas: Forma[] = [pintar(ruido(N), .3), pintar(cerebro(N), .6), pintar(molecula(N, IMATINIBE), 0), pintar(proteina(N), 1.1), pintar(dna(N), 1.57)];
  const S = formas.length;

  raiz.innerHTML = `
  <canvas id="fundo" aria-hidden="true"></canvas>
  <nav class="nav"><a class="marca" href="#">${NAME}</a>
    <div class="acoes"><a class="btn suave" href="https://github.com/Samuelpedroso-dev/molgpt" target="_blank" rel="noopener">Method</a><a class="btn cheio" href="#bancada">Enter the lab</a></div></nav>
  <header class="trilha" id="trilha"><div class="palco">
    <div class="pontos" aria-hidden="true">${formas.map(() => "<i></i>").join("")}</div>
    <p class="etapa" id="etapa"></p><h1 id="titulo"></h1><p class="sub" id="sub"></p>
    <span class="dica">SCROLL TO TRANSFORM</span></div></header>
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
  for (let i = 0; i < N; i++) fase[i] = Math.random() * 6.283;
  const tam = new Float32Array(N);
  for (let i = 0; i < N; i++) tam[i] = .7 + Math.random() * 1.1;
  const sx = new Float32Array(N), sy = new Float32Array(N), cc = new Uint8Array(N), zz = new Float32Array(N);

  let prog = 0, alvoProg = 0, mx = 0, my = 0, tmx = 0, tmy = 0, etapaAtual = -1;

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
    onUpdate: self => { alvoProg = self.progress * (S - 1); },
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
    prog += (alvoProg - prog) * (sem ? 1 : 1 - Math.pow(.0008, dt));
    mx += (tmx - mx) * .05; my += (tmy - my) * .05;
    const s = Math.max(0, Math.min(S - 1, prog));
    const i = Math.min(S - 2, Math.floor(s));
    const f = s - i;
    const e = f * f * (3 - 2 * f);
    texto(Math.round(s));
    const A = formas[i], B = formas[i + 1];
    const t = agora / 1000;
    const yaw = (sem ? .5 : Math.sin(t * .22) * .95 + .35) + mx * .8, pit = my * .5 - .1;
    const cy_ = Math.cos(yaw), sy_ = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
    const sc = Math.min(W, H) * (W < 760 ? .34 : .37);
    const cx0 = W * (W < 760 ? .5 : .69), cy0 = H * (W < 760 ? .32 : .42);
    const amp = Math.sin(Math.PI * e) * .42;
    for (let k = 0; k < N; k++) {
      const k3 = k * 3;
      let x = A.p[k3] + (B.p[k3] - A.p[k3]) * e;
      let y = A.p[k3 + 1] + (B.p[k3 + 1] - A.p[k3 + 1]) * e;
      let z = A.p[k3 + 2] + (B.p[k3 + 2] - A.p[k3 + 2]) * e;
      if (!sem) {
        const ph = fase[k] + t * 1.1;
        const lat = .012 + amp;
        x += Math.sin(ph) * lat; y += Math.cos(ph * 1.3) * lat; z += Math.sin(ph * .7) * lat;
      }
      const x1 = x * cy_ + z * sy_, z1 = -x * sy_ + z * cy_;
      const y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      const pers = 3.4 / (3.4 + z2);
      sx[k] = cx0 + x1 * pers * sc; sy[k] = cy0 - y1 * pers * sc; zz[k] = pers;
      cc[k] = e < .5 ? A.c[k] : B.c[k];
    }
    ctx.clearRect(0, 0, W, H);
    for (let c = 0; c < 11; c++) {
      ctx.fillStyle = CORES[c];
      for (let k = 0; k < N; k++) {
        if (cc[k] !== c) continue;
        const z = zz[k];
        ctx.globalAlpha = Math.max(.12, Math.min(1, z * z * .9));
        const r = tam[k] * z * 1.25;
        ctx.fillRect(sx[k], sy[k], r, r);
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
