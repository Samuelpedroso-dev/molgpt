// Fundo vivo do laboratório. Poeira desfocada que forma a última molécula gerada
import gsap from "gsap";
import { Cine, camera, hexes } from "./engine";
import { molecula, pintar } from "../shapes";

const CORES = ["#2ee6d6", "#34c8f0", "#4da3ff", "#7b8bff", "#9b7bff", "#c46bff", "#ff6bd6", "#ff7f9a", "#ff8f6a", "#ffb35b", "#f4f4f2"];

export function montarFundo(raiz: HTMLElement): () => void {
  const cv = document.createElement("canvas"); cv.id = "fundoLab"; cv.setAttribute("aria-hidden", "true");
  raiz.prepend(cv);
  let motor: any;
  try { motor = new Cine(cv, innerWidth < 760 ? 128 : 192, { keep: true }); }
  catch { cv.remove(); return () => {}; }
  const N = motor.count, pal = hexes(CORES);
  const estado = { mix: 0, poeira: 1, a: 0, b: 1 };
  motor.setTarget(0, pintar(molecula(N, "c1ccccc1"), 0)); motor.setTarget(1, pintar(molecula(N, "c1ccccc1"), 0));
  let lado = 0;
  const onMol = (e: Event) => {
    const smiles = (e as CustomEvent<string>).detail;
    try {
      lado = 1 - lado; motor.setTarget(lado, pintar(molecula(N, smiles), Math.random() * 6));
      gsap.to(estado, { mix: lado, duration: 2.6, ease: "sine.inOut" });
      gsap.to(estado, { poeira: 0, duration: 3, ease: "power2.inOut" });
    } catch { /* uma molécula que não desenha fica de fora */ }
  };
  addEventListener("synthra:mol", onMol);
  const onResize = () => motor.resize();
  addEventListener("resize", onResize);
  let raf = 0, antes = performance.now(), tempo = 0;
  function quadro(agora: number): void {
    const dt = Math.min(.04, (agora - antes) / 1000); antes = agora; tempo += dt;
    const yaw = tempo * .05, d = 3.6;
    const eye = [Math.sin(yaw) * d, .4, Math.cos(yaw) * d];
    const W = innerWidth, H = innerHeight, fov = .9;
    const c = camera(eye, [0, 0, 0], 0, fov, W / H, 0, 0);
    motor.step({ time: tempo, dt, a: 0, b: 1, mix: estado.mix, scatter: 1, dust: estado.poeira, life: .6, mouse: [0, 0, 0, 0] });
    const gl = motor.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
    motor.fade(.3);
    motor.draw({ vp: c.vp, focus: d, aperture: .9, gain: .55, time: tempo, palette: pal });
    raf = requestAnimationFrame(quadro);
  }
  raf = requestAnimationFrame(quadro);
  return () => { cancelAnimationFrame(raf); removeEventListener("synthra:mol", onMol); removeEventListener("resize", onResize); motor.dispose(); cv.remove(); };
}
