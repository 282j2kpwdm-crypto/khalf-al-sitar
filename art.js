'use strict';
// أصول الهوية: شعار وأيقونات وخلفية، كلها رسوم أصلية بالكود (SVG)
const ICONS = {
  search: 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM16 16l4.5 4.5',
  play: 'M8 5.5v13l11-6.500z', plus: 'M12 5v14M5 12h14', door: 'M6 21V4h10v17M3 21h18M13 12.500h.01',
  mask: 'M3 7c6-3 12-3 18 0 0 7-4 11-6 11-1.500 0-2-2-3-2s-1.500 2-3 2c-2 0-6-4-6-11zM7.500 11h3M13.500 11h3',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4.500 4.500-6 8-6s7 1.500 8 6',
  medal: 'M8 3l4 6 4-6M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 13v4', chart: 'M5 21V11M12 21V4M19 21v-7',
  book: 'M4 5c3-1.500 5.500-1.500 8 0 2.500-1.500 5-1.500 8 0v14c-3-1.500-5.500-1.500-8 0-2.500-1.500-5-1.500-8 0zM12 5v14',
  gear: 'M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  back: 'M9 5l7 7-7 7', bag: 'M4 8h16l-1.500 12h-13zM9 8V6a3 3 0 0 1 6 0v2', log: 'M5 4h14v16H5zM8 9h8M8 13h8M8 17h5',
  city: 'M3 21V9l6-3v15M9 21V3l7 3v15M16 21v-9l5 2v7M2 21h20', people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.500 20c.500-4 3-5.500 6.500-5.500s6 1.500 6.500 5.500M16 5a3 3 0 0 1 0 6M17.500 14.800c2.500.600 3.700 2.400 4 5.200',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 1 4 10.500c-.800.800-1 1.500-1 2.500H9c0-1-.200-1.700-1-2.500A6 6 0 0 1 12 3z',
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;

// الشعار: درع منظمة، ستاران، وعين بشكل ثقب مفتاح خلفهما
const logo = (cls = '') => `<svg class="logo ${cls}" viewBox="0 0 120 120" role="img" aria-label="شعار خلف الستار">
<defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc8f"/><stop offset="1" stop-color="#b9862b"/></linearGradient>
<linearGradient id="lc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b3fc0"/><stop offset="1" stop-color="#23124d"/></linearGradient></defs>
<path d="M60 4l48 22v40c0 25-20 41-48 50C32 107 12 91 12 66V26z" fill="#0d1533" stroke="url(#lg)" stroke-width="4"/>
<circle cx="60" cy="54" r="17" fill="#1fb8b0"/><path d="M60 45a7 7 0 0 1 4 12.800L67 72H53l3-14.200A7 7 0 0 1 60 45z" fill="#0d1533"/>
<path d="M22 30c10 4 20 4 30 0-2 22-6 46-30 62-6-10-4-42 0-62zM98 30c-10 4-20 4-30 0 2 22 6 46 30 62 6-10 4-42 0-62z" fill="url(#lc)"/>
<path d="M20 29c26 9 54 9 80 0" fill="none" stroke="url(#lg)" stroke-width="5" stroke-linecap="round"/></svg>`;

// خلفية المدينة الليلية (أفق ثابت، لا يتأثر بإعادة رسم الشاشات)
function skyline() {
  let x = 0, out = '', seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (x < 800) {
    const w = 34 + Math.floor(rnd() * 40), h = 50 + Math.floor(rnd() * 130);
    out += `<rect x="${x}" y="${200 - h}" width="${w}" height="${h}" fill="${rnd() > .5 ? '#101c45' : '#162356'}"/>`;
    for (let wy = 210 - h; wy < 190; wy += 14) for (let wx = x + 6; wx < x + w - 6; wx += 11)
      if (rnd() > .72) out += `<rect x="${wx}" y="${wy}" width="4" height="6" fill="${rnd() > .3 ? '#e0b54a' : '#1fb8b0'}" opacity=".75"/>`;
    x += w + 3;
  }
  return `<svg viewBox="0 0 800 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${out}</svg>`;
}

// شارة الشخصية المؤقتة إلى أن تُرفع النماذج ثلاثية الأبعاد
const HUES = { agent: 215, analyst: 180, courier: 28, archivist: 45, engineer: 130, doctor: 350, shadow: 265, director: 42 };
const avatar = id => `<svg class="avatar" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="hsl(${HUES[id] ?? 215} 45% 28%)" stroke="#e0b54a"/>
<circle cx="24" cy="19" r="8" fill="#d9a67e"/><path d="M9 41c2-10 9-13 15-13s13 3 15 13c-9 8-21 8-30 0z" fill="hsl(${HUES[id] ?? 215} 50% 55%)"/><path d="M15 17c1-9 17-9 18 0-6-3-12-3-18 0z" fill="#1a1220"/></svg>`;

// المباني (رسوم مؤقتة إلى أن تُبنى المدينة ثلاثية الأبعاد)
const BUILDINGS = { research: ['مركز الأبحاث', '#1fb8b0'], lab: ['المختبر', '#6fd08c'], hq: ['مقر المنظمة', '#e0b54a'],
  archive: ['الأرشيف', '#d08b5b'], watch: ['غرفة المراقبة', '#7aa2ff'], power: ['محطة الطاقة', '#e0566b'] };
const SHAPES = {
  research: 'M6 40V18h20v22M26 40V10h16v30M11 24h4M11 31h4M31 16h6M31 24h6M31 32h6',
  lab: 'M6 40V22h36v18M20 6h8M21 6v9l-5 7h16l-5-7V6M13 29h6M29 29h6',
  hq: 'M6 40V18L24 6l18 12v22M14 40V24M24 40V24M34 40V24M10 19h28',
  archive: 'M6 40V10h36v30M6 20h36M6 30h36M20 15h8M20 25h8M20 35h8',
  watch: 'M14 40l5-22h10l5 22M13 8h22v10H13zM20 13h8M24 8V3',
  power: 'M6 40V24l10 6v-6l10 6V8h8l3 32zM30 8c0-4 5-3 6-6M27 34l-4 6' };
const buildingArt = id => `<svg viewBox="0 0 48 44" fill="none" stroke="${BUILDINGS[id]?.[1] ?? '#c3cadb'}" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="${SHAPES[id] ?? SHAPES.hq}"/><path d="M2 41h44"/></svg>`;
function evidenceArt(kind, place) {
  if (kind === 'recording') return `<svg class="art" viewBox="0 0 200 40" aria-hidden="true">${Array.from({ length: 40 }, (_, i) => { const h = 6 + (i * 37 % 29); return `<rect x="${i * 5}" y="${20 - h / 2}" width="3" height="${h}" rx="1.5" fill="#1fb8b0"/>`; }).join('')}</svg>`;
  if (kind !== 'image') return '';
  const id = Object.keys(BUILDINGS).find(k => BUILDINGS[k][0] === place) ?? 'hq';
  return `<svg class="art" viewBox="-40 -2 128 48" aria-hidden="true"><rect x="-40" y="-2" width="128" height="48" fill="#0b1230" stroke="#c3cadb"/><g fill="none" stroke="#c3cadb" stroke-width="1.5"><path d="${SHAPES[id]}"/></g><circle cx="66" cy="24" r="5" fill="#8f9abf"/><path d="M58 44c1-18 15-18 16 0z" fill="#8f9abf"/></svg>`;
}
