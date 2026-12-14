import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { atrator, transformador, celula, molecula, proteina, dna, pintar, Forma } from "./shapes";
import { NAME, TAG } from "./brand";
import { Cine, camera, project, mouseRay, hexes } from "./cine/engine";
import { Cinema } from "./cine/fx";
import { montarConfig, ajustes, aoAjustar } from "./config";
import { aplicar, aoTrocar } from "./idioma";

gsap.registerPlugin(ScrollTrigger);

// três inibidores de quinase de verdade, uma variação para cada
const MOLECULAS = [
  "Cc1ccc(NC(=O)c2ccc(CN3CCN(C)CC3)cc2)cc1Nc1nccc(-c2cccnc2)n1",
  "Cc1nc(Nc2ncc(C(=O)Nc3c(C)cccc3Cl)s2)cc(N2CCN(CCO)CC2)n1",
  "CC(Oc1cc(-c2cnn(C3CCNCC3)c2)cnc1N)c1c(Cl)ccc(F)c1Cl",
];
const CORES = ["#2ee6d6", "#34c8f0", "#4da3ff", "#7b8bff", "#9b7bff", "#c46bff", "#ff6bd6", "#ff7f9a", "#ff8f6a", "#ffb35b", "#f4f4f2"];

const ETAPAS = [
  { rot: "Starting point", t: "A space of <span class='grad'>everything</span>.", s: "Every molecule that could be written, before any choice is made." },
  { rot: "The model", t: "Run the <span class='grad'>model</span>.", s: "Four layers of attention, 819,328 parameters, in your browser." },
  { rot: "The answer", t: "Write the <span class='grad'>molecule</span>.", s: "Atom by atom, in your browser, with no server." },
  { rot: "Where it acts", t: "Find the <span class='grad'>target</span>.", s: "The lab shows the pocket where it could act." },
  { rot: "Where it lands", t: "Reach the <span class='grad'>cell</span>.", s: "A target is a protein inside something alive." },
  { rot: "What holds it together", t: "Read the <span class='grad'>code</span>.", s: "From DNA to SMILES, a language a model can learn to read." },
];

/** Legendas finas presas a uma partícula, uma por etapa. */
const MARCAS: { txt: string; cor: number | null; alvo: [number, number, number] }[][] = [
  [{ txt: "The search space", cor: null, alvo: [-1.1, .35, 0] },
   { txt: "249k training molecules", cor: null, alvo: [.5, .95, 0] },
   { txt: "SMILES vocabulary", cor: null, alvo: [.7, -.85, 0] }],
  [{ txt: "Input tokens", cor: null, alvo: [-1.1, -.9, 0] },
   { txt: "Four layers of attention", cor: null, alvo: [-1.2, .5, 0] },
   { txt: "819,328 parameters", cor: null, alvo: [1.15, .85, 0] }],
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


const PAUSA = .34;
// enquadramento de cada etapa, distância e inclinação da câmera
const ABERTURA = [.2, .32, .28, .32, .38, .28];
const PLANOS: [number, number, number][] = [[3.5, .1, -.25], [3.3, .06, .1], [3.15, .02, -.1], [3.3, .18, .3], [3.5, .14, -.2], [3.2, .05, .45]];

export function montarHero(raiz: HTMLElement): () => void {
  const leve = window.innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 4;
  const SIZE = leve ? 256 : 512, N = SIZE * SIZE;
  let molK = 0;
  const fabrica: (() => Forma)[] = [
    () => pintar(atrator(N), .25),
    () => pintar(transformador(N), .55),
    () => pintar(molecula(N, MOLECULAS[molK++ % MOLECULAS.length]), 0),
    () => pintar(proteina(N), 1.1),
    () => celula(N),
    () => pintar(dna(N), 1.57),
  ];
  const S = fabrica.length;

  raiz.innerHTML = `
  <canvas id="fundo" aria-hidden="true"></canvas>
  <div id="abertura" aria-hidden="true"><h2>${[...NAME].map(c => `<i>${c}</i>`).join("")}</h2><span class="fio"></span><p>${TAG}</p></div>
  <div id="cursor" aria-hidden="true"><i class="anel"></i><i class="miolo"></i></div>
  <svg id="marcas" aria-hidden="true"></svg>
  <nav class="nav"><a class="marca" href="#"><i></i>${NAME}</a>
    <div class="acoes"><a class="btn suave" href="https://github.com/Samuelpedroso-dev/molgpt" target="_blank" rel="noopener">Method</a><a class="btn cheio" href="#bancada">Enter the lab</a></div></nav>
  <header class="trilha" id="trilha"><div class="palco">
    <div class="pontos" aria-hidden="true">${fabrica.map(() => "<i></i>").join("")}</div>
    <p class="contagem" id="contagem"></p>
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
    <section class="sec escuro"><span class="tag">Measured, not promised</span>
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
  const svg = raiz.querySelector("#marcas") as SVGSVGElement;
  const trilha = raiz.querySelector("#trilha") as HTMLElement;
  const etapaEl = raiz.querySelector("#etapa") as HTMLElement;
  const tituloEl = raiz.querySelector("#titulo") as HTMLElement;
  const subEl = raiz.querySelector("#sub") as HTMLElement;
  const contEl = raiz.querySelector("#contagem") as HTMLElement;
  const rolarEl = raiz.querySelector("#rolar") as HTMLElement;
  const pts = [...raiz.querySelectorAll(".pontos i")] as HTMLElement[];

  let motor: any;
  try { motor = new Cine(cv, SIZE); }
  catch { cv.style.display = "none"; return () => {}; }
  const cine = new Cinema(motor);
  const densidade = () => { motor.drawCount = motor.count * ajustes.densidade | 0; };
  densidade(); aoAjustar(densidade);
  const pararConfig = montarConfig(raiz.querySelector(".nav .acoes") as HTMLElement);
  aplicar(raiz); aoTrocar(() => aplicar(raiz));
  const pal = hexes(CORES);

  // formas. A primeira já entra, as outras são montadas sem travar a abertura
  const formas: (Forma | null)[] = fabrica.map(() => null);
  const ancoras: [number, number, number][][] = MARCAS.map(l => l.map(m => m.alvo));
  function ancorar(k: number): void {
    const f = formas[k]; if (!f) return;
    ancoras[k] = MARCAS[k].map(m => {
      let melhor = 0, md = 1e9;
      for (let i = 0; i < N; i += 7) {
        if (m.cor !== null && f.c[i] !== m.cor) continue;
        const dx = f.p[i * 3] - m.alvo[0], dy = f.p[i * 3 + 1] - m.alvo[1], dz = f.p[i * 3 + 2] - m.alvo[2];
        const d = dx * dx + dy * dy + dz * dz;
        if (d < md) { md = d; melhor = i; }
      }
      return [f.p[melhor * 3], f.p[melhor * 3 + 1], f.p[melhor * 3 + 2]] as [number, number, number];
    });
  }
  function montar(k: number): void { formas[k] = fabrica[k](); motor.setTarget(k, formas[k]); ancorar(k); }
  montar(0);
  let fila = 1, vivo = true;
  const proxima = () => { if (!vivo || fila >= S) return; montar(fila++); setTimeout(proxima, 60); };
  setTimeout(proxima, 400);

  let W = innerWidth, H = innerHeight;
  const medir = () => { W = innerWidth; H = innerHeight; motor.resize(); cine.resize(); };
  addEventListener("resize", medir);

  // legendas finas presas a pontos da forma
  let marcas: { linha: SVGPolylineElement; ponto: SVGCircleElement; texto: SVGTextElement }[] = [];
  let marcaDe = -1;
  function legendas(k: number): void {
    marcaDe = k; svg.replaceChildren();
    marcas = MARCAS[k].map((m, i) => {
      const linha = document.createElementNS(svg.namespaceURI, "polyline") as SVGPolylineElement;
      const ponto = document.createElementNS(svg.namespaceURI, "circle") as SVGCircleElement;
      const texto = document.createElementNS(svg.namespaceURI, "text") as SVGTextElement;
      const cor = CORES[[0, 4, 8][i % 3]];
      linha.style.stroke = cor; ponto.style.fill = cor; ponto.setAttribute("r", "2.4"); texto.textContent = m.txt;
      svg.append(linha, ponto, texto);
      gsap.fromTo([linha, ponto, texto], { opacity: 0 }, { opacity: 1, duration: 1, delay: .35 + i * .18, ease: "power2.out" });
      return { linha, ponto, texto };
    });
  }

  function texto(i: number): void {
    pts.forEach((p, k) => p.classList.toggle("on", k === i));
    const e = ETAPAS[i];
    gsap.killTweensOf([etapaEl, tituloEl, subEl, contEl]);
    gsap.to([contEl, etapaEl, tituloEl, subEl], {
      opacity: 0, y: 10, duration: .18, ease: "power1.in",
      onComplete: () => {
        contEl.textContent = `${String(i + 1).padStart(2, "0")}  ${String(S).padStart(2, "0")}`;
        etapaEl.textContent = e.rot; tituloEl.innerHTML = e.t; subEl.textContent = e.s;
        gsap.set([contEl, etapaEl, tituloEl, subEl], { opacity: 1, y: 0 });
        const letras: HTMLElement[] = [];
        const partir = (no: Node) => {
          for (const filho of [...no.childNodes]) {
            if (filho.nodeType === 3) {
              const frag = document.createDocumentFragment();
              for (const pal of (filho.textContent || "").split(/(\s+)/)) {
                if (!pal) continue;
                if (/^\s+$/.test(pal)) { frag.append(pal); continue; }
                const w = document.createElement("span"); w.className = "palavra";
                for (const ch of pal) { const l = document.createElement("span"); l.className = "letra"; l.textContent = ch; w.append(l); letras.push(l); }
                frag.append(w);
              }
              filho.replaceWith(frag);
            } else partir(filho);
          }
        };
        partir(tituloEl);
        const tons = [[46, 230, 214], [77, 163, 255], [155, 123, 255], [255, 107, 214], [255, 179, 91]];
        const cores = [...tituloEl.querySelectorAll(".grad .letra")] as HTMLElement[];
        cores.forEach((l, j) => {
          const x = cores.length > 1 ? j / (cores.length - 1) * (tons.length - 1) : 0, a = Math.floor(Math.min(x, tons.length - 2)), f = x - a;
          l.style.color = `rgb(${tons[a].map((v, q) => Math.round(v + (tons[a + 1][q] - v) * f)).join(",")})`;
        });
        gsap.fromTo(letras, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.1, ease: "expo.out", stagger: .022 });
        gsap.fromTo([contEl, etapaEl, subEl], { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1, stagger: .08, ease: "power3.out", delay: .15 });
      },
    });
    legendas(i);
  }

  let scrollProg = 0, poeira = 0, ultimoScroll = performance.now(), ultimaTroca = performance.now();
  const st = ScrollTrigger.create({
    trigger: trilha, start: "top top", end: "bottom bottom",
    onUpdate: self => { scrollProg = self.progress; ultimoScroll = performance.now(); rolarEl.classList.toggle("sumiu", self.progress > .01); },
  });
  const corpoEl = raiz.querySelector(".corpo") as HTMLElement;
  const st2 = ScrollTrigger.create({ trigger: corpoEl, start: "top bottom", end: "top 15%", onUpdate: self => (poeira = self.progress) });

  // mouse. Luz no cursor, rastro que arrasta a nuvem, segurar cria um redemoinho e clicar explode
  const rato = { nx: 0, ny: 0, forca: 0, preso: false, visto: -1e9, blast: 0, bx: [0, 0, 0] as number[], mp: [0, 0, 0] as number[], vel: [0, 0, 0] as number[], clique: false };
  const cursor = raiz.querySelector("#cursor") as HTMLElement;
  const anel = cursor.querySelector(".anel") as HTMLElement, miolo = cursor.querySelector(".miolo") as HTMLElement;
  const toque = matchMedia("(pointer: coarse)").matches;
  if (toque) cursor.style.display = "none"; else document.documentElement.classList.add("cursorProprio");
  const ax = gsap.quickTo(anel, "x", { duration: .45, ease: "power3.out" }), ay = gsap.quickTo(anel, "y", { duration: .45, ease: "power3.out" });
  const mxq = gsap.quickTo(miolo, "x", { duration: .08 }), myq = gsap.quickTo(miolo, "y", { duration: .08 });
  const onMove = (e: PointerEvent) => {
    const nx = e.clientX / W * 2 - 1, ny = 1 - e.clientY / H * 2;
    const v = Math.hypot(nx - rato.nx, ny - rato.ny);
    rato.forca = Math.min(1, rato.forca + v * 5);
    rato.nx = nx; rato.ny = ny; rato.visto = performance.now();
    ax(e.clientX); ay(e.clientY); mxq(e.clientX); myq(e.clientY);
    const sobre = !!(e.target as HTMLElement).closest?.("a,button");
    gsap.to(anel, { scale: sobre ? 1.9 : 1 + Math.min(1.2, v * 30), duration: .5, ease: "power3.out", overwrite: "auto" });
    cursor.classList.toggle("link", sobre);
  };
  const onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest("a,button")) return;
    rato.preso = true; rato.clique = true;
    gsap.to(anel, { scale: .55, duration: .3, ease: "power3.out", overwrite: "auto" });
  };
  const onUp = (e: PointerEvent) => {
    if (!rato.preso) return;
    rato.preso = false; rato.blast = 1; rato.bx = rato.mp.slice();
    cine.shock(e.clientX / W, 1 - e.clientY / H, 1);
    gsap.fromTo(anel, { scale: .55 }, { scale: 2.6, duration: .7, ease: "expo.out" });
    gsap.to(anel, { scale: 1, duration: .8, delay: .5, ease: "power3.inOut" });
  };
  const onLeave = () => { cursor.style.opacity = "0"; };
  const onEnter = () => { cursor.style.opacity = "1"; };
  addEventListener("pointermove", onMove);
  addEventListener("pointerdown", onDown);
  addEventListener("pointerup", onUp);
  document.addEventListener("pointerleave", onLeave);
  document.addEventListener("pointerenter", onEnter);

  // revelação e parallax das seções
  const revela: gsap.core.Tween[] = [];
  raiz.querySelectorAll(".corpo .lead, .corpo .passos div, .corpo .num div, .corpo .limite p, .corpo .btn").forEach(el => {
    revela.push(gsap.from(el, { opacity: 0, y: 34, filter: "blur(8px)", duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 88%" } }));
  });
  raiz.querySelectorAll(".corpo .sec").forEach(sec => {
    const prof: [string, number][] = [[".tag", -70], [".lead", -34], [".passos", 26], [".num", 26], [".limite", 22]];
    for (const [sel, dy] of prof) {
      const el = sec.querySelector(sel);
      if (!el) continue;
      revela.push(gsap.fromTo(el, { y: -dy }, { y: dy, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: .6 } }));
    }
  });

  const sem = ajustes.calma;
  const estado = { pulso: 0, intro: sem ? 1 : 0, aberto: sem };
  const abertura = raiz.querySelector("#abertura") as HTMLElement;
  const nav = raiz.querySelector(".nav") as HTMLElement;
  if (sem) abertura.remove();
  else {
    gsap.set([nav, ".palco", "#marcas"], { opacity: 0 });
    gsap.timeline()
      .fromTo(abertura.querySelectorAll("h2 i"), { yPercent: 120, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.1, ease: "expo.out", stagger: .06 })
      .fromTo(abertura.querySelector(".fio"), { scaleX: 0 }, { scaleX: 1, duration: 1, ease: "expo.inOut" }, .2)
      .fromTo(abertura.querySelector("p"), { opacity: 0, letterSpacing: "1em" }, { opacity: .7, letterSpacing: ".5em", duration: 1.2, ease: "power3.out" }, .5)
      .to(abertura.querySelectorAll("h2 i"), { yPercent: -120, opacity: 0, duration: .6, ease: "power3.in", stagger: .03 }, 1.9)
      .to(abertura.querySelectorAll(".fio,p"), { opacity: 0, duration: .5 }, 2)
      .add(() => { estado.aberto = true; motor.boot = true; cine.shock(W < 760 ? .5 : .665, W < 760 ? .68 : .58, 1.4); }, 2.35)
      .fromTo(estado, { intro: 0 }, { intro: 1, duration: 3.6, ease: "expo.out" }, 2.35)
      .set(abertura, { display: "none" }, 2.9)
      .to([nav, ".palco"], { opacity: 1, duration: 1.2, ease: "power2.out" }, 3.2)
      .to("#marcas", { opacity: 1, duration: 1 }, 4.2);
  }
  let prog = 0, vel = 0, etapa = -1, mx = 0, my = 0, chegou = -1;
  let raf = 0, antes = performance.now(), tempo = 0;
  function quadro(agora: number): void {
    const dt = Math.min(.04, (agora - antes) / 1000); antes = agora; tempo += dt;
    if (!estado.aberto) { raf = requestAnimationFrame(quadro); return; }
    const alvo = scrollProg * (S - 1);
    if (sem) { prog = alvo; vel = 0; } else { vel += ((alvo - prog) * 90 - vel * 19) * dt; prog += vel * dt; }
    const s = Math.max(0, Math.min(S - 1, prog));
    const i = Math.min(S - 2, Math.floor(s)), bruto = s - i;
    const u = Math.max(0, Math.min(1, (bruto - PAUSA) / (1 - 2 * PAUSA)));
    const e = u * u * u * (u * (u * 6 - 15) + 10);
    const atual = Math.round(s);
    if (atual !== etapa) { etapa = atual; texto(atual); }
    // chegada a uma forma, um leve pulso de luz
    if ((e < .01 || e > .99) && chegou !== atual) { chegou = atual; if (tempo > 1) cine.shock(W < 760 ? .5 : .665, W < 760 ? .68 : .58, .35); }
    if (e > .02 && e < .98) chegou = -1;

    // de tempos em tempos a molécula vira outra
    if (!sem && agora - ultimoScroll > 2500 && agora - ultimaTroca > 11000 && (atual === 2 || atual === 0) && e < .01) {
      ultimaTroca = agora;
      gsap.timeline().to(estado, { pulso: 1, duration: .7, ease: "power2.in", onComplete: () => montar(atual) }).to(estado, { pulso: 0, duration: 1.4, ease: "power2.out" });
    }

    mx += (rato.nx - mx) * .05; my += (rato.ny - my) * .05;
    const A = PLANOS[i], B = PLANOS[i + 1];
    const dist0 = A[0] + (B[0] - A[0]) * e, pitch0 = A[1] + (B[1] - A[1]) * e, yaw0 = A[2] + (B[2] - A[2]) * e;
    const yaw = yaw0 + (sem ? 0 : Math.sin(tempo * .085) * .36 + Math.sin(tempo * .031) * .1) + mx * .3 + Math.sin(Math.PI * e) * .5;
    const pitch = pitch0 + (sem ? 0 : Math.sin(tempo * .062) * .09) - my * .2;
    const largo = W >= 760;
    const dist = dist0 * (1 + Math.sin(Math.PI * e) * .12) * (1 + poeira * .35) * (.55 + estado.intro * .45);
    const eye = [Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist];
    const aspect = W / H, k = (largo ? .335 : .32) * Math.min(W, H) / H;
    const fov = 2 * Math.atan(1 / (2 * k * dist0));
    const sx = (largo ? .33 : 0) * (1 - poeira), sy = (largo ? .16 : -.36) * (1 - poeira);
    const c = camera(eye, [0, 0, 0], Math.sin(tempo * .11) * .03, fov, aspect, sx, sy);
    rato.forca *= .95; rato.blast *= .88;
    const mp = mouseRay(c, eye, rato.nx, rato.ny, fov, aspect, dist, sx, sy);
    rato.vel = (mp as number[]).map((v: number, q: number) => (rato.vel[q] * .7 + (v - rato.mp[q]) / Math.max(dt, .001) * .3));
    rato.mp = mp;
    const ativo = Math.max(0, 1 - (agora - rato.visto) / 2500);

    const lor = (formas[0] as any)?.lorenz;
    motor.step({ time: tempo, dt, a: i, b: i + 1, mix: e, scatter: 1.1, dust: poeira, pulse: estado.pulso, life: 1, burst: true,
      flowA: i === 0 && lor ? 1 : 0, flowB: 0, lorenz: lor ? [lor[0], lor[1], lor[2], lor[3]] : [0, 0, 0, 1],
      mouse: [...mp, rato.preso ? -1.3 : rato.forca], mouseVel: rato.vel.map(v => Math.max(-3, Math.min(3, v)) * ativo), blast: [...rato.bx, rato.blast] });
    cine.begin();
    motor.fade(.42);
    motor.draw({ light: [...mp, ativo * (rato.preso ? 1.6 : 1)], vp: c.vp, focus: poeira > .5 ? 2.2 : dist, aperture: (ABERTURA[i] + (ABERTURA[i + 1] - ABERTURA[i]) * e) + poeira * .5 + (1 - estado.intro) * .8, gain: (leve ? .6 : .2) * (1 + poeira * 2) * (1 - Math.sin(Math.PI * e) * .55), time: tempo, palette: pal });
    cine.end({ time: tempo, kick: Math.sin(Math.PI * e) * .25, voice: 0, aspect, mx: rato.nx * .5 + .5, my: rato.ny * .5 + .5 }, dt);

    // legendas acompanham a forma, e somem durante a viagem
    const vis = Math.max(0, 1 - Math.sin(Math.PI * e) * 3) * (1 - poeira * 2.5);
    svg.style.opacity = String(Math.max(0, vis));
    if (marcaDe === atual && W > 760) marcas.forEach((m, j) => {
      const [px, py] = project(c.vp, ancoras[atual][j], W, H);
      let dir = ancoras[atual][j][0] < 0 ? -1 : 1;
      if (px + dir * 330 > W - 20) dir = -1; if (px + dir * 330 < 20) dir = 1;
      const lx = px + dir * (110 + j * 18), ly = Math.max(90, py - 34 + j * 6);
      m.linha.setAttribute("points", `${px},${py} ${lx - dir * 26},${ly} ${lx},${ly}`);
      m.ponto.setAttribute("cx", String(px)); m.ponto.setAttribute("cy", String(py));
      m.texto.setAttribute("x", String(lx + dir * 8)); m.texto.setAttribute("y", String(ly + 3.5));
      m.texto.setAttribute("text-anchor", dir < 0 ? "end" : "start");
    });
    raf = requestAnimationFrame(quadro);
  }
  raf = requestAnimationFrame(quadro);
  (window as any).synthra = { motor, get prog() { return prog; } };

  return () => {
    vivo = false; pararConfig();
    cancelAnimationFrame(raf);
    removeEventListener("resize", medir);
    removeEventListener("pointermove", onMove);
    removeEventListener("pointerdown", onDown);
    removeEventListener("pointerup", onUp);
    document.removeEventListener("pointerleave", onLeave); document.removeEventListener("pointerenter", onEnter);
    document.documentElement.classList.remove("cursorProprio");
    st.kill(); st2.kill();
    revela.forEach(r => { r.scrollTrigger?.kill(); r.kill(); });
    gsap.killTweensOf([etapaEl, tituloEl, subEl, contEl, estado]);
    motor.dispose();
  };
}
