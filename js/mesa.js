/* La mesa: azulejos, paelleras e ingredientes dibujados con la tarjeta gráfica.
   Cada paellera gira entera (asas, arroz y marisco) y la luz se queda quieta, como en una mesa de verdad. */
(() => {
  "use strict";
  const LARGO = 49, RADIO = 20.4;                       // cm: encuadre de cada render y radio de la paellera
  const VS = `#version 300 es
  in vec2 a; uniform vec2 uPant; uniform vec4 uCaja; uniform float uGiro; out vec2 v; out vec2 w;
  void main(){ float c=cos(uGiro), s=sin(uGiro); vec2 p=a*uCaja.zw; p=vec2(c*p.x-s*p.y, s*p.x+c*p.y);
    w=uCaja.xy+p; v=a+.5; gl_Position=vec4(w.x/uPant.x*2.-1., 1.-w.y/uPant.y*2., 0., 1.); }`;
  const FS = {
    mesa: `uniform sampler2D uA,uB; uniform float uOnda,uLado,uClaroA,uClaroB; uniform vec2 uCen,uPlato; uniform vec2 uPant; uniform float uMovil;
      void main(){ vec2 q=(w-uCen)/uLado+.5; vec2 g=q*10.; vec2 id=floor(g), l=fract(g)-.5;
        float d=distance((id+.5)/10.,(uPlato-uCen)/uLado+.5);
        float k=smoothstep(0.,1.,clamp(uOnda*2.1-d*1.55,0.,1.));
        float an=k*3.14159265, sx=max(abs(cos(an)),.02); vec2 l2=vec2(l.x/sx,l.y);
        vec2 dx=dFdx(q), dy=dFdy(q); vec2 uv=(id+.5+l2)/10.;
        vec3 A=textureGrad(uA,uv,dx,dy).rgb, B=textureGrad(uB,uv,dx,dy).rgb; vec3 c=k<.5?A:B;
        c*=mix(.45,1.,sx); if(abs(l2.x)>.497) c=vec3(.012,.018,.03);
        float cl=mix(uClaroA,uClaroB,k);
        vec2 n=w/uPant; float som=mix(smoothstep(.50,.16,n.x)*.80, smoothstep(.54,.70,n.y)*.84, uMovil);
        som=max(som, smoothstep(.16,0.,n.y)*.35); som=max(som, smoothstep(.80,1.,n.y)*.35);
        c=mix(c, cl>.5?vec3(.93,.885,.79):vec3(.018,.030,.055), som*(cl>.5?.9:1.));
        o=vec4(c,1.); }`,
    sombra: `uniform float uCm,uGiroP,uAlto,uFuerza; uniform vec2 uCenP;
      float caja(vec2 p, vec2 b, float r){ vec2 d=abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
      float forma(vec2 p){ float c=cos(uGiroP), s=sin(uGiroP); vec2 q=vec2(c*p.x+s*p.y,-s*p.x+c*p.y);
        return min(length(p)-${RADIO}, max(caja(q,vec2(23.9,4.8),1.5), -caja(q,vec2(22.6,3.5),1.))); }
      void main(){ vec2 p=(w-uCenP)/uCm; float h=1.+uAlto;
        float a=1.-smoothstep(-3.2*h,3.6*h,forma(p-vec2(3.4,3.0)*h)); float b=1.-smoothstep(-.6,1.5*h,forma(p-vec2(.8,.8)*h));
        o=vec4(0.,.004,.012,1.)*max(a*.62,b*.72)*uFuerza; }`,
    plato: `uniform sampler2D uA,uB; uniform float uGiroP,uAlfa;
      float luz(vec2 k){ return texture(uB,(clamp(v,.004,.996)+k)*.5).r*2.5; }
      void main(){ vec4 c=texture(uA,v); if(c.a<.003) discard;
        float f=mod(uGiroP/1.57079633,4.); float e=smoothstep(0.,1.,fract(f)); int i=int(floor(f)); int j=(i+1)%4;
        float l=mix(luz(vec2(float(i%2),float(i/2))), luz(vec2(float(j%2),float(j/2))), e);
        o=vec4(min(c.rgb*l,vec3(c.a)),c.a)*uAlfa; }`,
    suelto: `uniform sampler2D uA; uniform vec4 uCelda; uniform float uAlfa,uSombra;
      void main(){ vec2 m=clamp(v,.004,.996); vec2 uv=uCelda.xy+m*uCelda.zw;
        if(uSombra<.0){ o=texture(uA,uv)*uAlfa; return; }
        float s=0.; for(int i=0;i<8;i++){ float t=float(i)*.7854; s+=textureLod(uA,uCelda.xy+clamp(v+vec2(cos(t),sin(t))*uSombra,.01,.99)*uCelda.zw,3.).a; }
        o=vec4(0.,.004,.012,1.)*(s/8.)*.62*uAlfa; }`
  };

  const SUELTOS = { langostino: [0, 15], mejillon: [1, 8.5], almeja: [2, 7.5], calamar: [3, 6], limon: [4, 6.6], judia: [5, 9],
    garrofon: [6, 3.8], romero: [7, 13], esparrago: [8, 13.5], tomate: [9, 4.6], pimiento: [10, 9], pollo: [11, 10] };

  const suave = x => { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x); };

  class Mesa {
    constructor(lienzo, hueco, platos) {
      this.c = lienzo; this.hueco = hueco; this.platos = platos;
      this.pos = 0; this.vel = 0; this.meta = 0; this.giro = 0; this.acerca = 0; this.arrastra = false; this.entra = 0;
      this.quieto = false; this.tex = new Map(); this.listo = false;
      const gl = this.gl = lienzo.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
      if (!gl) throw new Error("sin webgl2");
      this.prog = {};
      for (const n in FS) this.prog[n] = this.programa(FS[n]);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.medir();
    }
    programa(fs) {
      const gl = this.gl, p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, "#version 300 es\nprecision highp float; in vec2 v; in vec2 w; out vec4 o;\n" + fs]]) {
        const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
        gl.attachShader(p, h);
      }
      gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    /* se decodifica fuera del hilo principal para no dar tirones */
    async textura(url, plana) {
      if (this.tex.has(url)) return this.tex.get(url);
      const im = new Image(); im.src = url; await im.decode();
      const bm = await createImageBitmap(im, { premultiplyAlpha: "premultiply" });
      const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, plana ? gl.R8 : gl.RGBA, plana ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, bm);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, plana ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT);
      const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      bm.close(); this.tex.set(url, t); return t;
    }
    async cargar(progreso) {
      const g = this.grande ? "g" : "p";
      const uno = async i => { const p = this.platos[i];
        [p.t, p.l, p.m] = await Promise.all([this.textura(`img/${p.id}-${g}.webp`), this.textura(`img/${p.id}-luz-${g}.webp`, true), this.textura(`img/mesa-${p.mesa}-${g}.webp`)]); };
      const s = this.textura(`img/sueltos-${g}.webp`).then(t => this.ts = t);
      await uno(0); this.listo = true; progreso && progreso();
      await s; for (let i = 1; i < this.platos.length; i++) await uno(i);
      this.todo = true;
    }
    medir() {
      const r = this.c.getBoundingClientRect(), h = this.hueco.getBoundingClientRect(), W = r.width, H = r.height;
      if (!W || !H) return;
      const dpr = this.nitidez || Math.min(devicePixelRatio || 1, W < 860 ? 1.5 : 2);   // en móvil, menos píxeles = más fluido
      const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
      this.W = W; this.H = H; if (this.c.width !== cw || this.c.height !== ch) { this.c.width = cw; this.c.height = ch; }
      this.S = h.width; this.x = h.left - r.left + h.width / 2; this.y = h.top - r.top + h.height / 2;
      this.movil = W < 860; this.grande = this.S * dpr > 1000; this.cm = this.S / LARGO;
      /* en escritorio los platos llegan de abajo a arriba por un arco; en móvil, de lado */
      this.D = this.movil ? W * .98 : H * 1.02;
    }
    lugar(d) {                                            // d: -1 el que sale, 0 el del centro, 1 el que viene
      return this.movil ? [this.x + d * this.D, this.y + d * d * this.S * .16] : [this.x + d * d * this.S * .30, this.y + d * this.D];
    }
    paso(dt) {
      dt = Math.min(dt, .05);
      if (!this.arrastra) {
        if (this.quieto) { this.pos = this.meta; this.vel = 0; }
        else if (this.sigue) {          // con el dedo en la página: respuesta directa, sin rebote
          this.pos += (this.meta - this.pos) * (1 - Math.exp(-dt * 16)); this.vel = 0;
        } else for (let k = 0; k < 4; k++) {                // muelle sin rebote, en pasos cortos: siempre continuo
          const h = dt / 4, w = 6.4, a = w * w * (this.meta - this.pos) - 2 * w * .93 * this.vel;
          this.vel += a * h; this.pos += this.vel * h;
        }
      }
      if (!this.quieto) this.giro += dt * .17;
      this.entra = this.quieto ? 1 : Math.min(this.entra + dt / 1.5, 1);
      this.acerca += ((this.abierta ? 1 : 0) - this.acerca) * (1 - Math.exp(-dt * 7));
    }
    usa(n) { const gl = this.gl, p = this.prog[n]; gl.useProgram(p.p); gl.uniform2f(p.u.uPant, this.W, this.H); return p.u; }
    pon(t, u, i) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, i); }
    dibujar() {
      if (!this.listo) return;
      const gl = this.gl, P = this.platos, n = P.length, z = gl.TRIANGLE_STRIP;
      gl.viewport(0, 0, this.c.width, this.c.height);
      const pos = Math.min(Math.max(this.pos, -.45), n - .55), a = Math.min(Math.max(Math.floor(pos), 0), n - 1), b = Math.min(a + 1, n - 1);
      const A = P[a].m ? P[a] : P[0], B = P[b].m ? P[b] : A, onda = suave((pos - a - .12) / .76);
      const L = Math.max(this.S * 120 / LARGO, this.W * 1.02, this.H * 1.02);
      const [cx, cy] = [this.x, this.y];
      let u = this.usa("mesa");
      this.pon(A.m, u.uA, 0); this.pon(B.m, u.uB, 1);
      gl.uniform4f(u.uCaja, this.W / 2, this.H / 2, this.W, this.H); gl.uniform1f(u.uGiro, 0);
      gl.uniform1f(u.uOnda, a === b ? 0 : onda); gl.uniform1f(u.uLado, L); gl.uniform2f(u.uCen, this.W / 2, this.H / 2);
      gl.uniform2f(u.uPlato, cx, cy); gl.uniform1f(u.uClaroA, A.claro ? 1 : 0); gl.uniform1f(u.uClaroB, B.claro ? 1 : 0); gl.uniform1f(u.uMovil, this.movil ? 1 : 0);
      gl.drawArrays(z, 0, 4);

      const ent = 1 - Math.pow(1 - this.entra, 3), tam = this.S * (1 + .06 * this.acerca) * (1.18 - .18 * ent);
      for (let i = 0; i < n; i++) {
        const d = i - pos; if (Math.abs(d) > 1.35 || !P[i].t) continue;
        const [x, y] = this.lugar(d), giro = this.giro - d * 3.3 - (1 - ent) * 2.6 + i * .7, cm = tam / LARGO;
        P[i].x = x; P[i].y = y;
        this.sueltos(P[i], d, x, y, cm, ent);
        u = this.usa("sombra"); gl.uniform4f(u.uCaja, x + 3 * cm, y + 3 * cm, tam * 1.5, tam * 1.5); gl.uniform1f(u.uGiro, 0);
        gl.uniform2f(u.uCenP, x, y); gl.uniform1f(u.uCm, cm); gl.uniform1f(u.uGiroP, giro); gl.uniform1f(u.uAlto, (1 - ent) * 1.6); gl.uniform1f(u.uFuerza, 1);
        gl.drawArrays(z, 0, 4);
        u = this.usa("plato"); this.pon(P[i].t, u.uA, 0); this.pon(P[i].l, u.uB, 1);
        gl.uniform4f(u.uCaja, x, y, tam, tam); gl.uniform1f(u.uGiro, giro); gl.uniform1f(u.uGiroP, ((giro % 6.2831853) + 6.2831853) % 6.2831853); gl.uniform1f(u.uAlfa, 1);
        gl.drawArrays(z, 0, 4);
      }
    }
    /* ingredientes que llegan volando y se posan alrededor de la paellera */
    sueltos(p, d, x0, y0, cm, ent) {
      if (!this.ts) return;
      const gl = this.gl, lista = this.movil ? p.movil : p.ancho;
      for (let pasada = 0; pasada < 2; pasada++) lista.forEach((s, k) => {
        if (!this.movil && this.W / this.H < 1.38 && s[1] > 142 && s[1] < 220) return;      // sin sitio junto al texto
        const [cel, lar] = SUELTOS[s[0]], ang = s[1] * Math.PI / 180, r = s[2], g0 = s[3] * Math.PI / 180, e = (s[4] || 1);
        const f = suave(Math.min(1 - (Math.abs(d) * 1.9 - k * .07), ent * 1.7 - .25 - k * .09)); if (f <= 0) return;
        const lejos = 1 - f, R = r * cm, vx = lejos * 34 * cm * (!this.movil && Math.cos(ang) < 0 ? .15 : 1), vy = lejos * 34 * cm * (this.movil ? (Math.sin(ang) < 0 ? -.1 : .5) : 1.2), a2 = ang + lejos * (this.movil ? .1 : .3) * (d >= 0 ? 1 : -1);
        const x = this.x + (x0 - this.x) * .55 + Math.cos(a2) * (R + vx), y = this.y + (y0 - this.y) * .55 - Math.sin(a2) * (R + vy);
        const alto = lejos * 1.0, t = lar * cm * e * (1 + alto * .7), giro = g0 + lejos * 2.4 * (k % 2 ? 1 : -1) + Math.sin(this.giro * 1.3 + k) * .045;
        const u = this.usa("suelto"); this.pon(this.ts, u.uA, 0);
        gl.uniform4f(u.uCelda, cel % 4 * .25 + .0039, Math.floor(cel / 4) / 3 + .0052, .2422, .3229);
        const so = pasada === 0, des = so ? (.5 + alto * 6) * cm : 0;
        gl.uniform4f(u.uCaja, x + des, y + des, t, t); gl.uniform1f(u.uGiro, giro); gl.uniform1f(u.uAlfa, Math.min(f * 3, 1) * (so ? 1 - alto * .6 : 1));
        gl.uniform1f(u.uSombra, so ? .02 + alto * .06 : -1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
    }
  }
  window.Mesa = Mesa;
})();
