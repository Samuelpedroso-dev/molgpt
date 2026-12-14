// @ts-nocheck
// Partículas na placa de vídeo. Cada forma vira uma textura de alvos e a física leva a nuvem de uma para outra
export const TRI = `#version 300 es
out vec2 uv; void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,0,1);}`;
const HASH = `
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec4 h4(vec2 p){return vec4(h1(p),h1(p+17.31),h1(p+41.93),h1(p+73.17));}
vec3 flow(vec3 p,float t){
  return vec3(sin(p.z+t)+cos(p.y*1.3-t*.7), sin(p.x*1.1-t*.6)+cos(p.z*.9+t), sin(p.y*1.2+t*.8)+cos(p.x-t*.5));
}`;
const SIM = `#version 300 es
precision highp float;
uniform sampler2D uPos,uVel,uTA,uTB;
uniform float uTime,uDt,uMix,uScatter,uDust,uBoot,uPulse,uLife,uFlowA,uFlowB;
uniform vec4 uMouse,uLorenz,uBlast;
uniform vec3 uMouseVel;
layout(location=0) out vec4 oPos;
layout(location=1) out vec4 oVel;
${HASH}
// o atrator de Lorenz de verdade, na mesma escala da forma
vec3 lorenz(vec3 p){
  vec3 b=p/uLorenz.w+uLorenz.xyz; float x=b.x,z=b.y,y=b.z;
  vec3 d=vec3(10.*(y-x), x*(28.-z)-y, x*y-8./3.*z);
  vec3 w=vec3(d.x,d.z,d.y)*uLorenz.w*.11; float l=length(w);
  return l>1.3?w*1.3/l:w;
}
void main(){
  ivec2 ij=ivec2(gl_FragCoord.xy); vec4 r=h4(vec2(ij));
  vec4 P=texelFetch(uPos,ij,0); vec3 p=P.xyz, v=texelFetch(uVel,ij,0).xyz;
  vec4 A=texelFetch(uTA,ij,0), B=texelFetch(uTB,ij,0);
  float k=clamp((uMix-r.x*.3)/.7,0.,1.); k=k*k*(3.-2.*k);
  vec3 tg=mix(A.xyz,B.xyz,k);
  // poeira para o resto da página, um volume grande e lento
  vec3 D=(r.yzw-.5)*vec3(10.,6.,8.)+flow((r.yzw-.5)*3.,uTime*.04)*.35;
  float kd=clamp((uDust-r.y*.4)/.6,0.,1.); kd=kd*kd*(3.-2.*kd);
  tg=mix(tg,D,kd);
  // abertura, tudo nasce de um ponto de luz e explode
  if(uBoot>1.5){vec3 d0=normalize(r.yzw-.5+1e-4); p=d0*.015; v=d0*(.8+r.x*2.2)+vec3(0,0,r.y-.5);}
  else if(uBoot>.5){p=tg;v=vec3(0);}
  float sc=sin(3.14159*k)*uScatter+uPulse*(.4+r.z);
  vec3 spring=(tg-p)*18.-v*6.5;
  float fl=mix(uFlowA,uFlowB,k)*(1.-kd);
  vec3 acc=mix(spring,(lorenz(p)-v)*4.+(tg-p)*.08,fl);
  acc+=flow(p*1.5+r.w,uTime*.25)*(uLife*(.1+r.y*.2)+sc*7.)*(.4+r.y);
  vec3 d=p-uMouse.xyz; float m=exp(-dot(d,d)*10.)*abs(uMouse.w);
  acc+=uMouseVel*exp(-dot(d,d)*6.)*4.;
  vec3 db=p-uBlast.xyz; acc+=normalize(db+1e-4)*exp(-dot(db,db)*2.5)*uBlast.w*60.*(.5+r.y);
  if(uMouse.w>0.) acc+=(normalize(d+1e-4)*14.+cross(vec3(0,0,1),d)*10.)*m;
  else acc+=(-d*9.+cross(vec3(0,1,0),d)*15.)*m;
  v+=acc*uDt; p+=v*uDt;
  if(any(isnan(p))||length(p)>12.||(fl>.5&&length(p)>1.9)){p=tg;v=vec3(0);}
  float col=k<.5?A.w:B.w;
  if(kd>.5) col=r.z<.04?10.:floor(r.w*10.);
  oPos=vec4(p,col); oVel=vec4(v,0);
}`;
const DRAW_VS = `#version 300 es
precision highp float;
uniform sampler2D uPos,uVel;
uniform mat4 uVP; uniform float uFocus,uAperture,uPx,uGain,uTime; uniform vec4 uLight;
uniform vec3 uPal[11];
out vec3 vCol; out float vSoft;
${HASH}
void main(){
  int W=textureSize(uPos,0).x; ivec2 ij=ivec2(gl_VertexID%W,gl_VertexID/W);
  vec4 P=texelFetch(uPos,ij,0); vec3 v=texelFetch(uVel,ij,0).xyz; vec4 r=h4(vec2(ij));
  gl_Position=uVP*vec4(P.xyz,1);
  float w=max(gl_Position.w,.05);
  float coc=abs(w-uFocus)*uAperture;
  int ci=int(clamp(P.w,0.,10.)+.5);
  float big=(ci==10||r.x>.988)?2.2:1.;
  float sharp=uPx*(.0012+r.y*.0016)*big/w;
  float size=min(sharp+coc*uPx*.018,uPx*.05);
  gl_PointSize=max(size,1.2);
  vec3 c=uPal[ci];
  float tw=.55+.45*sin(r.z*6.283+uTime*(1.1+r.y*2.6));
  float spd=length(v);
  c=mix(c,vec3(1),clamp(spd*.08,0.,.6));
  vec3 dl=P.xyz-uLight.xyz; float lit=exp(-dot(dl,dl)*7.)*uLight.w;
  c=mix(c,vec3(1.,.97,.92),lit*.6);
  float energy=(1.+lit*2.5)*(.35+tw*.75+spd*.15)*max(sharp*sharp,1.)/(gl_PointSize*gl_PointSize);
  vCol=c*energy*uGain*smoothstep(.15,.6,w);
  vSoft=clamp(coc*2.5,0.,1.);
}`;
const DRAW_FS = `#version 300 es
precision mediump float; in vec3 vCol; in float vSoft; out vec4 o;
void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard;
  float a=mix(exp(-d*d*4.),smoothstep(1.,.82,d)*.85+smoothstep(1.,.9,d)*.25,vSoft);
  o=vec4(vCol*a,1); }`;
const FADE = `#version 300 es
precision mediump float; uniform float uFade; out vec4 o; void main(){o=vec4(0,0,0,uFade);}`;

export function hexes(list) {
  const out = new Float32Array(list.length * 3);
  list.forEach((h, i) => [1, 3, 5].forEach((j, k) => (out[i * 3 + k] = parseInt(h.slice(j, j + 2), 16) / 255)));
  return out;
}

export class Cine {
  constructor(canvas, size, opts = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: !!opts.alpha, premultipliedAlpha: true, preserveDrawingBuffer: !!opts.keep, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL2 com textura de ponto flutuante indisponível');
    this.gl = gl; this.canvas = canvas; this.size = size; this.count = size * size; this.drawCount = this.count;
    this.sim = this.program(TRI, SIM); this.drawP = this.program(DRAW_VS, DRAW_FS); this.fader = this.program(TRI, FADE);
    this.loc = new Map(); this.vao = gl.createVertexArray();
    this.bufs = [0, 1].map(() => {
      const pos = this.tex(null), vel = this.tex(null), fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pos, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, vel, 0);
      return { pos, vel, fbo };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.targets = [];
    this.cur = 0; this.boot = true; gl.enable(gl.BLEND);
    this.resize();
  }
  tex(data) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, this.size, this.size, 0, gl.RGBA, gl.FLOAT, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  // uma forma, com N pontos e uma cor por ponto, vira textura de alvos
  setTarget(i, forma) {
    const n = this.count, m = forma.c.length, d = new Float32Array(n * 4);
    for (let q = 0; q < n; q++) { const s = q % m; d[q * 4] = forma.p[s * 3]; d[q * 4 + 1] = forma.p[s * 3 + 1]; d[q * 4 + 2] = forma.p[s * 3 + 2]; d[q * 4 + 3] = forma.c[s]; }
    const gl = this.gl;
    if (this.targets[i]) { gl.bindTexture(gl.TEXTURE_2D, this.targets[i]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.size, this.size, gl.RGBA, gl.FLOAT, d); }
    else this.targets[i] = this.tex(d);
  }
  program(vs, fs) {
    const gl = this.gl, prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    return prog;
  }
  u(prog, name) { let m = this.loc.get(prog); if (!m) this.loc.set(prog, (m = {})); return m[name] ??= this.gl.getUniformLocation(prog, name); }
  set(prog, values) {
    const gl = this.gl;
    for (const [k, v] of Object.entries(values)) {
      const l = this.u(prog, k);
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (v.length === 4) gl.uniform4fv(l, v);
      else if (v.length === 16) gl.uniformMatrix4fv(l, false, v);
      else gl.uniform3fv(l, v);
    }
  }
  bind(unit, tex) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }
  step(o) {
    const gl = this.gl, src = this.bufs[this.cur], dst = this.bufs[1 - this.cur];
    const ta = this.targets[o.a] ?? this.targets[0], tb = this.targets[o.b] ?? ta;
    this.bind(0, src.pos); this.bind(1, src.vel); this.bind(2, ta); this.bind(3, tb); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, this.size, this.size); gl.disable(gl.BLEND);
    gl.useProgram(this.sim); gl.bindVertexArray(this.vao);
    ['uPos', 'uVel', 'uTA', 'uTB'].forEach((n, i) => gl.uniform1i(this.u(this.sim, n), i));
    this.set(this.sim, { uFlowA: o.flowA ?? 0, uFlowB: o.flowB ?? 0, uLorenz: o.lorenz ?? [0, 0, 0, 1], uBlast: o.blast ?? [0, 0, 0, 0], uMouseVel: o.mouseVel ?? [0, 0, 0], uTime: o.time, uDt: o.dt, uMix: o.mix, uScatter: o.scatter ?? 1, uDust: o.dust ?? 0, uPulse: o.pulse ?? 0, uLife: o.life ?? 1, uBoot: this.boot ? (o.burst ? 2 : 1) : 0, uMouse: o.mouse });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); this.boot = false; this.cur = 1 - this.cur;
  }
  fade(amount) {
    const gl = this.gl;
    gl.useProgram(this.fader); gl.bindVertexArray(this.vao);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(this.u(this.fader, 'uFade'), amount); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  draw(o) {
    const gl = this.gl, b = this.bufs[this.cur];
    this.bind(0, b.pos); this.bind(1, b.vel); gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(this.drawP); gl.bindVertexArray(this.vao);
    gl.uniform1i(this.u(this.drawP, 'uPos'), 0); gl.uniform1i(this.u(this.drawP, 'uVel'), 1);
    gl.uniform3fv(this.u(this.drawP, 'uPal[0]'), o.palette);
    this.set(this.drawP, { uVP: o.vp, uFocus: o.focus, uAperture: o.aperture, uPx: this.canvas.height, uGain: o.gain, uTime: o.time, uLight: o.light ?? [0, 0, 0, 0] });
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, this.drawCount);
  }
  resize() {
    this.dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.w = innerWidth; this.h = innerHeight;
    this.canvas.width = this.w * this.dpr | 0; this.canvas.height = this.h * this.dpr | 0;
  }
  dispose() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

// câmera, com o recorte deslocado para a forma ficar ao lado do texto
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
export function camera(eye, at, roll, fov, aspect, shiftX = 0, shiftY = 0) {
  const z = norm(sub(eye, at)), x = norm(cross([Math.sin(roll), Math.cos(roll), 0], z)), y = cross(z, x);
  const view = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  const t = 1 / Math.tan(fov / 2), n = 0.05, f = 60, p = new Float32Array(16);
  p[0] = t / aspect; p[5] = t; p[10] = (f + n) / (n - f); p[11] = -1; p[14] = 2 * f * n / (n - f);
  p[8] = -shiftX; p[9] = -shiftY;
  const vp = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += p[r + k * 4] * view[k + c * 4]; vp[r + c * 4] = s; }
  return { vp, x, y, z };
}
export function project(vp, [x, y, z], w, h) {
  const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  return [(cx / cw * 0.5 + 0.5) * w, (0.5 - cy / cw * 0.5) * h, cw];
}
// ponto do mouse no espaço, na profundidade do centro da cena
export function mouseRay(c, eye, nx, ny, fov, aspect, dist, shiftX = 0, shiftY = 0) {
  const tf = Math.tan(fov / 2), mx = (nx + shiftX) * tf * aspect, my = (ny + shiftY) * tf;
  const r = norm([c.x[0] * mx + c.y[0] * my - c.z[0], c.x[1] * mx + c.y[1] * my - c.z[1], c.x[2] * mx + c.y[2] * my - c.z[2]]);
  return eye.map((v, i) => v + r[i] * dist);
}
