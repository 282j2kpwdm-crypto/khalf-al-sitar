'use strict';
// عالم اللعبة المرئي: المدينة، الشخصيات، المباني من الداخل، قاعة المحاكمة والمؤثرات.
// للعرض فقط: لا يقرأ من الخادم ولا يقرر شيئاً، ويأخذ ما تعرضه الشاشات أصلاً.
const World = (() => {
  const { M, Geo, hex } = Engine;
  const TAU = Math.PI * 2;
  let seed = 11; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = list => list[Math.floor(rnd() * list.length)];

  // ---------- الشخصيات ----------
  const OUTFIT = {
    agent: { coat: '#27335f', trim: '#e0b54a', legs: '#1b2140', skin: '#d9a67e', hair: '#1c1420', hat: 'fedora', tie: 1 },
    analyst: { coat: '#1f8f8a', trim: '#f1f3fa', legs: '#2b2f45', skin: '#c98f68', hair: '#4a2c1a', glasses: 1 },
    courier: { coat: '#d97a2b', trim: '#3a2a1c', legs: '#37445f', skin: '#e2b08a', hair: '#2a1a12', hat: 'cap', bag: 1 },
    archivist: { coat: '#7a5230', trim: '#d9c08a', legs: '#3a2d24', skin: '#d4a078', hair: '#b9b4ad', glasses: 1, long: 1, book: 1 },
    engineer: { coat: '#3f7d4a', trim: '#f2c230', legs: '#2f4a38', skin: '#a9714c', hair: '#15100d', hat: 'hard', belt: 1 },
    doctor: { coat: '#e9edf5', trim: '#d6455d', legs: '#39435f', skin: '#dcab84', hair: '#3a2416', long: 1, cross: 1 },
    shadow: { coat: '#3a2466', trim: '#1fb8b0', legs: '#1a1230', skin: '#b98666', hair: '#0e0a14', hood: 1, long: 1 },
    director: { coat: '#6e1f33', trim: '#e0b54a', legs: '#2a1620', skin: '#d6a47c', hair: '#c9ced8', tie: 1, beard: 1 },
  };

  function parts(id) {
    const o = OUTFIT[id] ?? OUTFIT.agent, P = {};
    const make = fn => { const g = new Geo(); fn(g); return g; };
    P.torso = make(g => {
      g.cyl(0, 0, 0, .27, .36, .62, o.coat, 0, 14, false).ball(0, .62, 0, .37, .17, .27, o.coat).cyl(0, -.08, 0, .28, .28, .14, o.legs, 0, 14);
      g.box(0, .18, .305, .13, .5, .04, o.tie ? '#f1f3fa' : o.trim); if (o.tie) g.box(0, .2, .33, .06, .4, .03, o.trim);
      g.cyl(0, .72, 0, .1, .1, .12, o.skin, 0, 10);
      if (o.long) g.cyl(0, -.5, 0, .4, .3, .5, o.coat, 0, 14, false);
      if (o.belt) g.cyl(0, .02, 0, .3, .3, .09, o.trim, 0, 14, false).box(.24, -.12, .18, .14, .2, .1, '#6b4a2a');
      if (o.bag) g.box(-.4, -.12, .02, .16, .34, .42, '#5a3a22').box(-.14, .1, .31, .07, .66, .03, '#5a3a22', 0, 0);
      if (o.cross) g.box(.17, .45, .31, .12, .04, .02, o.trim, .3).box(.17, .41, .31, .04, .12, .02, o.trim, .3);
      g.box(-.17, .48, .31, .08, .08, .03, o.trim, .55);
    });
    P.head = make(g => {
      g.ball(0, .2, 0, .24, .27, .23, o.skin);
      for (const x of [-.085, .085]) g.ball(x, .23, .207, .034, .028, .02, '#f5f6fa', 0, 8, 5).ball(x, .23, .224, .017, .019, .012, '#1a1424', 0, 8, 5).box(x, .285, .215, .09, .022, .025, o.hair);
      g.ball(0, .17, .232, .033, .045, .04, o.skin, 0, 8, 5).box(0, .085, .212, .09, .018, .02, '#8a4a3c');
      for (const x of [-.24, .24]) g.ball(x, .2, 0, .04, .065, .045, o.skin, 0, 8, 5);
      if (!o.hood) g.ball(0, .29, -.025, .258, .21, .252, o.hair, 0, 14, 7, Math.PI * .42).ball(0, .2, -.09, .235, .22, .18, o.hair);
      if (o.beard) g.ball(0, .075, .12, .15, .1, .12, o.hair).box(0, .11, .225, .14, .035, .03, o.hair);
      if (o.glasses) { for (const x of [-.09, .09]) g.box(x, .2, .235, .13, .018, .012, '#c3cadb', .25).box(x, .262, .235, .13, .018, .012, '#c3cadb', .25); g.box(0, .235, .24, .06, .014, .012, '#c3cadb', .25); }
      if (o.hat === 'fedora') g.cyl(0, .4, 0, .38, .36, .04, '#141a33', 0, 18).cyl(0, .43, 0, .23, .2, .2, '#141a33', 0, 18).cyl(0, .45, 0, .235, .232, .06, o.trim, .2, 18, false);
      if (o.hat === 'cap') g.dome(0, .36, 0, .26, .17, o.coat).box(0, .37, .25, .3, .035, .18, o.trim);
      if (o.hat === 'hard') g.dome(0, .36, 0, .28, .22, o.trim).cyl(0, .35, 0, .32, .32, .035, o.trim, 0, 18).box(0, .42, .25, .09, .07, .04, '#fff7d0', 1);
      if (o.hood) g.ball(0, .27, -.06, .3, .32, .28, o.coat, 0, 14, 9).box(0, .06, .19, .3, .12, .06, o.trim, .15);
    });
    P.upperArm = make(g => g.ball(0, 0, 0, .12, .12, .12, o.coat).cyl(0, -.4, 0, .082, .11, .4, o.coat, 0, 10, false));
    P.foreArm = make(g => {
      g.ball(0, 0, 0, .085, .085, .085, o.coat).cyl(0, -.32, 0, .065, .083, .32, o.coat, 0, 10, false).cyl(0, -.35, 0, .072, .072, .05, o.trim, 0, 10, false).ball(0, -.43, 0, .068, .09, .052, o.skin);
    });
    P.bookArm = o.book ? make(g => g.box(.02, -.55, .06, .09, .3, .24, '#2f5bd7').box(.02, -.54, .07, .1, .27, .23, '#f1f3fa')) : null;
    P.thigh = make(g => g.ball(0, 0, 0, .13, .13, .13, o.legs).cyl(0, -.48, 0, .095, .13, .48, o.legs, 0, 10, false));
    P.shin = make(g => g.ball(0, 0, 0, .097, .097, .097, o.legs).cyl(0, -.44, 0, .075, .095, .44, o.legs, 0, 10, false).ball(0, -.47, .07, .1, .08, .19, '#14101c').box(0, -.55, .07, .19, .035, .35, '#08070c'));
    return P;
  }

  // ---------- المدينة ----------
  const SPOTS = {};   // مبنى -> { door, top, color }
  const ORDER = ['hq', 'lab', 'archive', 'power', 'watch', 'research'];
  ORDER.forEach((id, i) => {
    const a = -Math.PI / 2 + i * TAU / 6, x = Math.cos(a) * 21, z = Math.sin(a) * 21;
    SPOTS[id] = { x, z, ry: Math.atan2(-x, -z), door: [x * .68, 0, z * .68], face: Math.atan2(x, z) };
  });

  // رسم بإحداثيات المبنى المحلية: +ع تتجه إلى الساحة
  function local(g, x0, z0, ry) {
    const c = Math.cos(ry), s = Math.sin(ry), tr = (x, z) => [x0 + x * c + z * s, z0 - x * s + z * c];
    const L = {
      box(x, y, z, w, h, d, col, m = 0, r = 0) { const [a, b] = tr(x, z); g.box(a, y, b, w, h, d, col, m, ry + r); return L; },
      cyl(x, y, z, r0, r1, h, col, m = 0, seg = 16, cap = true) { const [a, b] = tr(x, z); g.cyl(a, y, b, r0, r1, h, col, m, seg, cap); return L; },
      ball(x, y, z, rx, ry2, rz, col, m = 0, seg = 14, rings = 9) { const [a, b] = tr(x, z); g.ball(a, y, b, rx, ry2, rz, col, m, seg, rings); return L; },
      dome(x, y, z, r, h, col, m = 0) { const [a, b] = tr(x, z); g.dome(a, y, b, r, h, col, m, 24); return L; },
      // صف نوافذ على واجهة: بإطار وعتبة، ومضاءة بدرجات
      windows(z, x0w, x1w, y0, y1, nx, ny, lit, side = 0) {
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const u = x0w + (x1w - x0w) * (i + .5) / nx, v = y0 + (y1 - y0) * (j + .5) / ny, w = (x1w - x0w) / nx * .58, h = (y1 - y0) / ny * .62;
          const on = rnd() < .68, col = on ? pick(lit) : '#18233f', m = on ? rnd(.25, .8) : 0;
          const put = (off, dy, ww, hh, dd, cc, mm) => side ? L.box(side * (z + off), v + dy - hh / 2, u, dd, hh, ww, cc, mm) : L.box(u, v + dy - hh / 2, z + off, ww, hh, dd, cc, mm);
          put(0, 0, w + .14, h + .14, .08, '#0d1230', 0); put(.04, 0, w, h, .07, col, m); put(.08, 0, .05, h, .03, '#0d1230', 0); put(.09, -h / 2 - .1, w + .24, .09, .14, '#8c93ad', 0);
        }
        return L;
      },
    };
    return L;
  }

  const WARM = ['#ffd27a', '#ffbe55', '#ffe6ad'], COOL = ['#8fe8ff', '#b7c8ff', '#ffd27a'];
  const BUILD = {
    hq(b) {   // برج مدرّج بأعمدة وتاج ذهبي
      b.box(0, 0, 0, 10, .5, 8, '#3b3556').box(0, .5, 0, 8.4, 5, 6.4, '#55496e').box(0, 5.5, 0, 8.9, .4, 6.9, '#caa04c')
        .box(0, 5.9, -.2, 6, 4.2, 4.6, '#5e5178').box(0, 10.1, -.2, 6.4, .35, 5, '#caa04c').box(0, 10.45, -.3, 3.6, 3, 3, '#6a5c86').box(0, 13.45, -.3, 4, .3, 3.4, '#f0c65a', .35)
        .cyl(0, 13.7, -.3, 1.5, 0, 2.6, '#e0b54a', .25, 4).cyl(0, 16.2, -.3, .05, .05, 2, '#c3cadb').box(.55, 17.5, -.3, 1.1, .7, .06, '#d6455d', .45);
      for (let i = -3; i <= 3; i++) if (i) b.cyl(i * 1.25, .5, 3.65, .3, .24, 4.4, '#e6e0d2', 0, 14).box(i * 1.25, 4.9, 3.65, .75, .25, .75, '#e6e0d2').box(i * 1.25, .5, 3.65, .75, .2, .75, '#e6e0d2');
      b.box(0, 5.15, 3.5, 9, .45, 1.2, '#e6e0d2').box(0, .5, 3.24, 2.1, 3.2, .12, '#1a1230').box(-.55, .5, 3.3, .9, 3, .1, '#ffca6a', .6).box(.55, .5, 3.3, .9, 3, .1, '#ffca6a', .6);
      b.windows(3.22, -4, -1.3, 1.2, 4.8, 2, 2, WARM).windows(3.22, 1.3, 4, 1.2, 4.8, 2, 2, WARM).windows(2.11, -2.8, 2.8, 6.4, 9.8, 4, 2, WARM).windows(1.22, -1.6, 1.6, 10.8, 13.2, 3, 1, WARM);
      for (const s of [-1, 1]) b.windows(4.22, -2.8, 2.8, 1.2, 4.8, 4, 2, WARM, s).windows(3.02, -2.2, 1.8, 6.4, 9.8, 3, 2, WARM, s);
      for (const x of [-4.6, 4.6]) b.cyl(x, .5, 4.2, .28, .34, .9, '#caa04c').ball(x, 1.75, 4.2, .34, .5, .34, '#ff9a3d', 1);
      for (const x of [-2.6, 2.6]) b.box(x, 2.2, 3.4, .9, 2.6, .06, '#4b2a86', .12).ball(x, 3.8, 3.46, .22, .22, .05, '#e0b54a', .6);
    },
    lab(b) {   // مختبر بمدخنتين وخزانات متوهجة
      b.box(0, 0, 0, 10, .3, 8, '#26343c').box(-1, .3, -.4, 7, 5.4, 5.8, '#3d5560').box(-1, 5.7, -.4, 7.4, .35, 6.2, '#6fd08c', .25).box(-1.8, 6.05, -1, 3.6, 2, 3, '#486672').box(-1.8, 8.05, -1, 4, .25, 3.4, '#8c93ad');
      for (const [x, z, h] of [[-3.4, -2.4, 7], [-1.6, -2.6, 5.5]]) b.cyl(x, 5.7, z, .55, .42, h, '#7b8597').cyl(x, 5.7 + h * .75, z, .5, .5, .35, '#e0566b', .6).cyl(x, 5.7 + h, z, .52, .52, .2, '#222838');
      for (const z of [-1.6, 1.4]) b.cyl(3.8, .3, z, 1.15, 1.15, .4, '#222838').cyl(3.8, .7, z, 1, 1, 3.2, '#57f29a', .45).cyl(3.8, 3.9, z, 1.15, .6, .8, '#7b8597').cyl(3.8, 1.8, z, 1.06, 1.06, .18, '#222838', 0, 18, false).cyl(3.8, 2.9, z, 1.06, 1.06, .18, '#222838', 0, 18, false);
      b.box(2.9, 4.4, -.1, 2.4, .22, .22, '#8c93ad').box(2.6, 3.3, -.1, 2, .22, .22, '#8c93ad').cyl(1.9, 3.3, -.1, .13, .13, 1.4, '#8c93ad');
      b.windows(2.55, -4.2, 2.2, 2.6, 5.3, 5, 2, ['#7dffb4', '#b6ffd6', '#8fe8ff']).windows(4.5, -2.8, 2.2, 1.2, 5, 4, 2, ['#7dffb4', '#8fe8ff'], -1);
      b.box(-1, .3, 2.55, 2, 2, .14, '#101820').box(-1, .3, 2.62, 1.6, 1.85, .08, '#7dffb4', .55).box(-1, 2.35, 3, 2.8, .18, 1.1, '#6fd08c', .2);
    },
    archive(b) {   // معبد للسجلات: درج وأعمدة وجبهة مثلثة
      for (let i = 0; i < 4; i++) b.box(0, i * .28, .9 - i * .22, 10.6 - i * .6, .28, 8.4 - i * .5, '#b9a58c');
      b.box(0, 1.12, -.8, 8, 4.8, 4.6, '#8a6a55');
      for (let i = 0; i < 6; i++) { const x = -3.9 + i * 1.56; b.cyl(x, 1.12, 2.5, .36, .29, 4.5, '#e8dcc4', 0, 14).box(x, 1.12, 2.5, .88, .22, .88, '#d9c9a8').box(x, 5.6, 2.5, .88, .28, .88, '#d9c9a8'); }
      b.box(0, 5.88, .5, 9.6, .7, 6.2, '#d9c9a8');
      for (let i = 0; i < 8; i++) b.box(0, 6.58 + i * .24, .5, 9.6 - i * 1.18, .24, 6.2, i % 2 ? '#c98a55' : '#b97a48');
      b.ball(0, 7.25, 3.65, .45, .45, .1, '#e0b54a', .7).box(0, 5.97, 3.62, 5.6, .12, .06, '#e0b54a', .45);
      b.box(0, 1.12, 1.52, 2.2, 3.2, .12, '#3a2418').box(0, 1.12, 1.6, 1.8, 2.9, .06, '#ffb45e', .55).box(0, 1.12, 1.66, .08, 2.9, .04, '#3a2418');
      b.windows(1.52, -3.8, -1.4, 2.2, 4.8, 2, 2, WARM).windows(1.52, 1.4, 3.8, 2.2, 4.8, 2, 2, WARM);
      for (const s of [-1, 1]) b.windows(4.02, -2.6, 1, 2.2, 5, 3, 2, WARM, s).cyl(s * 4.9, 0, 4.4, .45, .55, 1.4, '#b9a58c').ball(s * 4.9, 1.75, 4.4, .32, .42, .32, '#ffb45e', .9);
    },
    watch(b) {   // برج مراقبة بشرفة دائرية
      b.box(0, 0, 0, 7.5, 2.6, 6, '#2e3a66').box(0, 2.6, 0, 7.9, .3, 6.4, '#7aa2ff', .25).cyl(0, 2.9, -.4, 1.75, 1.2, 8, '#43528a', 0, 10);
      for (let i = 0; i < 4; i++) b.cyl(0, 4 + i * 1.8, -.4, 1.75 - i * .11, 1.72 - i * .11, .22, '#7aa2ff', .5, 20, false);
      b.cyl(0, 10.9, -.4, 2, 3, .8, '#2e3a66', 0, 20).cyl(0, 11.7, -.4, 2.85, 2.85, 1.9, '#9fd6ff', .45, 20, false).cyl(0, 13.6, -.4, 3.2, .6, 1.1, '#2e3a66', 0, 20).cyl(0, 14.6, -.4, .12, .05, 2.6, '#c3cadb').ball(0, 17.3, -.4, .2, .2, .2, '#ff4d6a', 1);
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; b.box(Math.cos(a) * 2.9, 11.7, -.4 + Math.sin(a) * 2.9, .12, 1.9, .12, '#222c52'); }
      b.windows(3.02, -3.4, -1.2, .6, 2.4, 2, 1, COOL).windows(3.02, 1.2, 3.4, .6, 2.4, 2, 1, COOL).box(0, 0, 3.04, 1.8, 2.1, .1, '#0d1230').box(0, 0, 3.1, 1.4, 1.95, .06, '#9fd6ff', .55);
      for (const x of [-3, 3]) b.box(x, 2.9, 2.4, .6, .3, .5, '#222c52').ball(x, 3.4, 2.5, .28, .28, .28, '#1a2242').ball(x, 3.4, 2.75, .1, .1, .06, '#ff4d6a', 1);
    },
    power(b) {   // محطة طاقة: برجا تبريد ومفاعل وأبراج أسلاك
      b.box(0, 0, 0, 11, .3, 8, '#33232c').box(0, .3, 1, 5, 3.4, 3.6, '#5a3a48').box(0, 3.7, 1, 5.3, .3, 3.9, '#e0566b', .3);
      for (const x of [-3.6, 3.6]) b.cyl(x, .3, -1.2, 2, 1.25, 4.5, '#8a7f8c', 0, 22, false).cyl(x, 4.8, -1.2, 1.25, 1.55, 2.4, '#9a8f9c', 0, 22, false).cyl(x, 7.1, -1.2, 1.62, 1.62, .25, '#e0566b', .5, 22, false).cyl(x, 2.2, -1.2, 1.68, 1.65, .3, '#33232c', 0, 22, false);
      b.cyl(0, 4, .8, 1.3, 1.3, .6, '#33232c').ball(0, 5.3, .8, 1, 1, 1, '#ff8a4d', .95, 18, 12).cyl(0, 5.2, .8, 1.5, 1.5, .14, '#c3cadb', 0, 24, false).cyl(0, 5.75, .8, 1.25, 1.25, .1, '#c3cadb', 0, 24, false);
      b.windows(2.82, -2.2, -.9, 1.1, 3.2, 1, 2, ['#ffb08a', '#ffd27a']).windows(2.82, .9, 2.2, 1.1, 3.2, 1, 2, ['#ffb08a', '#ffd27a']).box(0, .3, 2.84, 1.5, 2.2, .1, '#1a0e14').box(0, .3, 2.9, 1.15, 2.05, .06, '#ff8a4d', .6);
      for (const x of [-5, 5]) { for (const dx of [-.4, .4]) b.box(x + dx, 0, 2.6, .12, 6, .12, '#8c93ad'); for (let y = 1; y < 6; y += 1) b.box(x, y, 2.6, .9, .07, .07, '#8c93ad'); b.box(x, 5.8, 2.6, 1.7, .14, .14, '#8c93ad').ball(x, 6.2, 2.6, .14, .14, .14, '#ff4d6a', 1); }
    },
    research(b) {   // مركز أبحاث بقبة زجاجية وهوائي
      b.cyl(0, 0, 0, 5.2, 5.2, .35, '#1f3b4a', 0, 32).cyl(0, .35, 0, 4.4, 4.4, 3.6, '#2c5566', 0, 32).cyl(0, 3.95, 0, 4.8, 4.8, .35, '#c3cadb', 0, 32).cyl(0, 2.9, 0, 4.46, 4.46, .16, '#1fb8b0', .8, 32, false)
        .dome(0, 4.3, 0, 3.8, 3.4, '#5fe6df', .3).cyl(0, 4.3, 0, 3.88, 3.88, .2, '#1f3b4a', 0, 32, false);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; for (let j = 1; j < 7; j++) { const t = j / 7 * Math.PI / 2; b.ball(Math.cos(a) * 3.86 * Math.cos(t), 4.3 + Math.sin(t) * 3.46, Math.sin(a) * 3.86 * Math.cos(t), .11, .11, .11, '#1f3b4a', 0, 6, 4); } }
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; if (Math.sin(a) < .93) b.box(Math.cos(a) * 4.42, 1, Math.sin(a) * 4.42, .55, 1.5, .55, i % 3 ? '#a9f6ff' : '#24485a', i % 3 ? .5 : 0, -a); }
      b.cyl(0, 7.6, 0, .18, .1, 2.6, '#c3cadb').ball(0, 10.4, 0, .34, .34, .34, '#1fb8b0', 1).cyl(0, 9.4, 0, 1, 1, .08, '#c3cadb', 0, 24, false);
      b.box(0, .35, 4.3, 2.3, 2.6, .9, '#1f3b4a').box(0, .35, 4.78, 1.7, 2.2, .06, '#8ffff6', .55).box(0, 2.95, 4.8, 2.8, .18, 1.2, '#1fb8b0', .3);
    },
  };

  function tree(g, x, z, s = 1) {
    g.cyl(x, 0, z, .2 * s, .13 * s, 1.5 * s, '#5a3b2a', 0, 8);
    const leaf = pick(['#2f7a55', '#3a8f62', '#256a5c', '#4a8a48']);
    if (rnd() > .45) for (let i = 0; i < 3; i++) g.cyl(x, (1 + i * .75) * s, z, (1.15 - i * .27) * s, 0, 1.35 * s, leaf, 0, 11, false);
    else { g.ball(x, 2.2 * s, z, .95 * s, .85 * s, .95 * s, leaf, 0, 11, 7); for (let i = 0; i < 4; i++) g.ball(x + rnd(-.65, .65) * s, rnd(1.8, 2.8) * s, z + rnd(-.65, .65) * s, .5 * s, .46 * s, .5 * s, leaf, 0, 9, 6); }
  }
  function lamp(g, x, z, color) {
    g.cyl(x, 0, z, .2, .16, .35, '#1a2040', 0, 8).cyl(x, .35, z, .07, .05, 3.3, '#2a3358', 0, 8).cyl(x, 3.65, z, .1, .3, .25, '#2a3358', 0, 8).ball(x, 4.08, z, .22, .26, .22, color, 1.3).cyl(x, 4.3, z, .34, .05, .22, '#2a3358', 0, 8);
  }
  function bench(g, x, z, ry) {
    const L = local(g, x, z, ry);
    L.box(0, .45, 0, 1.9, .1, .6, '#8a5a34').box(0, .75, -.3, 1.9, .42, .08, '#8a5a34').box(-.8, 0, 0, .12, .45, .55, '#1a2040').box(.8, 0, 0, .12, .45, .55, '#1a2040');
  }
  function car(g, x, z, ry, color) {
    const L = local(g, x, z, ry);
    L.box(0, .35, 0, 1.5, .55, 3, color).box(0, .9, -.2, 1.36, .52, 1.55, color).box(0, .95, -.2, 1.4, .38, 1.4, '#14203f', .06).box(-.45, .58, 1.5, .32, .18, .05, '#fff2c0', 1.1).box(.45, .58, 1.5, .32, .18, .05, '#fff2c0', 1.1).box(-.45, .58, -1.5, .32, .18, .05, '#ff3b55', 1).box(.45, .58, -1.5, .32, .18, .05, '#ff3b55', 1);
    for (const sx of [-.72, .72]) for (const sz of [-1, 1]) L.box(sx, .02, sz, .26, .62, .62, '#0a0a10').box(sx * 1.19, .18, sz, .04, .3, .3, '#8c93ad');
  }

  function cityGeo() {
    const g = new Geo(); seed = 11;
    g.box(0, -1, 0, 150, .98, 150, '#262b45', -1);
    // الساحة: حلقات رخام، شعار، ونافورة
    g.ring(0, .005, 0, 0, 10.5, '#4a4668', -1).ring(0, .012, 0, 10.5, 11.1, '#caa04c', -3).ring(0, .012, 0, 5.4, 5.75, '#caa04c', -3).ring(0, .01, 0, 7.6, 7.75, '#1fb8b0', .35).ring(0, .011, 0, 5.75, 6.8, '#6a6390', -3);
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * TAU / 6 + TAU / 12; g.box(Math.cos(a) * 8.3, 0, Math.sin(a) * 8.3, .16, .016, 4, '#caa04c', -3, -a + Math.PI / 2); }
    g.cyl(0, 0, 0, 3.6, 3.4, .55, '#d9d0bd', -3, 32, false).ring(0, .55, 0, 2.95, 3.4, '#e8dfca', -3).ring(0, .42, 0, 0, 2.98, '#1f8fb4', -1).cyl(0, 0, 0, .9, .6, 1.5, '#d9d0bd', -3, 14).cyl(0, 1.5, 0, .5, 1.5, .4, '#e8dfca', -3, 22).ring(0, 1.91, 0, 0, 1.44, '#35c8e0', .35)
      .cyl(0, 1.9, 0, .3, .2, 1.4, '#d9d0bd', -3, 10).cyl(0, 3.3, 0, .15, .75, .3, '#caa04c', 0, 16);
    // عين المنظمة فوق النافورة
    g.ball(0, 4.55, 0, .62, .62, .62, '#1fb8b0', 1, 20, 14);
    // الشوارع إلى المباني
    for (const id of ORDER) {
      const s = SPOTS[id], L = local(g, 0, 0, Math.atan2(s.x, s.z));
      L.box(0, 0, 14.2, 4.6, .03, 7.6, '#1c2036', -1);
      for (const x of [-2.55, 2.55]) L.box(x, 0, 14.2, .45, .16, 7.6, '#8c93ad', -3);
      for (let z = 11.2; z < 17.6; z += 1.4) L.box(0, .032, z, .14, .005, .7, '#f0d37a', .35);
      BUILD[id](local(g, s.x, s.z, s.ry));
    }
    // بين المباني: حدائق وأشجار ومقاعد وأعمدة إنارة
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + i * TAU / 6 + TAU / 12, at = (r, off = 0) => [Math.cos(a + off) * r, Math.sin(a + off) * r];
      const [gx, gz] = at(17.5);
      g.ring(gx, .02, gz, 0, 4.1, '#2c6a47', -2).ring(gx, .03, gz, 4.1, 4.45, '#8c93ad', -3);
      tree(g, ...at(18.5), 1.5); tree(g, ...at(16.4, .1), 1); tree(g, ...at(16.4, -.1), 1.1); tree(g, ...at(20.8, .07), 1.25);
      for (let k = 0; k < 40; k++) { const [fx, fz] = [gx + rnd(-3, 3), gz + rnd(-3, 3)]; g.ball(fx, .14, fz, .09, .09, .09, pick(['#ff7aa8', '#ffd45e', '#8fe8ff', '#c39bff']), rnd(.05, .35), 6, 4); }
      for (let k = -3; k <= 3; k++) { const [hx, hz] = at(13.3, k * .035); g.ball(hx, .36, hz, .42, .4, .42, '#1f5c40', 0, 9, 6); }
      bench(g, ...at(12), Math.atan2(-Math.cos(a), -Math.sin(a)));
      lamp(g, ...at(11.6, .17), '#ffd98a'); lamp(g, ...at(11.6, -.17), '#ffd98a');
    }
    car(g, ...[SPOTS.lab.x * .52, SPOTS.lab.z * .52], SPOTS.lab.face + .02, '#b8324a'); car(g, SPOTS.research.x * .6 + 1.2, SPOTS.research.z * .6 - .6, SPOTS.research.face + Math.PI, '#2f5bd7');
    // أفق المدينة البعيد
    for (let i = 0; i < 70; i++) {
      const a = i / 70 * TAU + rnd(-.03, .03), r = rnd(38, 58), x = Math.cos(a) * r, z = Math.sin(a) * r, w = rnd(3, 6), h = rnd(5, 20), ry = Math.atan2(-x, -z);
      const L = local(g, x, z, ry);
      L.box(0, 0, 0, w, h, w, pick(['#1a2148', '#202858', '#2a2460', '#17304e'])).box(0, h, 0, w * .6, rnd(.4, 2.5), w * .6, '#141a38');
      for (let y = 1.2; y < h - .6; y += 1.25) for (let u = -w / 2 + .6; u < w / 2 - .3; u += .95) if (rnd() > .62) L.box(u, y, w / 2, .38, .55, .05, pick(['#ffd27a', '#ffd27a', '#8fe8ff', '#c39bff']), rnd(.2, .7));
      if (rnd() > .8) L.cyl(0, h, 0, .08, .04, rnd(2, 5), '#8c93ad').ball(0, h + 4, 0, .18, .18, .18, '#ff4d6a', 1);
    }
    return g;
  }

  // ---------- داخل المباني ----------
  function roomShell(g, wall, floor, trim) {
    g.box(0, -.5, 0, 16, .5, 14, floor, -3);
    g.box(0, 0, -6, 16, 8, .4, wall).box(-8, 0, 0, .4, 8, 12.4, wall).box(8, 0, 0, .4, 8, 12.4, wall);
    g.box(0, 0, -5.75, 16, .35, .12, trim).box(0, 5.9, -5.75, 16, .22, .16, trim, .55);
    for (const x of [-7.7, 7.7]) g.box(x, 5.9, 0, .16, .22, 12, trim, .55);
    for (const x of [-6, -2, 2, 6]) g.box(x, 0, -5.7, .4, 6, .2, trim);
  }
  const desk = (g, x, z, screen) => {
    g.box(x, .95, z, 2.6, .14, 1.2, '#5a3b2a').box(x - 1.15, 0, z, .14, .95, 1, '#2a1c16').box(x + 1.15, 0, z, .14, .95, 1, '#2a1c16');
    if (screen) g.box(x, 1.09, z - .25, .35, .25, .2, '#1a2040').box(x, 1.34, z - .25, 1.25, .8, .09, '#1a2040').box(x, 1.4, z - .2, 1.12, .68, .02, screen, .75).box(x, 1.1, z + .25, .8, .04, .28, '#222838');
  };
  const INSIDE = {
    research(g) {
      roomShell(g, '#1d3b4c', '#33465a', '#1fb8b0');
      for (const x of [-4.6, 4.6]) { desk(g, x, -3.6, '#6ff0ff'); g.box(x, 2.8, -5.7, 2.8, 2, .1, '#0d1230').box(x, 2.92, -5.62, 2.55, 1.76, .04, '#124a66', .5); for (let i = 0; i < 6; i++) g.box(x - 1 + i * .4, 3.1, -5.58, .22, .3 + rnd() * 1.2, .03, '#6ff0ff', .9); }
      g.cyl(0, 0, -3.2, 1.5, 1.2, .6, '#c3cadb', -3, 28).cyl(0, .6, -3.2, 1.25, 1.25, .08, '#6ff0ff', 1, 28).ball(0, 2.5, -3.2, 1, 1, 1, '#2aa7c8', .45, 22, 16);
      for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), b = rnd(-1.2, 1.2); g.ball(Math.cos(a) * Math.cos(b), 2.5 + Math.sin(b), -3.2 + Math.sin(a) * Math.cos(b), .09, .09, .09, '#e9fbff', 1, 6, 4); }
    },
    lab(g) {
      roomShell(g, '#24463e', '#3d4a52', '#6fd08c');
      for (const x of [-5.6, 5.6]) { g.cyl(x, 0, -4, 1.2, 1.2, .5, '#222838').cyl(x, .5, -4, 1, 1, 3.6, '#4dffa0', .5).cyl(x, 4.1, -4, 1.2, .9, .5, '#222838').cyl(x, 4.6, -4, .2, .2, 2, '#8c93ad'); for (let i = 0; i < 9; i++) g.ball(x + rnd(-.6, .6), rnd(.8, 3.8), -3 + rnd(-.05, .05), .08, .08, .08, '#eafff3', 1, 6, 4); }
      g.box(0, .95, -3.6, 5.6, .16, 1.3, '#aeb8c8', -3); for (const x of [-2.6, 2.6]) g.box(x, 0, -3.6, .15, .95, 1.1, '#5b6478');
      ['#ff6a8a', '#ffd45e', '#6ff0ff', '#c39bff', '#6fffa8'].forEach((c, i) => { const x = -2 + i; g.cyl(x, 1.11, -3.6, .28, .28, .06, '#c3cadb').ball(x, 1.42, -3.6, .27, .27, .27, c, .8).cyl(x, 1.62, -3.6, .08, .08, .4, '#dfe8f5', .2, 10); });
      for (const y of [4.4, 5.2]) g.box(0, y, -5.65, 9, .22, .22, '#8c93ad');
    },
    hq(g) {
      roomShell(g, '#3a2c52', '#5a4a58', '#e0b54a');
      g.box(0, 1.8, -5.7, 4.2, 4.2, .12, '#1a1230').ball(0, 3.9, -5.55, 1.15, 1.15, .14, '#e0b54a', .5, 28, 14).ball(0, 3.9, -5.42, .72, .72, .12, '#1fb8b0', .9, 22, 12).ball(0, 4.02, -5.3, .22, .22, .06, '#0d1533').box(0, 3.35, -5.32, .24, .62, .06, '#0d1533');
      for (const x of [-4.2, 4.2]) g.box(x, 1.4, -5.6, 1.5, 4.2, .08, '#7a1f3a', .14).ball(x, 4.3, -5.5, .36, .36, .06, '#e0b54a', .6).box(x, 5.7, -5.55, 1.8, .14, .14, '#e0b54a', .4);
      g.box(0, 1, -2.9, 6.4, .2, 1.9, '#6b3f28', -3).box(0, 0, -2.9, 4.8, 1, .5, '#3a2418');
      for (const x of [-2.3, 0, 2.3]) g.box(x, 0, -4.3, .9, .7, .8, '#4b2a86').box(x, .7, -4.65, .9, 1.5, .16, '#4b2a86').box(x, 2.2, -4.65, .9, .12, .18, '#e0b54a', .4);
      for (const x of [-2, 2]) g.cyl(x, 1.2, -2.9, .2, .1, .35, '#e0b54a').ball(x, 1.75, -2.9, .13, .22, .13, '#ffb45e', 1.2);
    },
    archive(g) {
      roomShell(g, '#4a3226', '#5b4636', '#d08b5b');
      for (const x of [-5.4, -1.8, 1.8, 5.4]) {
        g.box(x, 0, -5.35, 3, 5.4, .6, '#3a2418');
        for (let y = .25; y < 5; y += .98) { g.box(x, y, -5, 2.85, .1, .5, '#7a5230'); for (let u = x - 1.3; u < x + 1.3; u += .17) if (rnd() > .1) g.box(u, y + .1, -4.98, .13, rnd(.5, .8), .34, pick(['#7a1f3a', '#2f5bd7', '#3f7d4a', '#caa04c', '#4b2a86', '#b85c32'])); }
      }
      desk(g, 0, -2.8); g.cyl(.8, 1.09, -2.9, .2, .2, .05, '#e0b54a').cyl(.8, 1.1, -2.9, .04, .04, .6, '#e0b54a').cyl(.8, 1.65, -2.9, .36, .18, .26, '#3f7d4a').ball(.8, 1.66, -2.9, .14, .1, .14, '#ffd98a', 1.4);
      for (let i = 0; i < 4; i++) g.box(-.7 + rnd(-.1, .1), 1.09 + i * .11, -2.8, .7, .1, .5, pick(['#d9c9a8', '#b85c32', '#2f5bd7']), 0, rnd(-.3, .3));
      g.box(-3.6, 0, -4.4, .1, 5, .1, '#caa04c').box(-2.9, 0, -4.4, .1, 5, .1, '#caa04c'); for (let y = .4; y < 5; y += .5) g.box(-3.25, y, -4.4, .8, .07, .07, '#caa04c');
    },
    watch(g) {
      roomShell(g, '#1c2750', '#2b3354', '#7aa2ff');
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = -4.6 + i * 2.3, y = 1.9 + j * 1.35; g.box(x, y, -5.65, 2.1, 1.2, .16, '#0b1028').box(x, y + .09, -5.54, 1.9, 1.02, .03, pick(['#1d4fae', '#136b64', '#33406e']), .6); for (let k = 0; k < 4; k++) g.box(x - .6 + rnd(0, 1.2), y + .2 + rnd(0, .7), -5.5, rnd(.1, .5), .06, .02, pick(['#9fd6ff', '#7dffb4', '#ff8aa0']), 1); }
      g.box(0, .9, -3.2, 7, .18, 1.2, '#232b4c').box(0, 0, -3.5, 6.6, .9, .4, '#161c38');
      for (let i = 0; i < 24; i++) g.ball(-3.2 + i * .28, 1.12, -2.95, .05, .04, .05, pick(['#ff4d6a', '#7dffb4', '#ffd45e', '#7aa2ff']), 1, 6, 4);
      for (const x of [-1.8, 1.8]) g.box(x, 1.08, -3.4, 1, .65, .08, '#0b1028').box(x, 1.14, -3.34, .88, .52, .02, '#7aa2ff', .8);
    },
    power(g) {
      roomShell(g, '#46242e', '#3c3440', '#e0566b');
      for (const x of [-5, 5]) { g.cyl(x, 0, -4, 1.4, 1.4, 3.4, '#6a5a66', 0, 22).cyl(x, 3.4, -4, 1.1, .4, .8, '#8c93ad'); for (let y = .5; y < 3.2; y += .55) g.cyl(x, y, -4, 1.48, 1.48, .16, '#ff8a4d', .85, 26, false); }
      g.cyl(0, 0, -4, 1.3, 1, .9, '#222838').ball(0, 2.4, -4, 1.05, 1.05, 1.05, '#ff9a4d', 1, 22, 16).cyl(0, 3.7, -4, .9, 1.2, .6, '#222838').cyl(0, 4.3, -4, .25, .25, 1.8, '#8c93ad');
      for (const y of [1.6, 2.4, 3.2]) g.cyl(0, y, -4, 1.45, 1.45, .07, '#ffd45e', 1, 30, false);
      for (const x of [-2.6, 2.6]) { g.box(x, 0, -3, 1.4, 1.3, .8, '#33232c').box(x, 1.05, -2.58, 1.1, .16, .02, '#7dffb4', .9); g.box(x, .18, -2.5, .1, .06, 2.4, '#0d0a10'); }
    },
  };

  function courtGeo() {
    const g = new Geo(); seed = 5;
    g.box(0, -.5, 0, 40, .5, 40, '#241f38', -3).ring(0, .01, 0, 2.6, 2.9, '#e0b54a', .45).ring(0, .008, 0, 0, 2.6, '#4b2a46', -3).ring(0, .01, 0, 8.6, 8.8, '#1fb8b0', .35);
    g.cyl(0, 0, 0, 1.7, 1.55, .4, '#6b3f28', -3, 28);
    for (let i = 0; i < 20; i++) { const a = Math.PI + i / 19 * Math.PI, x = Math.cos(a) * 12.5, z = Math.sin(a) * 12.5; g.cyl(x, 0, z, .55, .45, 7.5, '#8a7f9c', -3, 14).box(x, 7.5, z, 1.3, .4, 1.3, '#caa04c'); if (i < 19) { const b = a + Math.PI / 38, r = 13.2; g.box(Math.cos(b) * r, .5, Math.sin(b) * r, 1.5, 5.4, .12, i % 2 ? '#4a1c34' : '#221a4a', .05, Math.atan2(-Math.cos(b), -Math.sin(b))); } }
    g.box(0, 0, -8, 7, 1.6, 2, '#4a2c1c', -3).box(0, 1.6, -8, 7.4, .22, 2.3, '#caa04c').box(0, 1.8, -9.2, 3, 3.6, .3, '#3a2418').ball(0, 4.6, -9, .8, .8, .12, '#e0b54a', .6, 26, 12).ball(0, 4.6, -8.88, .5, .5, .1, '#1fb8b0', 1);
    for (const x of [-4.8, 4.8]) g.cyl(x, 0, -7.4, .35, .45, 1.8, '#caa04c').ball(x, 2.25, -7.4, .34, .5, .34, '#ff9a3d', 1.1);
    return g;
  }

  // ---------- الحالة والحلقة ----------
  const canvas = document.createElement('canvas'); canvas.id = 'world'; canvas.setAttribute('aria-hidden', 'true');
  const labels = document.createElement('div'); labels.className = 'pins';
  let E = null;
  try { E = Engine.create(canvas); } catch (x) { console.warn('3D', x.message); E = null; }
  const noop = () => {};
  if (!E) return { ok: false, mount: noop, set: noop, walk: noop, fx: noop, settings: noop, onPick: noop, still: noop };
  document.body.prepend(canvas);

  const scenes = {}, meshes = {}, quads = {};
  const ENV = {
    city: { moon: [.42, .72, .38], moonDisc: [-.35, .34, -.87], moonColor: [.5, .55, .85], sky: [.3, .32, .58], ground: [.16, .1, .19], fog: [.11, .08, .24], top: [.012, .018, .075], fogDensity: .0105, extent: 30 },
    inside: { indoor: true, moon: [.35, .8, .5], moonColor: [.38, .34, .5], sky: [.36, .34, .52], ground: [.18, .12, .16], fog: [.04, .03, .09], top: [0, 0, 0], fogDensity: .012, extent: 14 },
    court: { indoor: true, moon: [.1, .9, .45], moonColor: [.34, .32, .52], sky: [.26, .22, .44], ground: [.14, .08, .14], fog: [.035, .025, .08], top: [0, 0, 0], fogDensity: .018, extent: 16 },
  };
  const light = (x, y, z, r, color, k = 1) => ({ p: [x, y, z], r, c: hex(color).map(v => v * k) });
  function sceneOf(name) {
    if (scenes[name]) return scenes[name];
    let geo, env, lights;
    if (name === 'city') {
      geo = cityGeo(); env = ENV.city;
      lights = [light(0, 4.6, 0, 13, '#3fe0d6', 1.25), ...ORDER.map(id => light(SPOTS[id].x * .7, 2.6, SPOTS[id].z * .7, 11, BUILDINGS[id][1], 1.35))];
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 6 + TAU / 12; lights.push(light(Math.cos(a) * 11.4, 3.8, Math.sin(a) * 11.4, 9.5, '#ffca7a', 1.15)); }
    } else if (name === 'court') {
      geo = courtGeo(); env = ENV.court;
      lights = [light(-4.8, 3, -7, 11, '#ff9a4d', 1.2), light(4.8, 3, -7, 11, '#ff9a4d', 1.2), light(-8, 4, 2, 12, '#5a6cff'), light(8, 4, 2, 12, '#a05aff')];
    } else {
      const id = name.slice(3); seed = 23; const g = new Geo(); INSIDE[id](g); geo = g; env = ENV.inside;
      lights = [light(0, 4.5, -2.5, 11, BUILDINGS[id][1], 1.1), light(-5, 4, 1, 11, '#ffd9a0', .8), light(5, 4, 1, 11, '#9ab4ff', .8), light(0, 2, -4.6, 6, BUILDINGS[id][1], .9)];
    }
    return scenes[name] = { mesh: E.mesh(geo), env, lights };
  }
  const meshOf = (key, build) => meshes[key] ??= E.mesh(build());
  const rig = id => quads[id] ??= Object.fromEntries(Object.entries(parts(id)).filter(([, g]) => g).map(([k, g]) => [k, E.mesh(g)]));
  const shadowMesh = () => meshOf('blob', () => { const g = new Geo(); g.ring(0, 0, 0, 0, .62, [0, 0, 0], 0, 20); return g; });
  const ringMesh = color => meshOf('ring' + color, () => { const g = new Geo(); g.ring(0, 0, 0, .74, .96, color, 1.1, 36); return g; });
  const arrowMesh = () => meshOf('arrow', () => { const g = new Geo(); g.cyl(0, 0, 0, 0, .55, .8, '#3fe0d6', 1.1, 4).cyl(0, .8, 0, .55, 0, .25, '#3fe0d6', .9, 4, false); return g; });

  const S = { name: 'menu', data: {}, actors: [], yaw: 0, drag: 0, walk: null, fx: [], still: false, quality: 'auto', motion: true, scale: 1, level: 2 };
  let pickHandler = noop, dirty = true, cam = null, vp = null;

  const actor = (key, char, pos, ry, anim = 'idle') => ({ key, char, pos: [...pos], ry, anim, phase: rnd(0, 6) });

  function setActors() {
    const d = S.data, n = S.name, keep = Object.fromEntries(S.actors.map(a => [a.key, a]));
    const put = (key, char, pos, ry, anim, extra = {}) => Object.assign(keep[key]?.char === char ? keep[key] : actor(key, char, pos, ry), { pos: [...pos], ry, anim }, extra);
    const ring = (list, r, from, span, y = 0) => list.map((p, i) => { const a = from + (list.length > 1 ? i / (list.length - 1) : .5) * span; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
    if (n === 'city') {
      const here = d.here && SPOTS[d.here];
      if (S.walk) return;
      const pos = here ? here.door : keep.me?.home ?? [0, 0, 7.2];
      S.actors = [put('me', d.char, pos, here ? here.face : keep.me?.ry ?? Math.PI, 'idle')];
    } else if (n.startsWith('in:')) S.actors = [put('me', d.char, [-2.1, 0, .4], Math.PI * .82, 'work')];
    else if (n === 'court') {
      const others = (d.players ?? []).filter(p => p.key !== d.accused);
      const spots = ring(others, 5.4, Math.PI * .02, Math.PI * .96);
      S.actors = others.map((p, i) => put(p.key, p.char, spots[i], Math.atan2(-spots[i][0], -spots[i][2]), p.key === d.speaker ? 'talk' : 'idle', { name: p.name }));
      const acc = (d.players ?? []).find(p => p.key === d.accused);
      if (acc) S.actors.push(put(acc.key, acc.char, [0, .4, 0], 0, d.accused === d.speaker ? 'talk' : 'idle', { name: acc.name }));
    } else {   // القائمة وغرفة الانتظار والنهاية: في الساحة
      const list = d.players ?? [{ key: 'me', char: d.char ?? 'agent' }];
      const spots = ring(list.slice(0, 6), 7.2, Math.PI * .34, Math.PI * .32).concat(ring(list.slice(6), 9, Math.PI * .34, Math.PI * .32));
      S.actors = list.map((p, i) => put(p.key, p.char, spots[i], Math.atan2(spots[i][0] * .15, 1), p.win ? 'cheer' : n === 'end' ? 'idle' : i % 5 === 2 ? 'talk' : 'idle', { name: p.name, ring: p.color }));
    }
  }

  // مسار المشي: يلتف حول النافورة ويمر من الساحة
  function pathTo(from, to) {
    const pts = [from], out = p => { const l = Math.hypot(p[0], p[2]) || 1; return [p[0] / l * 6.4, 0, p[2] / l * 6.4]; };
    let a = Math.atan2(from[2], from[0]), b = Math.atan2(to[2], to[0]), diff = ((b - a + Math.PI * 3) % TAU) - Math.PI;
    if (Math.hypot(from[0], from[2]) > 7) pts.push(out(from));
    for (let i = 1, n = Math.ceil(Math.abs(diff) / .45); i <= n; i++) { const t = a + diff * i / n; pts.push([Math.cos(t) * 6.4, 0, Math.sin(t) * 6.4]); }
    pts.push(to);
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    return { pts, len, total: len.at(-1) };
  }
  const along = (p, k) => {
    const at = k * p.total; let i = 1; while (i < p.len.length - 1 && p.len[i] < at) i++;
    const a = p.pts[i - 1], b = p.pts[i], t = (at - p.len[i - 1]) / (p.len[i] - p.len[i - 1] || 1);
    return { pos: [a[0] + (b[0] - a[0]) * t, 0, a[2] + (b[2] - a[2]) * t], ry: Math.atan2(b[0] - a[0], b[2] - a[2]) };
  };

  // وضع المفاصل لكل حركة
  function pose(a, t, out) {
    const R = rig(a.char), p = t + a.phase, run = a.anim === 'run', cheer = a.anim === 'cheer';
    const swing = run ? Math.sin(t * 11) : 0, bob = run ? Math.abs(Math.cos(t * 11)) * .11 : cheer ? Math.max(0, Math.sin(p * 6)) * .3 : Math.sin(p * 1.9) * .012;
    const root = M.trs([a.pos[0], a.pos[1] + bob, a.pos[2]], a.ry);
    const j = (parent, at, rx = 0, rz = 0, ry = 0) => M.mul(parent, M.trs(at, ry, rx, rz));
    const add = (mesh, model) => out.push({ mesh, model });
    const hips = j(root, [0, 1.06, 0], 0, 0, run ? swing * .08 : 0);
    const torso = j(hips, [0, 0, 0], run ? .2 : a.anim === 'work' ? .07 + Math.sin(p * 1.3) * .02 : 0, 0, run ? -swing * .14 : Math.sin(p * .5) * .03);
    add(R.torso, torso);
    add(R.head, j(torso, [0, .8, 0], run ? -.12 : Math.sin(p * 1.1) * .03 + (a.anim === 'work' ? .12 : 0), 0, run ? 0 : Math.sin(p * .6) * .28));
    for (const s of [-1, 1]) {
      let sh = Math.sin(p * 1.9) * .03, side = s * (.09 + Math.sin(p * 1.9) * .015), el = -.18;
      if (run) { sh = s * swing * .95; el = -1.25; side = s * .14; }
      else if (cheer) { sh = -2.75 + Math.sin(p * 9 + s) * .18; side = s * .35; el = -.35; }
      else if (a.anim === 'talk' && s > 0) { sh = -.8 + Math.sin(p * 3) * .22; el = -1 + Math.sin(p * 4.3) * .35; side = .22; }
      else if (a.anim === 'work') { sh = -.62 + Math.sin(p * 7 + s * 2) * .05; el = -.95 + Math.sin(p * 9 + s) * .1; }
      const up = j(torso, [s * .43, .6, 0], sh, side); add(R.upperArm, up);
      const low = j(up, [0, -.4, 0], el); add(R.foreArm, low);
      if (s > 0 && R.bookArm && !run && !cheer) add(R.bookArm, low);
      const leg = run ? -s * swing * .82 : 0, knee = run ? .25 + Math.max(0, s * Math.cos(t * 11)) * 1.25 : .02;
      const th = j(hips, [s * .165, -.03, 0], leg, s * .018); add(R.thigh, th);
      add(R.shin, j(th, [0, -.48, 0], knee));
    }
    out.push({ mesh: shadowMesh(), model: M.trs([a.pos[0], a.pos[1] + .045, a.pos[2]], 0, 0, 0, 1 - bob * .6), alpha: .42 });
    if (a.ring) out.push({ mesh: ringMesh(a.ring), model: M.trs([a.pos[0], a.pos[1] + .06, a.pos[2]], t * .6), alpha: .85 });
    else if (a.key === 'me' && S.name === 'city') out.push({ mesh: ringMesh('#e0b54a'), model: M.trs([a.pos[0], a.pos[1] + .06, a.pos[2]], t, 0, 0, 1 + Math.sin(t * 3) * .05), alpha: .8 });
  }

  // جسيمات بلا ذاكرة: تحسب من الوقت
  function particles(t) {
    const out = [], put = (x, y, z, c, a, s) => out.push(x, y, z, c[0], c[1], c[2], a, s);
    const frac = v => v - Math.floor(v), h = i => frac(Math.sin(i * 91.7) * 4375.5);
    const count = S.level ? 1 : .4;
    if (S.name.startsWith('in:') || S.name === 'court') {
      for (let i = 0; i < 60 * count; i++) put((h(i) - .5) * 14, frac(h(i + 9) + t * .015) * 6, (h(i + 5) - .6) * 9, [1, .85, .6], .25, .05 + h(i + 2) * .05);
      if (S.name === 'court') {
        const beam = (x, z, c) => { for (let i = 0; i < 50 * count; i++) { const k = frac(h(i + 30) + t * .12), a = h(i + 60) * TAU + t * .4, r = .25 + k * .9; put(x + Math.cos(a) * r, 5.2 - k * 5, z + Math.sin(a) * r, c, .45 * (1 - k * .5), .09); } };
        beam(0, 0, [1, .35, .45]); const sp = S.actors.find(a => a.key === S.data.speaker && a.key !== S.data.accused); if (sp) beam(sp.pos[0], sp.pos[2], [.25, .9, .85]);
      }
    } else {
      for (let i = 0; i < 100 * count; i++) { const a = h(i) * TAU, r = 4 + h(i + 7) * 17; put(Math.cos(a + t * .02) * r, .5 + h(i + 3) * 5 + Math.sin(t * .7 + i) * .3, Math.sin(a + t * .02) * r, h(i + 1) > .5 ? [1, .82, .42] : [.35, .9, .86], .25 + .25 * Math.sin(t * 2 + i), .08); }
      for (let i = 0; i < 180 * count; i++) { const k = frac(h(i + 11) + t * (.65 + h(i) * .2)), a = (i % 12) / 12 * TAU, r = .15 + k * 2.2; put(Math.cos(a) * r, 3.5 + k * 1.9 - k * k * 5, Math.sin(a) * r, [.55, .85, 1], .55, .09); }
      const smoke = (x, y, z, c, n, id) => { for (let i = 0; i < n * count; i++) { const k = frac(h(i + id) + t * .09); put(x + (h(i + id + 1) - .5) * k * 3 + k * 1.5, y + k * 5, z + (h(i + id + 2) - .5) * k * 3, c, .12 * (1 - k), .6 + k * 2.2); } };
      const at = (id, lx, lz) => { const s = SPOTS[id], c = Math.cos(s.ry), sn = Math.sin(s.ry); return [s.x + lx * c + lz * sn, s.z - lx * sn + lz * c]; };
      for (const x of [-3.6, 3.6]) { const [a, b] = at('power', x, -1.2); smoke(a, 7.4, b, [.75, .65, .8], 22, x > 0 ? 400 : 500); }
      { const [a, b] = at('lab', -3.4, -2.4); smoke(a, 12.8, b, [.5, .9, .65], 16, 600); }
    }
    // أحداث
    for (const f of S.fx) {
      const k = (t - f.t0) / f.dur; if (k < 0 || k > 1) continue;
      const me = S.actors.find(a => a.key === 'me') ?? S.actors[0], [x, y, z] = f.at ?? me?.pos ?? [0, 0, 0];
      if (f.kind === 'fireworks') for (let b = 0; b < 5; b++) { const kk = frac(k * 4 + b * .2), seedB = Math.floor(k * 4 + b * .2) * 7 + b, cx = (h(seedB) - .5) * 20, cy = 7 + h(seedB + 1) * 5, cz = (h(seedB + 2) - .5) * 8 - 2;
        for (let i = 0; i < 60; i++) { const a = h(i) * TAU, e = h(i + 80) * 2 - 1, r = Math.sqrt(1 - e * e) * (1 - (1 - kk) ** 3) * 3.6; put(cx + Math.cos(a) * r, cy + e * (1 - (1 - kk) ** 3) * 3.6 - kk * kk * 2, cz + Math.sin(a) * r, h(seedB + 3) > .5 ? f.color : [.4, .95, .9], 1 - kk, .22); } }
      else if (f.kind === 'shock') for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; put(x + Math.cos(a) * k * 9, .35 + h(i) * .5, z + Math.sin(a) * k * 9, f.color, 1 - k, .3); }
      else for (let i = 0; i < 70; i++) { const a = h(i) * TAU, r = h(i + 40) * 1.5 * Math.sqrt(k); put(x + Math.cos(a) * r, y + .4 + h(i + 20) * 1.8 + k * 2.2, z + Math.sin(a) * r, f.color, 1 - k, .17); }
    }
    S.fx = S.fx.filter(f => t - f.t0 < f.dur);
    return new Float32Array(out);
  }

  let step = .016;
  function camera(t, aspect) {
    const tall = aspect < 1, n = S.name, drift = S.motion ? Math.sin(t * .13) : 0;
    if (n === 'city') {
      const me = S.actors[0]; if (!me) return cam;
      const dist = tall ? 13.5 : 12.5, here = !S.walk && S.data.here;
      // خلف الشخصية: تنظر إلى الأمام، ويمكن تدويرها بالسحب
      const ry = (here ? SPOTS[S.data.here].face : me.ry) + S.drag;
      const want = { eye: [me.pos[0] - Math.sin(ry) * dist, here ? 6.6 : 10.2, me.pos[2] - Math.cos(ry) * dist], at: [me.pos[0] + Math.sin(ry) * 3.5, here ? 3.2 : 1, me.pos[2] + Math.cos(ry) * 3.5], fov: tall ? 1.08 : .88 };
      if (!cam || cam.scene !== 'city') return { ...want, scene: 'city' };
      const k = 1 - Math.exp(-step * 5.5);
      return { scene: 'city', fov: want.fov, eye: cam.eye.map((v, i) => v + (want.eye[i] - v) * k), at: cam.at.map((v, i) => v + (want.at[i] - v) * k) };
    }
    if (n.startsWith('in:')) { const a = drift * .12 + S.drag * .35; return { scene: n, eye: [Math.sin(a) * 7.4, 3.9, Math.cos(a) * 7.4], at: [0, 2, -2.6], fov: tall ? 1 : .82 }; }
    if (n === 'court') { const a = drift * .35 + S.drag * .7; return { scene: n, eye: [Math.sin(a) * (tall ? 15.5 : 13), tall ? 8.2 : 6.4, Math.cos(a) * (tall ? 15.5 : 13)], at: [0, 1, 0], fov: tall ? 1.02 : .8 }; }
    if (n === 'lobby' || n === 'end') { const a = drift * .22 + S.drag; return { scene: n, eye: [Math.sin(a) * 16.5, n === 'end' ? 5.4 : 6, Math.cos(a) * 16.5], at: [0, 2.4, 2], fov: tall ? .92 : .74 }; }
    const a = t * (S.motion ? .045 : 0) + .6;
    return { scene: 'menu', eye: [Math.sin(a) * 31, 13.5 + drift * 2, Math.cos(a) * 31], at: [0, 4, 0], fov: tall ? 1.05 : .82 };
  }

  function placeLabels(w, h) {
    const items = [];
    if (S.name === 'city') for (const id of ORDER) items.push({ id, text: BUILDINGS[id][0], p: [SPOTS[id].x * .74, 5.2, SPOTS[id].z * .74], cls: S.data.task === id ? 'task' : S.data.here === id ? 'here' : '', note: S.data.task === id ? 'مهمتك' : '' });
    else if (S.name === 'lobby' || S.name === 'court' || S.name === 'end') for (const a of S.actors) if (a.name) items.push({ id: a.key, text: a.name, p: [a.pos[0], a.pos[1] + 2.85, a.pos[2]], cls: 'who' + (a.key === S.data.accused ? ' accused' : a.win ? ' win' : ''), note: '' });
    const have = new Map([...labels.children].map(el => [el.dataset.world, el]));
    for (const it of items) {
      let el = have.get(it.id);
      if (!el) { el = document.createElement('button'); el.type = 'button'; el.dataset.world = it.id; el.tabIndex = -1; labels.append(el); }
      have.delete(it.id);
      const key = it.text + it.note + it.cls;
      if (el.dataset.k !== key) { el.dataset.k = key; el.className = 'pin ' + it.cls; el.textContent = it.text; if (it.note) { const s = document.createElement('small'); s.textContent = it.note; el.append(s); } }
      const [x, y, z] = it.p, cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      const sx = (vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / cw, sy = (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / cw;
      const vis = cw > 6 && Math.abs(sx) < .94 && sy < .97 && sy > -.97;
      el.style.visibility = vis ? '' : 'hidden';
      if (vis) el.style.transform = `translate(-50%,-100%) translate(${((sx + 1) / 2 * w).toFixed(1)}px,${((1 - sy) / 2 * h).toFixed(1)}px)`;
    }
    for (const el of have.values()) el.remove();
  }

  const QUALITY = [{ bloom: false, refl: false, msaa: 2, dpr: 1 }, { bloom: true, refl: false, msaa: 2, dpr: 1.35 }, { bloom: true, refl: true, msaa: 4, dpr: 1.75 }];
  let last = 0, slow = 0, frames = 0, lost = false, mounted = null;
  const now = () => performance.now() / 1000;

  function frame(ms) {
    requestAnimationFrame(frame);
    if (lost || document.hidden) return;
    const active = (mounted && S.motion) || S.walk;
    const idleMenu = !mounted && S.motion && !S.still && S.level > 0;
    if (!dirty && !active && !idleMenu) return;
    // 60 إطاراً في المشهد، و24 في خلفية القوائم توفيراً للبطارية
    const gap = active ? (S.level < 1 ? 32 : 15) : 40;
    if (ms - last < gap && !dirty) return;
    const dt = ms - last; last = ms; step = dirty && !active ? 1 : Math.min(.25, dt / 1000);
    const t = now(), q = QUALITY[S.level];
    const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return;
    const dpr = Math.min(devicePixelRatio || 1, q.dpr) * S.scale;
    const w = Math.max(2, Math.round(cw * dpr)), h = Math.max(2, Math.round(ch * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (S.walk) {
      const k = Math.min(1, (t - S.walk.t0) / S.walk.dur), p = along(S.walk.path, k), me = S.actors[0];
      if (me) { me.pos = p.pos; me.ry = p.ry; me.anim = k < 1 ? 'run' : 'idle'; }
    }
    const scene = sceneOf(S.name === 'court' ? 'court' : S.name.startsWith('in:') ? S.name : 'city');
    cam = camera(t, cw / ch) ?? cam; if (!cam) return;
    const objects = []; for (const a of S.actors) pose(a, t, objects);
    const task = S.name === 'city' && S.data.task && SPOTS[S.data.task];
    if (task) objects.push({ mesh: arrowMesh(), model: M.trs([task.door[0], 3.7 + Math.sin(t * 3) * .25, task.door[2]], t * 1.6) }, { mesh: ringMesh('#1fb8b0'), model: M.trs([task.door[0], .08, task.door[2]], t, 0, 0, 1.7 + Math.sin(t * 3) * .15), alpha: .75 });
    const lights = task ? [light(task.door[0], 2, task.door[2], 7, '#3fe0d6', 1.4)] : S.name === 'court' ? [light(0, 4, 1, 8, '#ff5a6e', 1.6)] : [];
    const red = S.fx.some(f => f.kind === 'shock' && f.tint && t - f.t0 < .9);
    vp = E.render(scene, cam, { time: t, objects, particles: particles(t), lights, tint: red ? [1.25, .75, .9] : [1, 1, 1] }, q) ?? vp;
    if (mounted) placeLabels(cw, ch);
    dirty = false;
    // تكيّف تلقائي: إن ثقلت الإطارات نخفض الدقة ثم المؤثرات
    if (S.quality === 'auto' && active && dt < 250) {
      slow += dt > gap + 12 ? 1 : 0;
      if (++frames >= 90) { if (slow > 45) { if (S.scale > .75) S.scale -= .12; else if (S.level) { S.level--; S.scale = 1; } } frames = slow = 0; }
    }
  }

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; document.body.classList.add('no3d'); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, drag: S.drag }; });
  canvas.addEventListener('pointermove', e => { if (down) { S.drag = down.drag - (e.clientX - down.x) * .006; dirty = true; } });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(ev, () => { down = null; });
  labels.addEventListener('click', e => { const b = e.target.closest('[data-world]'); if (b && S.name === 'city') pickHandler(b.dataset.world); });
  addEventListener('resize', () => { dirty = true; });
  addEventListener('visibilitychange', () => { dirty = true; });

  const api = {
    ok: true,
    // el: إطار المشهد داخل الشاشة. null: خلفية كاملة
    mount(el) {
      mounted = el; dirty = true;
      if (el) { if (canvas.parentNode !== el) el.prepend(canvas, labels); }
      else if (canvas.parentNode !== document.body) { labels.replaceChildren(); labels.remove(); document.body.prepend(canvas); }
    },
    set(name, data = {}) {
      const changed = name !== S.name, sig = JSON.stringify(data);
      if (!changed && sig === S.sig) return;
      if (changed) { S.drag = 0; S.walk = null; cam = null; if (name === 'menu') S.actors = []; }
      if (name === 'city' && S.walk && data.here === S.walk.to) S.walk = null;
      S.name = name; S.data = data; S.sig = sig; setActors(); dirty = true;
    },
    walk(id, ms) {
      const me = S.actors[0]; if (S.name !== 'city' || !me || !SPOTS[id]) return;
      S.walk = { to: id, t0: now(), dur: ms / 1000, path: pathTo(me.pos, SPOTS[id].door) }; S.drag = 0; dirty = true;
    },
    arrive() { if (S.walk) { S.walk = null; const me = S.actors[0]; if (me) me.anim = 'idle'; S.sig = ''; dirty = true; } },
    fx(kind, opts = {}) {
      const P = { found: ['burst', [1, .8, .3], 1.8], solved: ['burst', [.3, .95, .85], 1.8], mark: ['shock', [.72, .45, 1], 2.2], out: ['shock', [1, .3, .42], 2], win: ['fireworks', [1, .8, .35], 600] }[kind];
      if (!P) return;
      S.fx.push({ kind: P[0], color: opts.color ?? P[1], dur: P[2], t0: now(), tint: kind === 'out' }); dirty = true;
    },
    settings(quality, motion) {
      S.quality = quality; S.motion = motion && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      S.level = quality === 'low' ? 0 : quality === 'high' ? 2 : (navigator.hardwareConcurrency ?? 4) >= 6 ? 2 : 1; S.scale = 1; dirty = true;
    },
    still(v) { if (S.still !== v) { S.still = v; dirty = true; } },
    onPick(fn) { pickHandler = fn; },
    get debug() { return { name: S.name, level: S.level, scale: S.scale, actors: S.actors.length }; },
  };
  api.settings('auto', true);
  requestAnimationFrame(frame);
  return api;
})();
