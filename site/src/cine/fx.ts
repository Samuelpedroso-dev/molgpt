// @ts-nocheck
// Acabamento de cinema. A cena vai para uma textura e depois recebe brilho, lente, granulado e ondas de choque
const TRI = `#version 300 es
out vec2 uv; void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,0,1);}`;
const HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uTex;`;
const BRIGHT = HEAD + `void main(){vec3 c=texture(uTex,uv).rgb; float l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(.45,1.,l),1);}`;
const BLUR = HEAD + `uniform vec2 uStep; void main(){vec3 c=texture(uTex,uv).rgb*.227;
  float w[4]=float[](.195,.122,.054,.016);
  for(int i=1;i<5;i++){c+=(texture(uTex,uv+uStep*float(i)).rgb+texture(uTex,uv-uStep*float(i)).rgb)*w[i-1];}
  o=vec4(c,1);}`;
const FINAL = HEAD + `uniform sampler2D uBloom,uWide,uStreak;
uniform float uTime,uKick,uVoice,uAspect; uniform vec2 uMouse; uniform vec4 uShock[4];
void main(){
  vec2 p=uv;
  float ring=0.;
  for(int i=0;i<4;i++){ // ondas de choque dobram a imagem
    vec4 s=uShock[i]; if(s.w<=0.) continue;
    vec2 d=(p-s.xy)*vec2(uAspect,1); float r=length(d); float x=(r-s.z)*14.;
    float k=exp(-x*x)*s.w; p-=normalize(d+1e-5)*k*.035/vec2(uAspect,1); ring+=k;
  }
  vec2 c=p-.5; float ab=.001+uKick*.006;
  vec3 col=vec3(texture(uTex,p+c*ab*2.).r, texture(uTex,p).g, texture(uTex,p-c*ab*2.).b);
  col+=texture(uBloom,p).rgb*(.42+uKick*.3)+texture(uWide,p).rgb*(.3+uVoice*.3);
  col+=texture(uStreak,p).rgb*vec3(.35,.55,1.)*.3;                 // reflexo anamórfico azulado
  vec2 m=(uv-uMouse)*vec2(uAspect,1); col+=vec3(.25,.3,.55)*exp(-dot(m,m)*90.)*.06;
  col+=vec3(.6,.7,1.)*ring*.12;
  col=mix(col, 1.-exp(-col*1.6), smoothstep(.55,1.1,max(col.r,max(col.g,col.b))));   // segura o estouro
  col=mix(col, col*col*(3.-2.*col), .45);
  col*=1.-dot(c,c)*.85;
  float g=fract(sin(dot(uv*vec2(1317.,731.)+fract(uTime),vec2(12.9898,78.233)))*43758.5453);
  col+=(g-.5)*.035;
  o=vec4(col,1);
}`;
const SPARK_VS = `#version 300 es
in vec4 aSpark; uniform float uDpr; out vec3 vC;
void main(){ gl_Position=vec4(aSpark.xy,0,1); gl_PointSize=max(0.,aSpark.z*5.)*uDpr;
  vC=(.5+.5*cos(6.283*(aSpark.w+vec3(0,.33,.67))))*aSpark.z; }`;
const SPARK_FS = `#version 300 es
precision mediump float; in vec3 vC; out vec4 o; void main(){o=vec4(vC,1);}`;
const N = 900;

export class Cinema {
  constructor(view) {
    this.view = view; const gl = (this.gl = view.gl);
    this.bright = view.program(TRI, BRIGHT); this.blur = view.program(TRI, BLUR); this.final = view.program(TRI, FINAL);
    this.spark = view.program(SPARK_VS, SPARK_FS);
    this.empty = gl.createVertexArray(); this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.buf = gl.createBuffer(); this.data = new Float32Array(N * 4); this.vel = new Float32Array(N * 2); this.head = 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.DYNAMIC_DRAW);
    const loc = gl.getAttribLocation(this.spark, 'aSpark');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.shocks = new Float32Array(16); this.next = 0; this.targets = [];
    this.resize();
  }
  target(w, h) {
    const gl = this.gl, tex = gl.createTexture(), fbo = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.activeTexture(gl.TEXTURE0);
    return { tex, fbo, w, h };
  }
  resize() {
    const gl = this.gl;
    for (const t of this.targets) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    const s = d => this.target(Math.max(2, W / d | 0), Math.max(2, H / d | 0));
    this.targets = [this.scene, this.a, this.b, this.c, this.d, this.e] = [this.target(W, H), s(4), s(4), s(10), s(10), s(8)];
  }
  shock(x, y, power = 1) { this.shocks.set([x, y, 0.001, power], (this.next++ % 4) * 4); }
  emit(x, y, dx, dy, count, hue) {
    for (let i = 0; i < count; i++) {
      const k = this.head++ % N, a = Math.random() * 6.283, v = Math.random() * 0.5;
      this.data.set([x, y, 0.5 + Math.random() * 0.5, hue + Math.random() * 0.2], k * 4);
      this.vel.set([Math.cos(a) * v + dx, Math.sin(a) * v + dy], k * 2);
    }
  }
  begin() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fbo); gl.viewport(0, 0, this.scene.w, this.scene.h); }
  pass(prog, src, dst, setup) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fbo : null);
    gl.viewport(0, 0, dst ? dst.w : gl.drawingBufferWidth, dst ? dst.h : gl.drawingBufferHeight);
    gl.useProgram(prog); gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0);
    setup?.(n => gl.getUniformLocation(prog, n));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  end(o, dt) {
    const gl = this.gl, d = this.data;
    for (let i = 0; i < N; i++) {
      if (d[i * 4 + 2] <= 0) continue;
      d[i * 4] += this.vel[i * 2] * dt; d[i * 4 + 1] += this.vel[i * 2 + 1] * dt; d[i * 4 + 2] -= dt * 0.9;
      this.vel[i * 2] *= 0.95; this.vel[i * 2 + 1] = this.vel[i * 2 + 1] * 0.95 - dt * 0.15;
    }
    gl.useProgram(this.spark); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    gl.uniform1f(gl.getUniformLocation(this.spark, 'uDpr'), this.view.dpr);
    gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, N);
    for (let i = 0; i < 16; i += 4) if (this.shocks[i + 3] > 0) { this.shocks[i + 2] += dt * 0.9; this.shocks[i + 3] -= dt * 0.8; }
    gl.disable(gl.BLEND); gl.bindVertexArray(this.empty);
    const blur = (src, dst, x, y) => this.pass(this.blur, src, dst, u => gl.uniform2f(u('uStep'), x, y));
    const { scene, a, b, c, d: dd, e } = this;
    this.pass(this.bright, scene, a);
    blur(a, b, 1.4 / a.w, 0); blur(b, a, 0, 1.4 / a.h);
    blur(a, c, 2 / c.w, 0); blur(c, dd, 0, 2 / c.h); blur(dd, c, 2.5 / c.w, 0); blur(c, dd, 0, 2.5 / c.h);
    blur(a, e, 7 / e.w, 0);
    [[a, 1], [dd, 2], [e, 3]].forEach(([t, unit]) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex); });
    gl.activeTexture(gl.TEXTURE0);
    this.pass(this.final, scene, null, u => {
      gl.uniform1i(u('uBloom'), 1); gl.uniform1i(u('uWide'), 2); gl.uniform1i(u('uStreak'), 3);
      gl.uniform1f(u('uTime'), o.time); gl.uniform1f(u('uKick'), o.kick); gl.uniform1f(u('uVoice'), o.voice);
      gl.uniform1f(u('uAspect'), o.aspect); gl.uniform2f(u('uMouse'), o.mx, o.my); gl.uniform4fv(u('uShock'), this.shocks);
    });
    // solta as texturas para não ler e escrever na mesma no próximo quadro
    for (const unit of [1, 2, 3]) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.activeTexture(gl.TEXTURE0); gl.enable(gl.BLEND);
  }
}
