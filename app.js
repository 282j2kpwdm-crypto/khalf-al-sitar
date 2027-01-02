'use strict';
const sb = supabase.createClient(CONFIG.url, CONFIG.anonKey);
const app = document.getElementById('app');
const store = { get: () => { try { return localStorage.getItem('room'); } catch { return null; } },
  set: v => { try { v ? localStorage.setItem('room', v) : localStorage.removeItem('room'); } catch {} } };
let uid = null, roomId = null, timer = null, busy = false, lastEvent = null, shown = '';

// كل نص من اللاعبين يمر من هنا (منع حقن HTML)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = id => document.getElementById(id);
function toast(m) { const t = $('toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => t.style.display = 'none', 4000); }
async function rpc(name, args) { const { data, error } = await sb.rpc(name, args); if (error) throw new Error(error.message); return data; }
async function rows(table, col, val) { const q = sb.from(table).select('*'); const { data, error } = await (col ? q.eq(col, val) : q); if (error) throw new Error(error.message); return data; }
// الزر يستجيب فوراً ويبقى «قيد التنفيذ» حتى تتحدث الشاشة، فلا يُنفَّذ الطلب مرتين
const pending = new Set();
const keyOf = el => el?.tagName !== 'BUTTON' ? null : el.id ? '#' + CSS.escape(el.id)
  : [...el.attributes].filter(x => x.name.startsWith('data-')).map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join('') || null;
const markPending = on_ => { for (const k of pending) { const el = app.querySelector('button' + k); el?.classList.toggle('pending', on_); el?.setAttribute('aria-busy', on_); } };
const act = fn => async e => { e?.preventDefault?.(); const k = keyOf(e?.submitter ?? e?.currentTarget);
  if (busy || (k && pending.has(k))) return; busy = true;
  if (k) { pending.add(k); markPending(true); }
  try {
    try { await fn(e); } catch (x) { toast(x.message); } finally { busy = false; }
    if (roomId) await refresh();
  } finally { if (k) { markPending(false); pending.delete(k); } } };
// إطار المشهد ثلاثي الأبعاد داخل الشاشة
const stage = (tag = '') => World.ok ? `<div class="stage" data-stage>${tag ? `<span class="stage-tag">${tag}</span>` : ''}</div>` : '';
// يعيد الرسم فقط عند تغيّر المحتوى، حتى لا يضيع ما يكتبه اللاعب
function render(html, bind, area = 'menu') {
  document.body.dataset.area = area;
  if (html === shown) return;
  // ما عدّله اللاعب ولم يحفظه يبقى بعد إعادة الرسم
  const typed = [...app.querySelectorAll('input[id],textarea[id]')].filter(i => i.value !== i.defaultValue).map(i => [i.id, i.value]);
  const chosen = [...app.querySelectorAll('select[id]')].filter(s => !s.selectedOptions[0]?.defaultSelected && s.selectedIndex > 0).map(s => [s.id, s.value]);
  const focus = document.activeElement?.id;
  app.classList.toggle('calm', area === 'match' || area === 'lobby' || !prefs.motion);
  shown = html; app.innerHTML = html; bind?.(); markPending(true);
  const frame = app.querySelector('[data-stage]');
  if (!frame && area !== 'match') World.set('menu');
  World.mount(frame); World.still(!frame && area === 'match');
  for (const [id, v] of typed) if ($(id)) $(id).value = v;
  for (const [id, v] of chosen) if ($(id) && [...$(id).options].some(o => o.value === v)) $(id).value = v;
  if (focus) $(focus)?.focus();
}
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) }; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const prefs = load('prefs', { sound: true, vibrate: true, motion: true, quality: 'auto' });
const me_ = load('me', { name: '', char: 'agent' });
const bar = (title, back = true) => `<header class="bar">${logo()}<h2>${title}</h2>${back ? `<button id="backMenu" aria-label="رجوع">${icon('back')}</button>` : ''}</header>`;
const on = (id, fn) => { const el = $(id); if (el) el.onclick = act(fn); };

// البريد الداخلي: مشتق من اسم المستخدم ولا يراه اللاعب. الخادم يتحقق من تطابقه
async function mailFor(name) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(name.toLowerCase()));
  const hex = [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
  return `u${hex.slice(0, 40)}@${CONFIG.emailDomain || 'players.khalf.invalid'}`;
}
const nameProblem = { invalid: 'اسم المستخدم من 3 إلى 16: حروف عربية أو لاتينية أو أرقام أو _', banned: 'هذا الاسم غير مسموح', taken: 'اسم المستخدم مأخوذ' };

function authScreen(mode = 'login') {
  const title = { login: 'الدخول', signup: 'حساب جديد', reset: 'استرداد الحساب' }[mode];
  render(`<form class="card" id="auth"><h2>${title}</h2>
    <label for="user">اسم المستخدم</label><input id="user" minlength="3" maxlength="16" required autocomplete="username" autocapitalize="none">
    ${mode === 'reset' ? '<label for="rcode">رمز الاسترداد</label><input id="rcode" dir="ltr" required autocapitalize="characters">' : ''}
    <label for="pass">${mode === 'reset' ? 'كلمة مرور جديدة' : 'كلمة المرور'}</label><input id="pass" type="password" minlength="8" maxlength="72" required autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}">
    <div class="row"><button class="primary" id="go">${title}</button></div></form>
    <div class="row">${mode === 'login' ? '<button id="toSignup">حساب جديد</button><button id="toReset">نسيت كلمة المرور</button>' : '<button id="toLogin">رجوع للدخول</button>'}</div>`, () => {
    $('auth').onsubmit = act(async () => {
      const username = $('user').value.trim(), password = $('pass').value;
      if (mode === 'reset') {
        const r = await rpc('reset_password', { p_username: username, p_code: $('rcode').value, p_password: password });
        if (r !== 'ok') throw new Error({ locked: 'محاولات كثيرة. انتظر ساعة', password: 'كلمة المرور 8 أحرف على الأقل' }[r] ?? 'اسم المستخدم أو الرمز غير صحيح');
        toast('تغيرت كلمة المرور. ادخل بها وسيظهر لك رمز استعادة جديد'); return authScreen('login');
      }
      const email = await mailFor(username);
      if (mode === 'signup') {
        const status = await rpc('username_status', { p_name: username });
        if (status !== 'ok') throw new Error(nameProblem[status]);
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { username } } });
        if (error) throw new Error(`تعذر إنشاء الحساب (${error.code || error.message})`);
        if (!data.session) throw new Error('إعداد Supabase ناقص: عطّل Confirm email');
        uid = data.user.id;
      } else {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة');
        uid = data.user.id;
      }
      await afterAuth();
    });
    on('toSignup', () => authScreen('signup')); on('toReset', () => authScreen('reset')); on('toLogin', () => authScreen('login'));
  });
}

// رمز الاسترداد يعرضه الخادم مرة واحدة فقط
async function afterAuth() {
  const code = await rpc('create_recovery_code');
  if (!code) return home();
  render(`<div class="card"><h2>رمز الاسترداد</h2><p>احفظه الآن. لن يظهر مرة أخرى، وهو الطريقة الوحيدة لاسترداد حسابك.</p>
    <div class="code small" id="recovery">${esc(code)}</div><div class="row"><button class="primary" id="saved">حفظتُه</button></div></div>`, () => on('saved', home));
}

async function home() {
  unwatch(); clearInterval(timer); timer = null; roomId = null; lastEvent = null; store.set(null); shown = '';
  const active = await rpc('my_room');
  if (active) return enter(active);
  const tile = (id, ic, label, note = '') => `<button class="tile" id="${id}">${icon(ic)}<span>${label}</span>${note ? `<small>${note}</small>` : ''}</button>`;
  render(`<div class="hero">${logo()}<h1>خلف الستار</h1><p class="muted">في المنظمة خائن. اكتشفه قبل أن ينفد الوقت</p></div>
    <button class="play" id="mPlay">${icon('play')} بدء اللعب</button>
    <div class="grid">${tile('mCreate', 'plus', 'إنشاء غرفة')}${tile('mJoin', 'door', 'الانضمام إلى غرفة')}
    ${tile('mChar', 'mask', 'الشخصية')}${tile('mProfile', 'user', 'الملف الشخصي')}
    ${tile('mAch', 'medal', 'الإنجازات')}${tile('mRank', 'chart', 'لوحة الترتيب')}
    ${tile('mBook', 'book', 'الموسوعة')}${tile('mSettings', 'gear', 'الإعدادات')}</div>`, () => {
    on('mPlay', () => me_.name ? playScreen() : characterScreen(playScreen));
    on('mCreate', () => needIdentity(createScreen)); on('mJoin', () => needIdentity(joinScreen));
    on('mChar', () => characterScreen()); on('mProfile', profileScreen);
    on('mAch', achievementsScreen); on('mRank', rankScreen);
    on('mBook', () => bookScreen()); on('mSettings', settingsScreen);
  });
}
const needIdentity = next => me_.name ? next() : characterScreen(next);
const page = (title, body, bind, area) => { shown = ''; render(bar(title) + body, () => { on('backMenu', home); bind?.(); }, area); };

function playScreen() {
  page('بدء اللعب', `<div class="card"><p>أنشئ غرفة وأرسل رمزها لأصدقائك، أو ادخل برمز وصلك.</p>
    <div class="row"><button class="primary" id="pCreate">${icon('plus')} إنشاء غرفة</button><button id="pJoin">${icon('door')} لدي رمز</button></div></div>`,
    () => { on('pCreate', createScreen); on('pJoin', joinScreen); });
}

async function characterScreen(next) {
  const chars = await rows('characters');
  if (!chars.some(c => c.id === me_.char)) me_.char = chars[0].id;
  let chosen = me_.char;
  page('الشخصية', `<form class="card" id="idf"><label for="name">اسمك في اللعبة</label><input id="name" minlength="2" maxlength="16" required value="${esc(me_.name)}">
    <h3>شخصيتك</h3><div class="chars">${chars.map(c => `<button type="button" data-char="${esc(c.id)}" class="${c.id === chosen ? 'on' : ''}">${avatar(c.id)}<span>${esc(c.name_ar)}</span></button>`).join('')}</div>
    <p class="muted">تظهر شخصيتك بهيئتها ثلاثية الأبعاد في المدينة والمحاكمة.</p>
    <div class="row"><button class="primary" id="saveId">حفظ</button></div></form>`, () => {
    app.querySelectorAll('[data-char]').forEach(b => b.onclick = () => { chosen = b.dataset.char; app.querySelectorAll('[data-char]').forEach(x => x.classList.toggle('on', x === b)); });
    $('idf').onsubmit = act(async () => { Object.assign(me_, { name: $('name').value.trim(), char: chosen }); save('me', me_); await (next ?? home)(); });
  });
}

const identity = () => ({ p_name: me_.name, p_char: me_.char });
function joinScreen() {
  page('الانضمام إلى غرفة', `<form class="card" id="jf"><p class="muted">تدخل باسم ${esc(me_.name)}</p>
    <label for="code">رمز الغرفة</label><input id="code" maxlength="6" dir="ltr" autocapitalize="characters" required>
    <div class="row"><button class="primary" id="join">انضمام</button></div></form>`, () => {
    $('jf').onsubmit = act(async () => { const id = await rpc('join_room', { p_code: $('code').value, ...identity() }); if (!id) throw new Error('رمز الغرفة غير صحيح'); enter(id); });
  }, 'lobby');
}
function createScreen() {
  page('إنشاء غرفة', `<div class="card">
    <label for="max">عدد اللاعبين</label><input id="max" type="number" min="1" max="15" value="15">
    <label for="tr">عدد الخونة</label><input id="tr" type="number" min="1" max="3" value="1">
    <label for="min">مدة المباراة بالدقائق</label><input id="min" type="number" min="15" max="180" value="30">
    <label for="speak">وقت كلام كل لاعب بالثواني</label><input id="speak" type="number" min="10" max="120" value="30">
    <label for="judge">القاضي</label><select id="judge"><option value="random">عشوائي</option><option value="yes">يوجد</option><option value="no">لا يوجد</option></select>
    <label for="obs">دورك</label><select id="obs"><option value="0">ألعب</option><option value="1">منظّم غير مشارك</option></select>
    <div class="row"><button class="primary" id="create">إنشاء</button></div></div>`, () => {
    on('create', async () => { const r = await rpc('create_room', { ...identity(), p_max: +$('max').value, p_traitors: +$('tr').value,
      p_minutes: +$('min').value, p_speak: +$('speak').value, p_judge: $('judge').value, p_observe: $('obs').value === '1' }); enter(r[0].room_id); });
  }, 'lobby');
}

const level = xp => 1 + Math.floor(Math.sqrt(xp / 100));
const STATS = { matches: 'مباريات', wins_citizen: 'فوز مواطناً', wins_traitor: 'فوز خائناً', wins_judge: 'فوز قاضياً', puzzles: 'ألغاز محلولة',
  analyses: 'تحليلات شاركت فيها', traces_found: 'آثار اكتشفتها', sabotage_found: 'تخريب كشفته', missions: 'مهام سرية', finals: 'مهام نهائية', cards_presented: 'بطاقات مزيفة عرضتها' };
const statList = c => Object.entries(STATS).filter(([k]) => c.stats[k]).map(([k, v]) => `<li><span class="name">${v}</span><b>${c.stats[k]}</b></li>`).join('');
const summary = c => `<ul><li><span class="name">المستوى</span><b>${c.level}</b></li><li><span class="name">نقاط الخبرة</span><b>${c.xp}</b></li>
  <li><span class="name">الفوز</span><b>${c.wins}</b></li><li><span class="name">الخسارة</span><b>${c.losses}</b></li>${statList(c)}</ul>`;
async function profileScreen() {
  const c = await rpc('player_card', { p_user: uid });
  page('الملف الشخصي', `<div class="card"><h2>${esc(c.name)}</h2>${titleList(c.achievements)}${summary(c)}
    <ul><li><span class="name">إظهار إنجازاتي وإحصائيات البطاقات لغيري</span><input type="checkbox" id="show" ${c.shown ? 'checked' : ''}></li></ul></div>
    <div class="row"><button id="logout">تسجيل الخروج</button><button id="delacc" class="danger">حذف الحساب</button></div>`, () => {
    $('show').onchange = act(() => rpc('set_show_achievements', { p_show: $('show').checked }));
    on('logout', async () => { await sb.auth.signOut(); uid = null; authScreen(); });
    on('delacc', async () => { if (!confirm('حذف الحساب نهائي ولا يمكن التراجع عنه. تأكيد؟')) return;
      await rpc('delete_account'); try { await sb.auth.signOut(); } catch {} uid = null; authScreen(); });
  });
}
const HOW = { wins: n => n === 1 ? 'أول فوز' : `الفوز ${n} مرات`, traces_found: n => `اكتشاف ${n} آثار`, puzzles: n => `حل ${n} لغزاً`,
  analyses: n => `المشاركة في ${n} تحليلاً`, sabotage_found: n => `كشف ${n} تخريبات`, wins_judge: n => `${n} انتصارات قاضياً`,
  wins_traitor: n => `${n} انتصارات خائناً`, finals: () => 'إتمام مهمة نهائية مع الفوز' };
const titleList = list => list?.some(a => a.title) ? `<p>الألقاب: ${list.filter(a => a.title).map(a => `<span class="tag">${esc(a.title)}</span>`).join(' ')}</p>` : '';
async function achievementsScreen() {
  const list = await rpc('achievements_list');
  page('الإنجازات', `<div class="card"><p>نلت ${list.filter(a => a.earned).length} من ${list.length}</p>${titleList(list.filter(a => a.earned))}</div>
    <div class="card"><ul>${list.map(a => `<li class="col ach ${a.earned ? 'on' : ''}"><div><b>${esc(a.name)}</b> <span class="tag">${a.earned ? 'تم' : `${a.progress} من ${a.goal}`}</span></div>
      <p class="muted">${esc(HOW[a.stat]?.(a.goal) ?? '')}${a.title ? `. اللقب: ${esc(a.title)}` : ''}</p></li>`).join('')}</ul></div>`, null, 'library');
}
async function rankScreen() {
  const list = await rpc('leaderboard');
  page('لوحة الترتيب', `<div class="card"><p class="muted">خبرة هذا الأسبوع، بأسماء اللعب. تبدأ من جديد كل أحد الساعة 00:00 بتوقيت الرياض.</p>
    <ul>${list.map((p, i) => `<li><b>${i + 1}</b><span class="name">${esc(p.name)}${p.me ? ' (أنت)' : ''}</span><span class="tag">المستوى ${p.level}</span><b>${p.xp}</b>
    <button data-player="${p.user_id}">الملف</button></li>`).join('') || '<li><span class="name muted">لا أحد بعد هذا الأسبوع</span></li>'}</ul></div>`,
    () => app.querySelectorAll('[data-player]').forEach(b => b.onclick = act(async () => {
      const c = await rpc('player_card', { p_user: b.dataset.player });
      page(c.name, `<div class="card">${titleList(c.achievements)}${summary(c)}${c.achievements?.length ? `<p>${esc(c.achievements.map(a => a.name).join('، '))}</p>` : ''}</div>`, null, 'library');
    })), 'library');
}

function settingsScreen() {
  const box = (k, label) => `<li><span class="name">${label}</span><input type="checkbox" id="s_${k}" ${prefs[k] ? 'checked' : ''}></li>`;
  page('الإعدادات', `<div class="card"><ul>${box('sound', 'المؤثرات الصوتية')}${box('vibrate', 'الاهتزاز عند دورك (لا يعمل على الآيفون)')}${box('motion', 'الحركات والانتقالات')}</ul>
    <label for="s_quality">جودة الرسوم</label><select id="s_quality">${[['auto', 'تلقائية'], ['high', 'عالية'], ['low', 'منخفضة']].map(([v, t]) => `<option value="${v}" ${prefs.quality === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <p class="muted">ملفات الأصوات لم تُضف بعد. «تلقائية» تخفف المؤثرات وحدها إن ثقل الجهاز، و«منخفضة» توفر البطارية.</p></div>`, () => {
    for (const k of ['sound', 'vibrate', 'motion']) $('s_' + k).onchange = () => { prefs[k] = $('s_' + k).checked; save('prefs', prefs); World.settings(prefs.quality, prefs.motion); };
    $('s_quality').onchange = () => { prefs.quality = $('s_quality').value; save('prefs', prefs); World.settings(prefs.quality, prefs.motion); };
  });
}

// الموسوعة: خارج المباريات فقط. تشرح القواعد المعتمدة
const BOOK = {
  'البداية': ['أنتم أعضاء منظمة سرية، وبينكم خونة يسرّبون أسرارها. الكلام في مكالمة خارجية، ولا توجد دردشة.',
    'ينشئ المضيف غرفة ويرسل رمزها. المباراة من 4 إلى 15 لاعباً، ومن 1 إلى 3 وضع تدريب.',
    'أبقِ الصفحة ظاهرة: الغياب أكثر من 30 ثانية يخرجك من المباراة وتعود مشاهداً.'],
  'الأدوار': ['المواطن: يحل الألغاز ويجمع الأدلة ويكشف الخونة.',
    'الخائن: لا يعرف دوره في البداية، ويعرفه بعد أول محاولة لغز أو بعد 5 دقائق. لا يعرف بقية الخونة.',
    'القاضي: قد يوجد وقد لا يوجد، وهويته سرية. يقصي لاعباً واحداً مرة واحدة: إن أصاب خرج الخائن، وإن أخطأ خرج هو.'],
  'المهام': ['لكل لاعب 5 ألغاز كل 10 دقائق، واحداً بعد الآخر، وغير المحلول يختفي بانتهاء الفترة.',
    'ادخل المبنى المطلوب ليظهر اللغز. يمكنك إعادة المحاولة، ولك 3 تلميحات في المباراة.',
    'الخائن تصله مهام سرية من العدو، وله مهمة نهائية على مراحل، ويستطيع الانتحال مرة واحدة 90 ثانية.'],
  'الأدلة': ['مستندات وصور وتسجيلات بثلاث درجات: عادي رمادي، ومهم أزرق، ونادر ذهبي.',
    'تأتي من حل الألغاز، ومن مبانٍ يظهر فيها دليل مكان لفترة محدودة.',
    'حقيبتك سرية. لا دليل يثبت الخيانة وحده، وبعض البطاقات مزيفة: قارن وابحث عن التناقض.'],
  'القوانين': ['حتى 4 محاكمات، وبين المحاكمتين 5 دقائق. طلب المحاكمة يحتاج موافقة 70%.',
    'المتهم يدافع، ثم يتكلم اللاعبون دون مقاطعة، ثم فرصة ثانية، ثم تشاور وتصويت سري. التعادل يبقيه.',
    'يفوز المواطنون بإخراج كل الخونة. يفوز الخونة إذا انتهى الوقت وبقي خائن.'],
};
function bookScreen() {
  page('الموسوعة', Object.entries(BOOK).map(([t, ps]) => `<div class="card"><h2>${t}</h2>${ps.map(p => `<p>${p}</p>`).join('')}</div>`).join('') +
    '', null, 'library');
}

// تحديث لحظي، والتحديث كل 3 ثوانٍ احتياط
let channel = null, soon = null;
function unwatch() { if (channel) sb.removeChannel(channel); channel = null; clearTimeout(soon); }
function watch(id) {
  unwatch(); channel = sb.channel('room-' + id);
  for (const table of ['rooms', 'room_players', 'matches', 'kicks', 'room_events', 'trials', 'request_votes', 'presented', 'shared_notes', 'marks'])
    channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `${table === 'rooms' ? 'id' : 'room_id'}=eq.${id}` },
      () => { clearTimeout(soon); soon = setTimeout(refresh, 250); });
  channel.subscribe();
}
function enter(id) { resetPlay(); roomId = id; S = null; store.set(id); shown = ''; clearInterval(timer); timer = setInterval(() => running || refresh(), 3000); watch(id); refresh(); }

// الجلب منفصل عن الرسم: التنقل بين التبويبات يرسم فوراً من آخر حالة، والخادم يُسأل في الخلفية
let S = null, running = null, queued = null;
// تعيد وعداً ينتهي بعد جلبٍ بدأ بعد هذا النداء
function refresh() {
  if (!roomId) return Promise.resolve();
  if (!running) return running = fetchState().finally(() => { running = null; });
  return queued ??= running.then(() => { queued = null; return refresh(); });
}
async function fetchState() {
  const id = roomId;
  try {
    try { await rpc('heartbeat', { p_room: id }); } catch (x) { if (!/لست في هذه الغرفة/.test(x.message)) throw x; }
    const [found, players, kicks, events] = await Promise.all([rows('rooms', 'id', id), rows('room_players', 'room_id', id), rows('kicks', 'room_id', id), rows('room_events', 'room_id', id)]);
    const room = found[0];
    if (!room) return await removed(id);
    players.sort((a, b) => a.joined_at.localeCompare(b.joined_at));
    if (id !== roomId) return;
    notices(events, players);
    const me = players.find(p => p.user_id === uid);
    const next = { room, players, kicks, events, me, host: room.host_id === uid };
    if (room.status !== 'lobby') Object.assign(next, await matchData(next));
    if (id !== roomId) return;
    S = next; draw();
  } catch (x) { toast(x.message); }
}
function draw() {
  if (!roomId || !S) return;
  if (S.room.status === 'lobby') lobby(S); else if (S.room.status === 'ended') endView(S); else match(S);
  Clock.paint();
}

async function removed(id) {
  const k = (await rows('kicks', 'room_id', id)).find(k => k.user_id === uid);
  if (k && !k.reason) { render('<div class="card"><h2>طُردت من الغرفة</h2><p class="muted">بانتظار سبب الطرد</p></div>'); return; }
  unwatch(); clearInterval(timer); roomId = null; store.set(null);
  render(`<div class="card"><h2>${k ? 'طُردت من الغرفة' : 'لم تعد في هذه الغرفة'}</h2>${k ? `<p>السبب: ${esc(k.reason)}</p>` : '<p class="muted">يمكنك العودة برمز الغرفة حين تكون في الانتظار.</p>'}
    <div class="row"><button id="back" class="primary">القائمة</button></div></div>`, () => on('back', home));
}

function notices(events, players) {
  const ev = [...events].sort((a, b) => a.id - b.id);
  const name = u => players.find(p => p.user_id === u)?.display_name ?? 'لاعب';
  if (lastEvent !== null) for (const e of ev.filter(e => e.id > lastEvent))
    if (e.kind === 'host_changed') toast(`المضيف الآن: ${name(e.user_id)}`); else if (e.kind === 'player_out') { toast(`خرج من المباراة: ${name(e.user_id)}`); celebrate('out'); }
  lastEvent = ev.at(-1)?.id ?? 0;
}

const playerList = (room, players, host) => `<ul>${players.filter(p => !p.kicked).map(p => `<li class="${p.eliminated ? 'out' : ''}">
  ${avatar(p.character_id)}<span class="name">${esc(p.display_name)}</span>${p.user_id === room.host_id ? '<span class="tag">المضيف</span>' : ''}
  ${p.is_observer ? '<span class="tag">منظّم</span>' : ''}${p.revealed_role === 'traitor' ? '<span class="tag">خائن</span>' : p.revealed_role === 'judge' ? '<span class="tag">القاضي</span>' : ''}
  ${host && p.user_id !== uid && room.status !== 'ended' ? `<button class="danger" data-kick="${p.user_id}">طرد</button>` : ''}</li>`).join('')}</ul>`;
const kickList = kicks => kicks.length ? `<div class="card"><h2>المطرودون</h2><ul>${kicks.map(k => `<li><span class="name">${esc(k.display_name)}: ${esc(k.reason ?? 'لم يُكتب السبب بعد')}</span></li>`).join('')}</ul></div>` : '';

function askReason() { return new Promise(res => { const d = $('ask'); $('askText').textContent = 'اكتب سبب الطرد. يراه الجميع.'; $('askInput').value = '';
  d.oncancel = e => e.preventDefault(); d.onclose = () => res($('askInput').value.trim()); d.showModal(); }); }
function bindKicks() { app.querySelectorAll('[data-kick]').forEach(b => b.onclick = act(async () => {
  const target = b.dataset.kick;
  if (!confirm('الطرد نهائي. تأكيد؟')) return;
  if (await rpc('kick_player', { p_room: roomId, p_target: target }) === 'disconnected') return toast('اللاعب منقطع. يعود مشاهداً');
  const reason = await askReason(); if (reason) await rpc('set_kick_reason', { p_room: roomId, p_target: target, p_reason: reason });
})); }

function lobby({ room, players, me, host, kicks }) {
  resetPlay();
  World.set('lobby', { players: players.filter(p => !p.kicked && !p.is_observer).map(p => ({ key: p.user_id, char: p.character_id, name: p.display_name })) });
  render(`${stage('الساحة')}<div class="card"><h2>${esc(room.name)}</h2><p class="muted">رمز الغرفة</p><div class="code">${esc(room.code)}</div></div>
    <div class="card"><h2>الحاضرون ${players.filter(p => !p.kicked && !p.is_observer).length} من ${room.max_players}</h2>${playerList(room, players, host)}</div>${kickList(kicks)}
    ${host ? `<div class="card"><h2>إعدادات المباراة</h2>
      <label for="rname">اسم الغرفة</label><input id="rname" maxlength="30" value="${esc(room.name)}">
      <label for="smax">الحد الأقصى</label><input id="smax" type="number" min="1" max="15" value="${room.max_players}">
      <label for="smin">المدة بالدقائق</label><input id="smin" type="number" min="15" max="180" value="${room.duration_min}">
      <label for="str">عدد الخونة</label><input id="str" type="number" min="1" max="3" value="${room.traitor_count}">
      <label for="strials">عدد المحاكمات</label><input id="strials" type="number" min="0" max="4" value="${room.max_trials}">
      <label for="sdef">وقت دفاع المتهم بالثواني</label><input id="sdef" type="number" min="10" max="300" value="${room.defense_seconds}">
      <label for="sspeak">وقت كلام كل لاعب بالثواني</label><input id="sspeak" type="number" min="10" max="120" value="${room.speak_seconds}">
      <label for="sobs">دورك</label><select id="sobs"><option value="0">ألعب</option><option value="1" ${me.is_observer ? 'selected' : ''}>منظّم غير مشارك</option></select>
      <div class="row"><button id="save">حفظ</button><button class="primary" id="start">بدء المباراة</button></div></div>`
    : `<p class="muted">بانتظار المضيف. وقت كلام كل لاعب ${room.speak_seconds} ثانية.</p>
      ${me.is_observer ? '<div class="card"><p>أنت منظّم غير مشارك، وتبقى كذلك حتى تختار اللعب.</p><button id="joinPlay">أريد أن ألعب</button></div>' : ''}`}
    <p class="muted" id="last" hidden></p>
    <button id="leave">مغادرة الغرفة</button>`, () => {
    on('save', async () => { await rpc('update_settings', { p_room: roomId, p_name: $('rname').value, p_max: +$('smax').value, p_minutes: +$('smin').value,
      p_traitors: +$('str').value, p_trials: +$('strials').value, p_defense: +$('sdef').value, p_speak: +$('sspeak').value }); toast('حُفظت الإعدادات'); });
    on('start', () => rpc('start_match', { p_room: roomId }));
    on('joinPlay', () => rpc('set_observer', { p_room: roomId, p_observe: false }));
    rpc('my_last_result', { p_room: roomId }).then(r => {
      if (!r || !$('last')) return;
      $('last').textContent = `نتيجتك في المباراة السابقة: ${r.won ? 'فزت' : 'خسرت'}${r.xp ? `، +${r.xp} خبرة` : ''}${r.achievements.length ? `. إنجازات: ${r.achievements.join('، ')}` : ''}`;
      $('last').hidden = false;
    }).catch(() => {});
    if ($('sobs')) $('sobs').onchange = act(() => rpc('set_observer', { p_room: roomId, p_observe: $('sobs').value === '1' }));
    on('leave', async () => { await rpc('leave_room', { p_room: roomId }); await home(); });
    bindKicks();
  }, 'lobby');
}

const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const roleName = { citizen: 'مواطن', traitor: 'خائن', judge: 'القاضي' };
const kindName = { document: 'مستند', image: 'صورة', recording: 'تسجيل' };
const tierName = { common: 'عادي', important: 'مهم', rare: 'نادر' };


// مؤثر بصري لحدث ظاهر للاعب أصلاً: في المشهد وعلى الشاشة
function celebrate(kind) {
  World.fx(kind);
  if (!prefs.motion) return;
  const b = document.body; delete b.dataset.fx; void b.offsetWidth; b.dataset.fx = kind; clearTimeout(b._fx); b._fx = setTimeout(() => delete b.dataset.fx, 1200);
}
World.settings(prefs.quality, prefs.motion);
addEventListener('touchstart', () => {}, { passive: true });   // يفعّل حالة الضغط على الآيفون
