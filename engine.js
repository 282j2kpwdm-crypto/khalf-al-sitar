'use strict';
// محرك رسوم صغير مكتوب لهذه اللعبة (WebGL2 دون مكتبات): إضاءة، ظلال، انعكاس، توهج، ضباب، جسيمات.
// لا يعرف شيئاً عن المباراة: يأخذ مجسمات ومواضع ويرسمها.
const Engine = (() => {
  // ---------- رياضيات ----------
  const M = {
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
    ortho(s, n, f) { return [1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]; },
    look(e, c) {
      let z = norm(sub(e, c)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
      return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
    },
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
    // إزاحة ثم دوران (ص ثم س ثم ع) ثم تحجيم
    trs(t, ry = 0, rx = 0, rz = 0, s = 1) {
      const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
      return [(cy * cz + sy * sx * sz) * s, cx * sz * s, (-sy * cz + cy * sx * sz) * s, 0,
        (-cy * sz + sy * sx * cz) * s, cx * cz * s, (sy * sz + cy * sx * cz) * s, 0,
        sy * cx * s, -sx * s, cy * cx * s, 0, t[0], t[1], t[2], 1];
    },
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  // ---------- بناء المجسمات ----------
  // كل رأس: موضع 3، عمود 3، لون 3، مادة 1. المادة: 0 عادي، >0 متوهج، -1 أرض مبللة، -2 عشب، -3 رخام
  class Geo {
    constructor() { this.v = []; }
    tri(a, b, c, col, m, na, nb, nc) {
      const n = na ? null : norm(cross(sub(b, a), sub(c, a)));
      for (const [p, q] of [[a, na || n], [b, nb || n], [c, nc || n]]) this.v.push(p[0], p[1], p[2], q[0], q[1], q[2], col[0], col[1], col[2], m);
    }
    quad(a, b, c, d, col, m = 0) { this.tri(a, b, c, col, m); this.tri(a, c, d, col, m); }
    // صندوق: مركز قاعدته (x,y,z)
    box(x, y, z, w, h, d, color, m = 0, ry = 0) {
      const col = typeof color === 'string' ? hex(color) : color, c = Math.cos(ry), s = Math.sin(ry);
      const p = (dx, dy, dz) => [x + dx * c + dz * s, y + dy, z - dx * s + dz * c];
      const a = w / 2, b = d / 2;
      this.quad(p(-a, 0, b), p(a, 0, b), p(a, h, b), p(-a, h, b), col, m); this.quad(p(a, 0, -b), p(-a, 0, -b), p(-a, h, -b), p(a, h, -b), col, m);
      this.quad(p(a, 0, b), p(a, 0, -b), p(a, h, -b), p(a, h, b), col, m); this.quad(p(-a, 0, -b), p(-a, 0, b), p(-a, h, b), p(-a, h, -b), col, m);
      this.quad(p(-a, h, b), p(a, h, b), p(a, h, -b), p(-a, h, -b), col, m); this.quad(p(-a, 0, -b), p(a, 0, -b), p(a, 0, b), p(-a, 0, b), col, m);
      return this;
    }
    // أسطوانة أو مخروط ناقص
    cyl(x, y, z, r0, r1, h, color, m = 0, seg = 16, cap = true) {
      const col = typeof color === 'string' ? hex(color) : color, slope = (r0 - r1) / (h || 1);
      for (let i = 0; i < seg; i++) {
        const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        const p0 = [x + ca * r0, y, z + sa * r0], p1 = [x + cb * r0, y, z + sb * r0], p2 = [x + cb * r1, y + h, z + sb * r1], p3 = [x + ca * r1, y + h, z + sa * r1];
        const na = norm([ca, slope, sa]), nb = norm([cb, slope, sb]);
        this.tri(p0, p3, p2, col, m, na, na, nb); this.tri(p0, p2, p1, col, m, na, nb, nb);
        if (cap && r1 > 0) this.tri([x, y + h, z], p2, p3, col, m, [0, 1, 0], [0, 1, 0], [0, 1, 0]);
      }
      return this;
    }
    ball(x, y, z, rx, ry, rz, color, m = 0, seg = 14, rings = 9, from = 0) {
      const col = typeof color === 'string' ? hex(color) : color;
      const p = (i, j) => { const a = i / seg * Math.PI * 2, t = from + j / rings * (Math.PI - from * 1); const b = Math.PI - t;
        const n = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; return [[x + n[0] * rx, y + n[1] * ry, z + n[2] * rz], norm([n[0] / rx, n[1] / ry, n[2] / rz])]; };
      for (let i = 0; i < seg; i++) for (let j = 0; j < rings; j++) {
        const [a, na] = p(i, j), [b, nb] = p(i + 1, j), [c, nc] = p(i + 1, j + 1), [d, nd] = p(i, j + 1);
        this.tri(a, c, b, col, m, na, nc, nb); this.tri(a, d, c, col, m, na, nd, nc);
      }
      return this;
    }
    // قبة: النصف العلوي من كرة
    dome(x, y, z, r, h, color, m = 0, seg = 20) { return this.ball(x, y, z, r, h, r, color, m, seg, 7, Math.PI / 2); }
    // حلقة أفقية مسطحة
    ring(x, y, z, r0, r1, color, m = 0, seg = 48) {
      const col = typeof color === 'string' ? hex(color) : color;
      for (let i = 0; i < seg; i++) {
        const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, p = (r, t) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
        this.tri(p(r0, a), p(r1, b), p(r1, a), col, m, [0, 1, 0], [0, 1, 0], [0, 1, 0]); this.tri(p(r0, a), p(r0, b), p(r1, b), col, m, [0, 1, 0], [0, 1, 0], [0, 1, 0]);
      }
      return this;
    }
  }

  // ---------- المظللات ----------
  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in float m;
  uniform mat4 uVP, uM, uL; uniform float uFlip;
  out vec3 vP, vN, vC; out float vM; out vec4 vS;
  void main(){ vec4 w = uM * vec4(p,1.); vP = w.xyz; vN = mat3(uM) * n; vC = c; vM = m; vS = uL * w;
    vec4 q = w; q.y *= uFlip; gl_Position = uVP * q; }`;
  const FS = `#version 300 es
  precision highp float;
  in vec3 vP, vN, vC; in float vM; in vec4 vS; out vec4 o;
  uniform highp sampler2DShadow uShadow; uniform sampler2D uRefl;
  uniform vec3 uEye, uMoon, uMoonC, uSky, uGround, uFog, uTint; uniform float uFogD, uTime, uHasRefl, uClip, uShadowOn, uAlpha;
  uniform vec4 uLP[12]; uniform vec3 uLC[12]; uniform vec2 uRes;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
  void main(){
    if (uClip > 0. && vP.y < .03) discard;
    vec3 N = normalize(vN), V = normalize(uEye - vP), base = vC;
    float wet = 0.;
    if (vM < -.5 && vM > -1.5) {             // رصف مبلل: بلاط وبرك
      vec2 g = vP.xz * .9; g.x += step(1., mod(floor(g.y),2.)) * .5; vec2 f = fract(g);
      float joint = step(.04, f.x) * step(.04, f.y);
      base *= (.82 + .3 * h(floor(g))) * mix(.62, 1., joint);
      wet = smoothstep(.42, .72, noise(vP.xz * .23) + .18 * noise(vP.xz * 1.7));
      base *= mix(1., .6, wet);
    } else if (vM < -1.5 && vM > -2.5) { base *= .7 + .45 * noise(vP.xz * 3.) + .25 * noise(vP.xz * .4); }
    else if (vM < -2.5) { float k = noise(vP.xz*1.3 + noise(vP.xy*2.)*2.); base *= .9 + .22 * k; wet = .45; }
    else if (vM == 0.) base *= .94 + .1 * noise(vP.xy * 2.2 + vP.zz * 1.7);
    float sh = 1.;
    if (uShadowOn > .5) {
      vec3 s = vS.xyz / vS.w * .5 + .5;
      if (s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1. && s.z < 1.) {
        float e = 1. / 2048.; s.z -= .0016 + .003 * (1. - max(dot(N,uMoon),0.));
        sh = .25 * (texture(uShadow, s + vec3(-e,-e,0)) + texture(uShadow, s + vec3(e,-e,0)) + texture(uShadow, s + vec3(-e,e,0)) + texture(uShadow, s + vec3(e,e,0)));
      }
    }
    vec3 light = mix(uGround, uSky, N.y * .5 + .5) + uMoonC * max(dot(N, uMoon), 0.) * sh;
    vec3 spec = vec3(0);
    for (int i = 0; i < 12; i++) {
      vec3 d = uLP[i].xyz - vP; float r = uLP[i].w; if (r <= 0.) continue;
      float l = length(d), a = clamp(1. - l / r, 0., 1.); a *= a; vec3 L = d / max(l, .001);
      light += uLC[i] * a * (max(dot(N, L), 0.) * .85 + .15);
      spec += uLC[i] * a * pow(max(dot(N, normalize(L + V)), 0.), 60.) * (wet * 2.4 + .08);
    }
    vec3 col = base * light + spec;
    col += uMoonC * pow(max(dot(N, normalize(uMoon + V)), 0.), 80.) * sh * (wet + .05);
    col += uSky * pow(1. - max(dot(N, V), 0.), 3.) * .5;          // حافة ضوئية
    if (uHasRefl > .5 && wet > .01 && N.y > .9) {
      vec2 uv = gl_FragCoord.xy / uRes;
      uv += (vec2(noise(vP.xz*3.+uTime*.6), noise(vP.zx*3.-uTime*.5)) - .5) * .012;
      vec3 r = texture(uRefl, uv).rgb;
      col = mix(col, col * .45 + r, wet * (.35 + .5 * pow(1. - max(V.y, 0.), 2.)));
    }
    float glow = 0.;
    if (vM > 0.) { float fl = .93 + .07 * sin(uTime * 2.3 + vP.x * 7. + vP.y * 5.); col = vC * (.55 + vM * fl) + col * .15; glow = clamp(vM * .75, 0., 1.); }
    col *= uTint;
    float f = 1. - exp(-pow(distance(uEye, vP) * uFogD, 2.));
    col = mix(col, uFog, f); glow *= 1. - f * .8;
    o = vec4(col, uAlpha < 1. ? uAlpha : glow);
  }`;
  const QUAD = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0, 1); }`;
  const SKY = `#version 300 es
  precision highp float; out vec4 o; uniform vec2 uRes; uniform vec3 uF, uR, uU, uMoon, uTop, uHor; uniform float uTime, uFov, uFlip;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
  void main(){
    vec2 q = (gl_FragCoord.xy / uRes * 2. - 1.) * uFov; q.x *= uRes.x / uRes.y;
    vec3 d = normalize(uF + uR * q.x + uU * q.y); d.y = abs(d.y);
    vec3 col = mix(uHor, uTop, pow(clamp(d.y, 0., 1.), .55));
    vec2 sp = vec2(atan(d.z, d.x) * 90., d.y * 140.); float s = h(floor(sp));
    float star = step(.986, s) * smoothstep(.45, 0., length(fract(sp) - .5)) * smoothstep(.04, .3, d.y);
    star *= .6 + .4 * sin(uTime * 2. + s * 60.);
    float m = dot(d, uMoon); float disc = smoothstep(.99925, .99945, m);
    float halo = pow(max(m, 0.), 220.) * .35 + pow(max(m, 0.), 14.) * .09;
    vec2 cp = d.xz / (d.y + .18) * 1.6 + uTime * .006;
    float cl = smoothstep(.48, .9, noise(cp) * .65 + noise(cp * 2.7) * .35) * smoothstep(0., .25, d.y);
    col += vec3(.5,.45,.85) * cl * .13 + vec3(.9,.92,1.) * star + vec3(1.,.93,.78) * (disc * (.85 + .15 * noise(d.xy*240.)) + halo);
    o = vec4(col, disc * .8 + star * .6);
  }`;
  const POST = `#version 300 es
  precision highp float; out vec4 o; uniform sampler2D uTex, uBloom; uniform vec2 uRes, uStep; uniform int uMode;
  void main(){
    vec2 uv = gl_FragCoord.xy / uRes;
    if (uMode == 0) { vec4 c = texture(uTex, uv); float l = max(c.r, max(c.g, c.b)); o = vec4(c.rgb * clamp(c.a + max(l - .85, 0.) * 2., 0., 1.), 1); return; }
    if (uMode == 1) { vec3 c = texture(uTex, uv).rgb * .227;
      c += (texture(uTex, uv + uStep * 1.385).rgb + texture(uTex, uv - uStep * 1.385).rgb) * .316;
      c += (texture(uTex, uv + uStep * 3.231).rgb + texture(uTex, uv - uStep * 3.231).rgb) * .07; o = vec4(c, 1); return; }
    vec3 c = texture(uTex, uv).rgb + texture(uBloom, uv).rgb * 1.35;
    c = (c * (2.2 * c + .2)) / (c * (1.9 * c + .65) + .12);          // منحنى لوني سينمائي
    vec2 d = uv - .5; c *= 1. - dot(d, d) * .55;
    o = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453) - .5) / 255., 1);
  }`;
  const PVS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec4 c; layout(location=2) in float s; uniform mat4 uVP; uniform float uScale; out vec4 vC;
  void main(){ gl_Position = uVP * vec4(p,1.); gl_PointSize = clamp(s * uScale / gl_Position.w, 1., 64.); vC = c; }`;
  const PFS = `#version 300 es
  precision mediump float; in vec4 vC; out vec4 o;
  void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = vC.a * smoothstep(1., 0., d); o = vec4(vC.rgb * a, a); }`;

  function create(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'default', preserveDrawingBuffer: false });
    if (!gl) return null;
    const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const program = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
      return { p, u }; };
    const main = program(VS, FS), sky = program(QUAD, SKY), post = program(QUAD, POST), part = program(PVS, PFS);
    const emptyVao = gl.createVertexArray();

    function mesh(geo) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.v), gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]].forEach(([i, n, off]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, off); });
      gl.bindVertexArray(null);
      return { vao, buf, count: geo.v.length / 10 };
    }

    // ظل القمر: يُرسم مرة لكل مشهد ثابت
    const SIZE = 2048;
    const shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SIZE, SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const shadowFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    const blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

    function target(w, h, depth, samples) {
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const rbs = [];
      const rb = (format, attach, n) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attach, gl.RENDERBUFFER, r); rbs.push(r); };
      let draw = fb;
      if (samples > 1) { draw = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, draw); rb(gl.RGBA8, gl.COLOR_ATTACHMENT0, samples); }
      if (depth) rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT, samples > 1 ? samples : 0);
      return { tex, fb, draw, w, h, free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); if (draw !== fb) gl.deleteFramebuffer(draw); rbs.forEach(r => gl.deleteRenderbuffer(r)); } };
    }
    let T = null, key = '';
    function targets(w, h, q) {
      const k = `${w}x${h}${q.bloom}${q.refl}${q.msaa}`; if (k === key) return T;
      if (T) Object.values(T).forEach(t => t?.free()); key = k;
      const bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2), samples = Math.min(q.msaa, gl.getParameter(gl.MAX_SAMPLES));
      return T = { scene: target(w, h, true, samples), a: q.bloom ? target(bw, bh) : null, b: q.bloom ? target(bw, bh) : null, refl: q.refl ? target(Math.max(1, w >> 1), Math.max(1, h >> 1), true, 0) : null };
    }

    const pbuf = gl.createBuffer(), pvao = gl.createVertexArray();
    gl.bindVertexArray(pvao); gl.bindBuffer(gl.ARRAY_BUFFER, pbuf);
    [[0, 3, 0], [1, 4, 12], [2, 1, 28]].forEach(([i, n, off]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, off); });
    gl.bindVertexArray(null);

    const lp = new Float32Array(48), lc = new Float32Array(36);
    const draw = (m, model) => { gl.uniformMatrix4fv(main.u.uM, false, model); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.count); };
    const I = M.trs([0, 0, 0]);
    let shadowKey = null, lightVP = I;

    function bakeShadow(scene) {
      const dir = norm(scene.env.moon), c = scene.env.center || [0, 0, 0];
      lightVP = M.mul(M.ortho(scene.env.extent || 34, 1, 140), M.look([c[0] + dir[0] * 60, c[1] + dir[1] * 60, c[2] + dir[2] * 60], c));
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb); gl.viewport(0, 0, SIZE, SIZE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      gl.useProgram(main.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.uniformMatrix4fv(main.u.uVP, false, lightVP); gl.uniform1f(main.u.uFlip, 1); gl.uniform1f(main.u.uShadowOn, 0); gl.uniform1f(main.u.uHasRefl, 0); gl.uniform1f(main.u.uClip, 0);
      gl.uniform1i(main.u.uShadow, 0); gl.uniform1i(main.u.uRefl, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, blank);
      // العمق فقط: لا قراءة من خريطة الظل أثناء كتابتها
      gl.activeTexture(gl.TEXTURE0); const dummy = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, dummy);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      draw(scene.mesh, I); gl.deleteTexture(dummy);
    }

    function uniforms(scene, cam, f, res) {
      const e = scene.env, u = main.u;
      gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uMoon, norm(e.moon)); gl.uniform3fv(u.uMoonC, e.moonColor); gl.uniform3fv(u.uSky, e.sky); gl.uniform3fv(u.uGround, e.ground);
      gl.uniform3fv(u.uFog, e.fog); gl.uniform3fv(u.uTint, f.tint || [1, 1, 1]); gl.uniform1f(u.uFogD, e.fogDensity); gl.uniform1f(u.uTime, f.time % 600); gl.uniform1f(u.uAlpha, 1);
      lp.fill(0); lc.fill(0);
      [...scene.lights, ...(f.lights || [])].slice(-12).forEach((l, i) => { lp.set([...l.p, l.r], i * 4); lc.set(l.c, i * 3); });
      gl.uniform4fv(u.uLP, lp); gl.uniform3fv(u.uLC, lc); gl.uniform2f(u.uRes, res[0], res[1]);
    }

    function drawSky(scene, cam, f, w, h, flip) {
      gl.disable(gl.DEPTH_TEST); gl.useProgram(sky.p); gl.bindVertexArray(emptyVao);
      const fwd = norm(sub(cam.at, cam.eye)), right = norm(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
      gl.uniform2f(sky.u.uRes, w, h); gl.uniform3fv(sky.u.uF, flip ? [fwd[0], -fwd[1], fwd[2]] : fwd); gl.uniform3fv(sky.u.uR, right); gl.uniform3fv(sky.u.uU, flip ? [up[0], -up[1], up[2]] : up);
      gl.uniform3fv(sky.u.uMoon, norm(scene.env.moonDisc || scene.env.moon)); gl.uniform3fv(sky.u.uTop, scene.env.top); gl.uniform3fv(sky.u.uHor, scene.env.fog);
      gl.uniform1f(sky.u.uTime, f.time % 600); gl.uniform1f(sky.u.uFov, Math.tan(cam.fov / 2)); gl.uniform1f(sky.u.uFlip, flip ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    }

    // f: { time, objects:[{mesh, model, alpha}], particles:Float32Array, lights, tint }
    function render(scene, cam, f, quality) {
      const w = canvas.width, h = canvas.height; if (!w || !h) return;
      if (shadowKey !== scene) { bakeShadow(scene); shadowKey = scene; }
      const t = targets(w, h, quality);
      const vp = M.mul(M.persp(cam.fov, w / h, .3, 260), M.look(cam.eye, cam.at));
      gl.useProgram(main.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadowTex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, blank);
      const pass = (fbo, pw, ph, flip) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, pw, ph); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (!scene.env.indoor) drawSky(scene, cam, f, pw, ph, flip); else { gl.clearColor(...scene.env.fog, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
        gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(main.p); uniforms(scene, cam, f, [pw, ph]);
        gl.uniformMatrix4fv(main.u.uVP, false, vp); gl.uniformMatrix4fv(main.u.uL, false, lightVP); gl.uniform1i(main.u.uShadow, 0); gl.uniform1i(main.u.uRefl, 1);
        gl.uniform1f(main.u.uFlip, flip ? -1 : 1); gl.uniform1f(main.u.uClip, flip ? 1 : 0); gl.uniform1f(main.u.uShadowOn, 1);
        gl.uniform1f(main.u.uHasRefl, !flip && t.refl ? 1 : 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, !flip && t.refl ? t.refl.tex : blank);
        draw(scene.mesh, I);
        for (const o of f.objects) if (!o.alpha) draw(o.mesh, o.model);
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
        for (const o of f.objects) if (o.alpha) { gl.uniform1f(main.u.uAlpha, o.alpha); draw(o.mesh, o.model); }
        gl.uniform1f(main.u.uAlpha, 1);
        if (!flip && f.particles?.length) {
          gl.useProgram(part.p); gl.uniformMatrix4fv(part.u.uVP, false, vp); gl.uniform1f(part.u.uScale, ph * .5);
          gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE); gl.bindVertexArray(pvao); gl.bindBuffer(gl.ARRAY_BUFFER, pbuf);
          gl.bufferData(gl.ARRAY_BUFFER, f.particles, gl.STREAM_DRAW); gl.drawArrays(gl.POINTS, 0, f.particles.length / 8);
        }
        gl.disable(gl.BLEND); gl.depthMask(true);
      };
      if (t.refl) pass(t.refl.fb, t.refl.w, t.refl.h, true);
      pass(t.scene.draw, w, h, false);
      if (t.scene.draw !== t.scene.fb) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.scene.draw); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.scene.fb);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      gl.disable(gl.DEPTH_TEST); gl.useProgram(post.p); gl.bindVertexArray(emptyVao); gl.uniform1i(post.u.uTex, 0); gl.uniform1i(post.u.uBloom, 1);
      const quad = (fbo, pw, ph, mode, tex, step) => {
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, blank);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
        if (mode === 2 && t.a) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.a.tex); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, pw, ph); gl.uniform2f(post.u.uRes, pw, ph); gl.uniform1i(post.u.uMode, mode);
        if (step) gl.uniform2f(post.u.uStep, step[0], step[1]); gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      if (t.a) {
        quad(t.a.fb, t.a.w, t.a.h, 0, t.scene.tex);
        for (let i = 1; i <= 2; i++) { quad(t.b.fb, t.a.w, t.a.h, 1, t.a.tex, [i / t.a.w, 0]); quad(t.a.fb, t.a.w, t.a.h, 1, t.b.tex, [0, i / t.a.h]); }
      }
      quad(null, w, h, 2, t.scene.tex);
      gl.bindVertexArray(null);
      return vp;
    }
    return { gl, mesh, render, free(m) { gl.deleteBuffer(m.buf); gl.deleteVertexArray(m.vao); } };
  }
  return { M, Geo, create, hex, norm };
})();
