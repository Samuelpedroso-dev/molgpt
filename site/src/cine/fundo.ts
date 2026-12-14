// A molécula em partículas no centro do círculo da criação
import gsap from "gsap";
import { Cine, camera, hexes } from "./engine";
import { molecula, esfera, pintar } from "../shapes";
import { ajustes, aoAjustar } from "../config";

const CORES = ["#2ee6d6", "#34c8f0", "#4da3ff", "#7b8bff", "#9b7bff", "#c46bff", "#ff6bd6", "#ff7f9a", "#ff8f6a", "#ffb35b", "#f4f4f2"];

export function montarFundo(raiz: HTMLElement) {
  const cv = document.createElement("canvas"); cv.id = "fundoLab"; cv.setAttribute("aria-hidden", "true");
  raiz.prepend(cv);
  let motor: any;
  const vazio = { parar: () => {}, enquadrar: (_x: number, _y: number, _r: number) => {} };
  try { motor = new Cine(cv, innerWidth < 760 ? 160 : 256, { keep: true }); }
  catch { cv.remove(); return vazio; }
  const N = motor.count, pal = hexes(CORES);
  const orbe = () => { const f = esfera(N); for (let i = 0; i < f.p.length; i++) f.p[i] *= .62; return pintar(f, 0); };
  motor.setTarget(0, orbe()); motor.setTarget(1, orbe());
  const estado = { mix: 0, pulso: 0 };
  let lado = 0, ultimo = "", giro = Math.random() * 6;
  const quadro2 = { x: 0, y: 0, r: 300 };
  function alvo(smiles: string, final: boolean): void {
    if (!smiles || smiles === ultimo) return;
    let f;
    try { f = pintar(molecula(N, smiles), giro); } catch { return; }
    ultimo = smiles; lado = 1 - lado; motor.setTarget(lado, f);
    gsap.to(estado, { mix: lado, duration: final ? 1.6 : .5, ease: "sine.inOut", overwrite: true });
    if (final) gsap.fromTo(estado, { pulso: .5 }, { pulso: 0, duration: 1.2, ease: "power2.out" });
  }
  let pendente = "", agendado = 0;
  const onEscrita = (e: Event) => {
    pendente = (e as CustomEvent<string>).detail;
    if (!agendado) agendado = window.setTimeout(() => { agendado = 0; alvo(pendente, false); }, 140);
  };
  const onMol = (e: Event) => { clearTimeout(agendado); agendado = 0; alvo((e as CustomEvent<string>).detail, true); };
  const onInicio = () => { giro = Math.random() * 6; gsap.fromTo(estado, { pulso: .9 }, { pulso: 0, duration: .9, ease: "power2.out" }); };
  addEventListener("synthra:escrita", onEscrita);
  addEventListener("synthra:mol", onMol);
  addEventListener("synthra:inicio", onInicio);
  const onResize = () => motor.resize();
  addEventListener("resize", onResize);
  const densidade = () => { motor.drawCount = motor.count * ajustes.densidade | 0; };
  densidade(); aoAjustar(densidade);
  let raf = 0, antes = performance.now(), tempo = 0;
  function quadro(agora: number): void {
    const dt = Math.min(.04, (agora - antes) / 1000); antes = agora; tempo += dt;
    const W = innerWidth, H = innerHeight, d = 4;
    const yaw = tempo * .12, eye = [Math.sin(yaw) * d, .55, Math.cos(yaw) * d];
    // uma unidade da forma ocupa uma fração do raio do círculo
    const fov = 2 * Math.atan(H / 2 / (quadro2.r * .36 * d));
    const c = camera(eye, [0, 0, 0], 0, fov, W / H, quadro2.x / W * 2 - 1, 1 - quadro2.y / H * 2);
    motor.step({ time: tempo, dt, a: lado === 1 ? 0 : 1, b: lado, mix: lado === 1 ? estado.mix : 1 - estado.mix, scatter: .8, pulse: estado.pulso, life: .5, mouse: [0, 0, 0, 0] });
    const gl = motor.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
    motor.fade(.35);
    motor.draw({ vp: c.vp, focus: d, aperture: .3, gain: .13, time: tempo, palette: pal });
    raf = requestAnimationFrame(quadro);
  }
  raf = requestAnimationFrame(quadro);
  return {
    enquadrar(x: number, y: number, r: number) { quadro2.x = x; quadro2.y = y; quadro2.r = r; },
    parar() { cancelAnimationFrame(raf); clearTimeout(agendado); removeEventListener("synthra:escrita", onEscrita); removeEventListener("synthra:mol", onMol); removeEventListener("synthra:inicio", onInicio); removeEventListener("resize", onResize); motor.dispose(); cv.remove(); },
  };
}
