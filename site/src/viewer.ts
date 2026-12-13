import gsap from "gsap";
import type { Estrutura, V3 } from "./structure";

export interface MolDesenho { atoms: { el: string }[]; bonds: { a: number; b: number; o: number }[]; pts: V3[] }

/** Visor 3D de proteína, desenhado em canvas 2D, sem biblioteca. */
export class Visor {
  cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D;
  est: Estrutura | null = null; mol: MolDesenho | null = null;
  cam = { yaw: .6, pit: -.25, zoom: 1, cx: 0, cy: 0, cz: 0, foco: 0, pulso: 0 };
  destaque: number | null = null; ancora: { x: number; y: number } | null = null;
  W = 0; H = 0; dpr = 1; raf = 0; arrasto = false; px = 0; py = 0; parado = false; girar = true;
  private ro: ResizeObserver;

  constructor(cv: HTMLCanvasElement) {
    this.cv = cv; this.ctx = cv.getContext("2d")!;
    this.ro = new ResizeObserver(() => this.medir()); this.ro.observe(cv); this.medir();
    cv.addEventListener("pointerdown", this.baixo);
    window.addEventListener("pointermove", this.move);
    window.addEventListener("pointerup", this.solta);
    cv.addEventListener("wheel", this.roda, { passive: false });
    this.raf = requestAnimationFrame(this.quadro);
  }
  destruir(): void {
    cancelAnimationFrame(this.raf); this.ro.disconnect();
    this.cv.removeEventListener("pointerdown", this.baixo);
    window.removeEventListener("pointermove", this.move);
    window.removeEventListener("pointerup", this.solta);
    this.cv.removeEventListener("wheel", this.roda);
    gsap.killTweensOf(this.cam);
  }
  medir(): void {
    const r = this.cv.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = Math.max(1, Math.round(r.width)); this.H = Math.max(1, Math.round(r.height));
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }
  baixo = (e: PointerEvent): void => { this.arrasto = true; this.px = e.clientX; this.py = e.clientY; this.girar = false; };
  move = (e: PointerEvent): void => {
    if (!this.arrasto) return;
    this.cam.yaw += (e.clientX - this.px) * .008; this.cam.pit = Math.max(-1.45, Math.min(1.45, this.cam.pit + (e.clientY - this.py) * .008));
    this.px = e.clientX; this.py = e.clientY;
  };
  solta = (): void => { this.arrasto = false; };
  roda = (e: WheelEvent): void => {
    e.preventDefault();
    this.cam.zoom = Math.max(.5, Math.min(9, this.cam.zoom * Math.exp(-e.deltaY * .0012)));
  };

  definirEstrutura(e: Estrutura | null): void {
    this.est = e; this.mol = null;
    gsap.killTweensOf(this.cam);
    this.cam.foco = 0; this.cam.zoom = 1; this.girar = true;
    if (e) { this.cam.cx = e.centro[0]; this.cam.cy = e.centro[1]; this.cam.cz = e.centro[2]; }
  }
  definirMolecula(m: MolDesenho | null): void { this.mol = m; }
  focarResiduo(num: number | null): void {
    this.destaque = num;
    if (num === null || !this.est) return;
    const r = this.est.res.find(q => q.num === num);
    if (!r) return;
    this.girar = false;
    gsap.to(this.cam, { cx: r.x, cy: r.y, cz: r.z, zoom: Math.max(this.cam.zoom, 3.2), foco: 1, duration: .9, ease: "power3.inOut" });
  }

  /** Move a câmera até o bolso, escurece o resto da proteína. */
  irAoBolso(): void {
    if (!this.est) return;
    const c = this.est.centroBolso;
    this.girar = false;
    gsap.to(this.cam, { cx: c[0], cy: c[1], cz: c[2], zoom: Math.max(2.4, this.est.raio / 9), foco: 1, duration: 1.4, ease: "power3.inOut" });
    this.cam.pulso = 0;
    gsap.fromTo(this.cam, { pulso: 0 }, { pulso: 1, duration: 1.6, ease: "power2.out", delay: .5 });
  }
  verTudo(): void {
    if (!this.est) return;
    const c = this.est.centro;
    gsap.to(this.cam, { cx: c[0], cy: c[1], cz: c[2], zoom: 1, foco: 0, duration: 1.1, ease: "power3.inOut", onComplete: () => { this.girar = true; } });
  }

  private proj(x: number, y: number, z: number, esc: number): [number, number, number] {
    const c = this.cam;
    x -= c.cx; y -= c.cy; z -= c.cz;
    const cy_ = Math.cos(c.yaw), sy_ = Math.sin(c.yaw), cp = Math.cos(c.pit), sp = Math.sin(c.pit);
    const x1 = x * cy_ + z * sy_, z1 = -x * sy_ + z * cy_;
    const y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    const R = this.est ? this.est.raio : 30;
    const pers = 1 / (1 - z2 / (R * 5));
    return [this.W / 2 + x1 * esc * pers, this.H / 2 - y1 * esc * pers, z2];
  }

  quadro = (): void => {
    this.raf = requestAnimationFrame(this.quadro);
    const { ctx, W, H } = this;
    ctx.clearRect(0, 0, W, H);
    const e = this.est;
    if (!e) return;
    if (this.girar && !this.parado) this.cam.yaw += .0035;
    const esc = (Math.min(W, H) * .46 / e.raio) * this.cam.zoom;
    const foco = this.cam.foco;
    const R = e.raio;

    // espinha da proteína, ligando carbonos alfa vizinhos
    const P = e.res.map(r => this.proj(r.x, r.y, r.z, esc));
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const ordem = e.res.map((_, i) => i).sort((a, b) => P[a][2] - P[b][2]);
    for (const i of ordem) {
      if (i === 0) continue;
      const a = e.res[i - 1], b = e.res[i];
      if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 4.3) continue;
      const prof = .5 - (P[i][2] / (R * 2));
      const bolso = a.bolso && b.bolso;
      const al = bolso ? 1 : (.16 + .4 * Math.max(0, Math.min(1, prof))) * (1 - .72 * foco);
      ctx.strokeStyle = bolso ? `rgba(92,255,176,${.55 + .45 * foco})` : `rgba(244,244,242,${al})`;
      ctx.lineWidth = (bolso ? 2.6 : 1.5) * Math.max(.8, Math.min(2.4, this.cam.zoom * .8));
      ctx.beginPath(); ctx.moveTo(P[i - 1][0], P[i - 1][1]); ctx.lineTo(P[i][0], P[i][1]); ctx.stroke();
    }

    // resíduos do bolso
    ctx.font = `500 10px ui-monospace, Menlo, monospace`; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    const cb = this.proj(e.centroBolso[0], e.centroBolso[1], e.centroBolso[2], esc);
    for (const i of ordem) {
      const r = e.res[i];
      if (!r.bolso) continue;
      const p = P[i];
      const rad = 3.2 * Math.max(.9, Math.min(2.2, this.cam.zoom * .7));
      const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad * 3.4);
      g.addColorStop(0, `rgba(92,255,176,${.5 * (.3 + .7 * foco)})`); g.addColorStop(1, "rgba(92,255,176,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], rad * 3.4, 0, 6.283); ctx.fill();
      ctx.fillStyle = "#5cffb0"; ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 6.283); ctx.fill();
      if (foco > .55 && this.cam.zoom > 1.8) {
        ctx.fillStyle = `rgba(244,244,242,${Math.min(1, (foco - .55) * 3)})`;
        ctx.fillText(`${r.nome}${r.num}`, p[0] + rad + 4, p[1] - 5);
      }
    }

    // anel pulsando sobre o bolso quando a câmera chega
    if (foco > .3 && this.cam.pulso > 0 && this.cam.pulso < 1) {
      const k = this.cam.pulso;
      ctx.strokeStyle = `rgba(92,255,176,${(1 - k) * .8})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cb[0], cb[1], 20 + k * Math.min(W, H) * .3, 0, 6.283); ctx.stroke();
    }

    // chosen residue
    if (this.destaque !== null) {
      const i = e.res.findIndex(q => q.num === this.destaque);
      if (i >= 0) {
        const p = P[i], r = e.res[i];
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p[0], p[1], 11, 0, 6.283); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "600 11px ui-monospace, Menlo, monospace"; ctx.textAlign = "left";
        ctx.fillText(`${r.nome}${r.num}`, p[0] + 16, p[1] + 1);
      }
    }
    // leader line from the molecule card to the pocket
    if (this.mol && this.ancora && foco > .2) {
      ctx.setLineDash([4, 5]); ctx.strokeStyle = "rgba(92,255,176,.7)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(this.ancora.x, this.ancora.y); ctx.lineTo(cb[0], cb[1]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#5cffb0"; ctx.beginPath(); ctx.arc(this.ancora.x, this.ancora.y, 3, 0, 6.283); ctx.fill();
    }

    // molécula no bolso
    const m = this.mol;
    if (m) {
      const Q = m.pts.map(p => this.proj(p[0], p[1], p[2], esc));
      const lw = Math.max(1.4, esc * .075);
      ctx.lineWidth = lw; ctx.strokeStyle = "#fff"; ctx.shadowColor = "rgba(255,255,255,.65)"; ctx.shadowBlur = 10 * foco;
      for (const b of m.bonds) {
        ctx.beginPath(); ctx.moveTo(Q[b.a][0], Q[b.a][1]); ctx.lineTo(Q[b.b][0], Q[b.b][1]); ctx.stroke();
      }
      ctx.shadowBlur = 0;
      m.atoms.forEach((a, i) => {
        if (a.el === "C") return;
        ctx.fillStyle = a.el === "N" ? "#5aa8ff" : a.el === "O" ? "#ff8f86" : a.el === "S" ? "#ffd166" : "#b69cff";
        ctx.beginPath(); ctx.arc(Q[i][0], Q[i][1], Math.max(2.2, esc * .16), 0, 6.283); ctx.fill();
      });
    }
  };
}
