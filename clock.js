'use strict';
// المؤقتات: العدّ على الجهاز من ساعة حقيقية، والمرجع دائماً هو الخادم.
// performance.now لا يتأثر بتغيير ساعة الجهاز، و Date.now يحسب وقت نوم الجهاز: نأخذ الأكبر تقدماً بينهما.
const Clock = (() => {
  const all = new Map();   // اسم العدّاد -> { ms, p, d, run, el }
  const fmtTime = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const passed = c => { const p = performance.now() - c.p, d = Date.now() - c.d; return d - p > 1500 ? d : p; };
  const left = k => { const c = all.get(k); return c ? Math.max(0, c.ms - (c.run ? passed(c) : 0)) : null; };
  let onZero = null, handle = 0;
  // ms: المتبقي عند لحظة الاستلام. rtt: زمن ذهاب وعودة الطلب
  function set(k, ms, { run = true, rtt = 0, el = '#' + k, exact = false } = {}) {
    const next = Math.max(0, ms - (run ? rtt / 2 : 0)), c = all.get(k);
    if (c && c.run === run && run) {
      const diff = next - left(k);
      // تذبذب الشبكة الصغير لا يحرك العدّاد. عيّنة أسرع أو فرق واضح يصححه
      if (Math.abs(diff) < (exact ? 120 : 1100) && !(exact && rtt < c.rtt * .8)) { c.el = el; return paint(); }
    }
    all.set(k, { ms: next, p: performance.now(), d: Date.now(), run, el, rtt, done: next <= 0 && c?.done });
    paint();
  }
  function drop(prefix) { for (const k of all.keys()) if (k.startsWith(prefix)) all.delete(k); }
  function paint() {
    clearTimeout(handle);
    let wait = 1000;
    for (const [k, c] of all) {
      const ms = left(k), s = Math.ceil(ms / 1000), node = document.querySelector(c.el);
      if (node) {
        const text = fmtTime(s); if (node.textContent !== text) node.textContent = text;
        if (k === 'clock') node.classList.toggle('low', s <= 300);
      }
      if (c.run && ms > 0) wait = Math.min(wait, (ms % 1000) || 1000);
      if (ms <= 0 && !c.done) { c.done = true; if (c.run) onZero?.(k); }
    }
    // الموعد التالي عند تغيّر الرقم بالضبط، لا كل فترة ثابتة
    handle = setTimeout(paint, Math.max(16, wait + 4));
  }
  addEventListener('visibilitychange', () => { if (!document.hidden) paint(); });
  addEventListener('pageshow', paint);
  return { set, left, drop, paint, fmtTime, clear: () => all.clear(), zero: fn => onZero = fn };
})();
