'use strict';
// شاشات المباراة. كل الحالة الحقيقية في الخادم، وهنا العرض واختيارات اللاعب قبل الإرسال فقط
let endShown = false, hasClock = true, tab = 'city', inTask = false, walking = null, picks = {}, logKind = 'all', pins = new Set(), seenEv = 0,
  chosenEv = new Set(), lastMark = null, lastFound = 0, trialOpen = null;
function resetPlay() { tab = 'city'; inTask = false; walking = null; picks = {}; logKind = 'all'; pins = new Set(); seenEv = 0;
  chosenEv = new Set(); lastMark = null; lastFound = 0; trialOpen = null; endShown = false; Clock.clear(); }

const bname = id => BUILDINGS[id]?.[0] ?? '';
const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;
const select = (id, label, opts) => `<label for="${id}">${label}</label><select id="${id}">${opts}</select>`;

// محتوى الدليل. البطاقة التي لم تُعرض بعد لا محتوى لها
const evBody = (content, kind) => content?.place
  ? `<p>${esc(content.who)}: ${esc(content.event)}</p><p class="muted">${esc(content.place)}، ${esc(content.spot)}. الدقيقة <bdi>${esc(content.time)}</bdi></p>${evidenceArt(kind, content.place)}`
  : '<p class="muted">يتحدد محتواها حين تعرضها في محاكمة</p>';
const evCard = (e, owner, extra = '') => `<article class="ev ${esc(e.tier)}"><header><b>${owner ? esc(owner) + ': ' : ''}${esc(e.content?.title ?? 'بطاقة')}</b>
    <span class="tag">${kindName[e.kind]}</span><span class="tag">${tierName[e.tier]}</span></header>${evBody(e.content, e.kind)}
    ${e.known_fake ? '<p class="tag">بطاقة مزيفة (تراها أنت وحدك)</p>' : ''}${extra}</article>`;

function cityView(t, canSearch) {
  const tiles = Object.keys(BUILDINGS).map(id => `<button class="building ${t?.here === id ? 'here' : ''} ${t?.building === id ? 'task' : ''}" data-b="${id}" ${walking ? 'disabled' : ''}>
    ${buildingArt(id)}<span>${bname(id)}</span>${t?.building === id ? '<small>مهمتك هنا</small>' : t?.here === id ? '<small>أنت هنا</small>' : ''}</button>`).join('');
  const next = !t ? '' : walking ? `في الطريق إلى ${bname(walking)}…` : t.building ? `لغزك التالي في ${bname(t.building)}` : 'أنهيت ألغاز هذه الفترة';
  return `${t ? `<div class="card"><p id="next">${next}</p>
    <p class="muted">محلولة ${t.solved}. بقي ${t.now_left} من ${t.now_total} في هذه الفترة (<bdi id="period"></bdi>). التلميحات ${t.hints_left}</p>
    ${canSearch && t.here ? `<div class="row"><button id="search">${icon('search')} تحقيق في ${bname(t.here)}</button></div>` : ''}</div>` : ''}
    <div class="grid">${tiles}</div>`;
}

// نموذج لغز: يستعمله المواطن والمهام السرية
function puzzleForm(key, p, head, extra = '') {
  const chosen = picks[key] ??= [];
  const input = p.input === 'order'
    ? `<div class="items">${p.items.map((x, i) => `<button type="button" data-pick="${i}" data-key="${esc(key)}" ${chosen.includes(i) ? 'disabled' : ''}><span>${esc(x)}</span><span class="tag">${chosen.includes(i) ? chosen.indexOf(i) + 1 : '—'}</span></button>`).join('')}</div>
       <div class="row"><button type="button" data-clear="${esc(key)}">إعادة الاختيار</button></div>`
    : `<label for="ans_${esc(key)}">الجواب</label><input id="ans_${esc(key)}" class="seq" inputmode="numeric" autocomplete="off" maxlength="12">`;
  return `<form class="card puzzle" data-id="${esc(key)}" id="puzzle"><h2>${esc(p.title)}</h2>${head}
    <p>${esc(p.story)}</p><ul>${p.clues.map(c => `<li><span class="name">${esc(c)}</span></li>`).join('')}</ul>${input}${extra}</form>`;
}
const answerOf = key => { const box = $('ans_' + key), a = box ? box.value.trim() : (picks[key] ?? []).join(',');
  if (!a) throw new Error('اختر الجواب أولاً'); return a; };
const clearAnswer = key => { picks[key] = []; if ($('ans_' + key)) $('ans_' + key).value = ''; };

const taskView = t => puzzleForm(t.puzzle.id, t.puzzle.prompt, `<p class="muted">${bname(t.here)}. الصعوبة ${t.puzzle.diff} من 3</p>`,
  `${t.puzzle.hint ? `<p class="tag">تلميح: ${esc(t.puzzle.hint)}</p>` : ''}
   <div class="row"><button class="primary" id="send">إرسال</button><button type="button" id="hint" ${t.puzzle.hint || !t.hints_left ? 'disabled' : ''}>${icon('bulb')} تلميح</button></div>`)
  + '<button id="toCity">العودة إلى المدينة</button>';

const LOG_KINDS = { all: 'الكل', enter: 'المهام', inv: 'التحقيقات', trial: 'المحاكمات' };
const logGroup = k => k.startsWith('trial') ? 'trial' : k.startsWith('analysis') || k.startsWith('investigate') ? 'inv' : k;
const logText = (e, name) => ({
  enter: `${name(e.user_id)} دخل ${bname(e.building)}`, player_out: `خرج ${name(e.user_id)}`, host_changed: `المضيف الآن ${name(e.user_id)}`,
  trial_request: `طُلبت محاكمة ${name(e.user_id)}`, trial_start: `بدأت محاكمة ${name(e.user_id)}`, trial_rejected: `رُفض طلب محاكمة ${name(e.user_id)}`,
  trial_aborted: `أُلغيت محاكمة ${name(e.user_id)}`, trial_guilty: `حُكم بإخراج ${name(e.user_id)}`, trial_innocent: `بقي ${name(e.user_id)} بعد المحاكمة`,
  analysis_conflict: `تحليل ${name(e.user_id)}: يوجد تناقض`, analysis_clear: `تحليل ${name(e.user_id)}: لا تناقض`,
  investigate_found: `${name(e.user_id)} حقق في ${bname(e.building)} ووجد أثراً`, investigate_none: `${name(e.user_id)} حقق في ${bname(e.building)} ولم يجد شيئاً`,
})[e.kind] ?? 'انتهت المباراة';

function logView(events, name, note) {
  const list = events.filter(e => logKind === 'all' || logGroup(e.kind) === logKind).sort((a, b) => b.id - a.id);
  list.sort((a, b) => pins.has(b.id) - pins.has(a.id));
  return `<div class="card"><div class="row">${Object.entries(LOG_KINDS).map(([k, v]) => `<button data-log="${k}" class="${logKind === k ? 'primary' : ''}">${v}</button>`).join('')}</div>
    <label for="find">بحث</label><input id="find" type="search">
    <ul id="events">${list.map(e => `<li><bdi class="muted">${e.match_s == null ? '' : fmt(e.match_s)}</bdi><span class="name">${esc(logText(e, name))}</span>
    <button data-pin="${e.id}">${pins.has(e.id) ? 'مثبت' : 'تثبيت'}</button></li>`).join('') || '<li><span class="name muted">لا شيء بعد</span></li>'}</ul></div>
    ${note === null ? '' : `<form class="card" id="notef"><h2>دفتري الخاص</h2><p class="muted">لا يراه غيرك، ويُحذف بعد المباراة.</p>
      <textarea id="note" maxlength="4000" rows="5">${esc(note)}</textarea><div class="row"><button class="primary" id="saveNote">حفظ</button></div></form>`}`;
}

// ============ المحاكمة ============
const PHASES = { request: 'طلب محاكمة', defense: 'دفاع المتهم', speeches: 'كلام اللاعبين', defense2: 'فرصة المتهم الثانية', deliberation: 'التشاور', final: 'التصويت السري' };
const myTurn = tr => !!tr && ((['defense', 'defense2'].includes(tr.phase) && tr.accused === uid) || (tr.phase === 'speeches' && tr.speaker === uid));

function trialView(tr, name, playing) {
  const mine = tr.request_votes.find(v => v.user_id === uid), accused = tr.accused === uid;
  let act_ = '';
  if (tr.phase === 'request') act_ = `<p class="muted">طلبها ${esc(name(tr.requested_by))}. تحتاج موافقة 70%.</p>
    ${playing && !mine ? '<div class="row"><button class="primary" id="yes">أوافق</button><button id="no">أرفض</button></div>' : ''}
    <ul>${tr.request_votes.map(v => `<li><span class="name">${esc(name(v.user_id))}</span><span class="tag">${v.approve ? 'موافق' : 'رافض'}</span></li>`).join('')}</ul>`;
  if (tr.phase === 'speeches') act_ = `<p>${tr.speaker === uid ? 'دورك في الكلام' : `يتكلم الآن: ${esc(name(tr.speaker))}`}</p>
    ${tr.speaker === uid ? `<div class="row">${tr.speaking ? '' : '<button class="primary" id="talk">أتكلم</button>'}<button id="doneTalk">انتهيت</button></div>` : ''}`;
  if (tr.phase === 'deliberation') act_ = `<p class="muted">تشاوروا في المكالمة. ضغطوا «تخطي» ${tr.skips}.</p>${playing && !tr.my_skip ? '<div class="row"><button id="skip">تخطي</button></div>' : ''}`;
  if (tr.phase === 'final') act_ = !playing || accused ? '<p class="muted">بانتظار أصوات اللاعبين</p>'
    : `<div class="row"><button id="guilty" class="${tr.my_final === true ? 'primary' : ''}">يخرج</button><button id="innocent" class="${tr.my_final === false ? 'primary' : ''}">يبقى</button></div>
       <p class="muted">${tr.my_final === null ? 'صوتك سري' : 'سُجل صوتك'}</p>`;
  return `<div class="card trial" data-phase="${tr.phase}"><h2>${PHASES[tr.phase]}</h2><p>المتهم: <b>${esc(name(tr.accused))}</b></p>
    <div class="clock small" id="trialClock"></div>${act_}
    ${myTurn(tr) ? `<p class="tag">دورك في العرض: من تبويب الحقيبة</p>
      <label for="share">ملاحظة تشاركها من دفترك</label><textarea id="share" maxlength="500" rows="2"></textarea><div class="row"><button id="shareBtn">مشاركة</button></div>` : ''}
    </div>${tr.presented.length || tr.notes.length ? `<div class="card"><h2>المعروض في المحاكمة</h2>
      ${tr.presented.map(e => evCard(e, name(e.user_id))).join('')}
      ${tr.notes.map(n => `<p class="ev"><b>${esc(name(n.user_id))}:</b> ${esc(n.body)}</p>`).join('')}</div>` : ''}`;
}

// ============ التحليل ============
function analysisView(a, name, playing) {
  if (!a) return '<div class="card"><p class="muted">التحليل يظهر أثناء المباراة.</p></div>';
  return `<div class="card"><p class="muted">ابدأ تحليلاً من الحقيبة بدليلين. النتيجة تقول إن كان بين الأدلة تناقض ونوعه، ولا تحدد الكاذب.</p></div>
    ${a.list.map(x => `<div class="card analysis" data-an="${x.id}"><h2>تحليل ${x.no}${x.again_of ? ` (إعادة ${x.again_of})` : ''}</h2>
      <p class="muted">بدأه ${esc(name(x.starter))}. المشاركون: ${esc(x.members.map(name).join('، '))}</p>
      ${x.done ? `<p><b>${x.result ? `يوجد تناقض: ${esc(x.type)}` : 'لا يظهر تناقض'}</b></p>` : `<p>ينتهي بعد <bdi id="an_${x.id}"></bdi></p>`}
      ${(x.items ?? []).map(i => evCard(i)).join('')}
      ${!x.done && playing && !x.joined ? `<div class="row"><button data-join="${x.id}">انضمام</button></div>` : ''}
      ${!x.done && x.joined && a.tools ? `<div class="row">${a.tools.add && !x.again_of ? `<button data-tamper="add" data-id="${x.id}">إضافة دليل خفي</button>` : ''}
        ${a.tools.flip ? `<button data-tamper="flip" data-id="${x.id}">قلب النتيجة سراً</button>` : ''}</div>` : ''}
      ${x.done && playing && !x.again_of && !a.tools ? `<div class="row"><button data-again="${x.id}">إعادة التحليل</button></div>` : ''}
    </div>`).join('') || '<div class="card"><p class="muted">لا تحليلات بعد</p></div>'}`;
}

// ============ الخائن ============
function secretView(s, others, t) {
  const m = s.mission, f = s.final;
  const go = b => `<div class="row"><button data-go="${b}" ${walking ? 'disabled' : ''}>${walking === b ? 'في الطريق…' : `اذهب إلى ${bname(b)}`}</button></div>`;
  const send = id => `<div class="row"><button class="primary" id="${id}">تنفيذ</button></div>`;
  let mission = '<p class="muted">لا رسائل الآن</p>';
  if (m) mission = `<p><b>${esc(m.name)}</b> <span class="tag">${tierName[m.tier]}</span> <bdi class="muted" id="mTime"></bdi></p>
    ${m.choose ? `${select('mb', 'اختر المبنى', Object.keys(BUILDINGS).map(b => option(b, bname(b))).join(''))}<div class="row"><button id="pickB">اختيار</button></div>`
      : m.puzzle ? '' : go(m.building)}`;
  const buildings = list => list.map(b => option(b, bname(b))).join('');
  return `<div class="card"><h2>رسالة من العدو</h2>${mission}<p class="muted">مهام ناجحة ${s.done}. بطاقات لديك ${s.cards}</p></div>
    ${m?.puzzle ? `<div data-secret="mission">${puzzleForm('m' + m.id, m.puzzle, '', send('sendMission'))}</div>` : ''}
    ${f ? `<div class="card"><h2>المهمة النهائية: ${esc(f.title)}</h2><p>${f.done ? 'اكتملت' : `المرحلة ${f.stage} من 3: ${esc(f.name)}. ${f.percent}%`}</p>
      ${!f.done && !f.puzzle && f.building !== m?.building ? go(f.building) : ''}${f.puzzle && m?.puzzle ? '<p class="muted">أنهِ المهمة السرية أولاً ليظهر لغز هذه المرحلة.</p>' : ''}</div>` : ''}
    ${f?.puzzle && !m?.puzzle ? `<div data-secret="final">${puzzleForm('f' + f.stage, f.puzzle, '', send('sendFinal'))}</div>` : ''}
    <div class="card"><h2>دليل مزيف في المدينة (${s.fakes_left})</h2>${s.fakes_left ? `<p class="muted">يجب أن يكون المتهم قد دخل المبنى فعلاً.</p>
      ${select('pfb', 'المبنى', buildings(Object.keys(BUILDINGS)))}${select('pfw', 'يتجه الشك إلى', others.map(p => option(p.user_id, p.display_name)).join(''))}
      <div class="row"><button id="plant">زرع الدليل</button></div>` : ''}</div>
    <div class="card"><h2>آثارك</h2><p>المكتشف منها: ${s.discovered}</p>${!s.hide_used && s.trace_buildings.length
      ? `${select('hb', 'أخفِ أثراً 5 دقائق (مرة واحدة)', buildings(s.trace_buildings))}<div class="row"><button id="hide">إخفاء</button></div>` : ''}</div>
    <div class="card"><h2>الانتحال</h2>${s.imp_victim ? `<p>تظهر الآن باسم ${esc(others.find(p => p.user_id === s.imp_victim)?.display_name ?? '')} <bdi id="impTime"></bdi></p>`
      : s.imp_used ? '<p class="muted">استعملته</p>'
      : `${select('iv', 'تظهر باسم (مرة واحدة، 90 ثانية)', others.map(p => option(p.user_id, p.display_name)).join(''))}<div class="row"><button id="imp">انتحال</button></div>`}</div>`;
}

// ============ النهاية ============
function endView({ players, me, host, kicks, results: r, catalog }) {
  const name = u => players.find(p => p.user_id === u)?.display_name ?? 'لاعب';
  const titleOf = n => catalog.find(a => a.name === n)?.title;
  const winner = { citizens: 'فاز المواطنون', traitors: 'فاز الخونة', training: 'انتهى التدريب' }[r.winner] ?? 'انتهت دون فائز محسوم';
  const role = u => r.roles.find(x => x.user_id === u)?.role;
  const who = p => `<li class="col"><div><b>${esc(name(p.user_id))}</b> <span class="tag">${roleName[role(p.user_id)] ?? ''}</span>${p.xp ? ` <span class="tag">+${p.xp} خبرة</span>` : ''}</div>
    <p class="muted">ألغاز ${p.puzzles}، أدلة ${p.found}${p.cards ? `، بطاقات مزيفة عرضها ${p.cards}` : ''}</p>
    ${p.missions.length ? `<p>مهامه السرية: ${esc(p.missions.join('، '))}</p>` : ''}
    ${p.final ? `<p>المهمة النهائية: ${esc(p.final.title)} (${p.final.done ? 'اكتملت' : `${p.final.stages} من 3`})</p>` : ''}
    ${p.achievements.length ? `<p>إنجازات جديدة: ${esc(p.achievements.join('، '))}</p>` : ''}
    ${p.achievements.some(titleOf) ? `<p>ألقاب جديدة: ${esc(p.achievements.map(titleOf).filter(Boolean).join('، '))}</p>` : ''}</li>`;
  const won = p => r.winner === 'traitors' ? role(p.user_id) === 'traitor' : r.winner === 'citizens' && role(p.user_id) !== 'traitor';
  World.set('end', { players: players.filter(p => !p.kicked && !p.is_observer).map(p => ({ key: p.user_id, char: p.character_id, name: p.display_name, win: won(p) })) });
  render(`${stage()}<div class="card hero-card"><h2>انتهت المباراة</h2><p class="winner">${winner}</p></div>
    <div class="card"><h2>الأدوار والإحصائيات</h2><ul>${r.players.map(who).join('')}</ul></div>
    <div class="card"><h2>المحاكمات</h2>${r.trials.map(t => `<p><b>${esc(name(t.accused))}</b>: ${{ done: t.convicted ? 'خرج' : 'بقي', rejected: 'رُفض الطلب', aborted: 'أُلغيت' }[t.phase] ?? ''}.
      الطلب ${t.approve} مقابل ${t.reject}${t.phase === 'done' ? `، الحكم ${t.guilty} مقابل ${t.innocent}` : ''}</p>`).join('') || '<p class="muted">لا محاكمات</p>'}</div>
    <div class="card"><h2>الأدلة (${r.evidence.length})</h2>${r.evidence.map(e => evCard(e, name(e.owner),
      `<p><span class="tag">${e.card ? 'بطاقة مزيفة' : e.fake ? 'مزيف' : 'حقيقي'}</span>${e.fake && e.flaw ? ` <span class="muted">خطؤه: ${esc(e.flaw)}</span>` : ''}</p>`)).join('') || '<p class="muted">لا أدلة</p>'}</div>
    ${kickList(kicks)}<div class="row">${host ? '<button class="primary" id="again">مباراة جديدة</button>' : ''}<button id="back">القائمة</button></div>
    ${host ? '' : '<p class="muted">ابقَ هنا إن أردت مباراة جديدة في الغرفة نفسها.</p>'}`, () => {
    on('again', () => rpc('new_match', { p_room: roomId }));
    on('back', async () => { if (!me.kicked) await rpc('leave_room', { p_room: roomId }); await home(); });
  }, 'end');
  if (!endShown && ['citizens', 'traitors'].includes(r.winner)) { endShown = true; celebrate('win'); }
}

async function walk(id) {
  if (walking) return;
  walking = id; const room = roomId; World.walk(id, 2500); draw();
  await new Promise(r => setTimeout(r, 2500));
  if (room !== roomId) return;
  try {
    const found = await rpc('enter_building', { p_room: room, p_building: id });
    if (found) { toast(`وجدت دليلاً في المكان (${found})`); celebrate('found'); }
    if (tab === 'city') { const now = await rpc('my_tasks', { p_room: room }); inTask = !!now?.puzzle; if (!inTask && !found) toast('لا مهمة لك هنا الآن'); }
  } catch (x) { toast(x.message); }
  walking = null; await refresh(); World.arrive(); draw();
}
World.onPick(id => { if (roomId && !walking) walk(id); });

// العدّاد الرئيسي: بأجزاء الثانية من الخادم، أو بالثواني إن لم يُشغَّل الملف 19 بعد
async function syncClock(room) {
  const args = { p_room: room }, t0 = performance.now();
  if (hasClock) try {
    const c = await rpc('clock_state', args), rtt = performance.now() - t0;
    if (room !== roomId || !c) return c;
    Clock.set('clock', c.left_ms, { run: c.running, rtt, exact: true });
    if (c.trial_ms == null) Clock.drop('trial'); else Clock.set('trial', c.trial_ms, { run: c.trial_running, rtt, exact: true, el: '#trialClock' });
    return c;
  } catch (x) { if (!/clock_state/.test(x.message)) throw x; hasClock = false; }
  const s = await rpc('time_left', args);
  return { seconds: s, rtt: performance.now() - t0 };
}

// كل ما تحتاجه شاشة المباراة من الخادم، بطلبات متزامنة
async function matchData({ room, me }) {
  const id = { p_room: room.id };
  if (room.status === 'ended') {
    const [results, catalog] = await Promise.all([rpc('match_results', id), rpc('achievements_list')]);
    return { results, catalog };
  }
  const playing = !me.is_observer && !me.eliminated;
  const mine = playing ? Promise.all([...['my_role', 'my_evidence', 'my_tasks', 'my_note', 'judge_status', 'my_alerts'].map(fn => rpc(fn, id)),
    S?.role === 'traitor' ? rpc('traitor_state', id) : null]) : null;
  const [matches, clock, trial, marks, analyses, own, obs, roles, watch] = await Promise.all([
    rows('matches', 'room_id', room.id), syncClock(room.id), rpc('trial_state', id), rows('marks', 'room_id', room.id),
    rpc('analyses', id).catch(() => null), mine,
    me.is_observer ? rpc('observer_view', id) : null, me.is_observer ? rpc('observer_roles', id) : null,
    !me.is_observer && me.eliminated && !me.kicked ? rpc('spectator_view', id) : null]);
  const out = { m: matches[0], trial, marks, analyses, obs, roles, watch, bag: [], t: null, role: null, secret: null, note: null, judge: null, alerts: null };
  if (own) {
    const [role, bag, t, note, judge, alerts, secret] = own;
    Object.assign(out, { role, bag, t, note: note ?? '', judge, alerts, secret: role === 'traitor' ? secret ?? await rpc('traitor_state', id) : null });
  } else out.bag = (obs ?? watch)?.evidence ?? [];
  if (room.id !== roomId) return out;
  timers(out, clock);
  return out;
}

// العدّادات تبدأ من لحظة وصول القيمة من الخادم، لا من لحظة الرسم
function timers({ m, trial, secret, analyses, t }, clock) {
  const run = !m.host_paused && !trial, rtt = clock?.rtt ?? 0;
  const put = (k, s, on_ = run, el) => s == null ? Clock.drop(k) : Clock.set(k, s * 1000, { run: on_, el });
  if (clock && 'seconds' in clock) {
    Clock.set('clock', clock.seconds * 1000, { run, rtt });
    put('trial', trial ? trial.seconds : null, !m.host_paused, '#trialClock');
  }
  put('mTime', secret?.mission?.seconds);
  put('impTime', secret?.imp_victim ? secret.imp_seconds : null);
  put('period', t ? Math.max(0, t.period_ends_at - t.elapsed) : null);
  for (const x of analyses?.list ?? []) put('an_' + x.id, x.done ? null : x.seconds);
}
Clock.zero(() => refresh());

function match(data) {
  const { room, players, me, host, kicks, events, m, trial, marks, analyses, obs, roles, watch, bag, t, role, note, secret, judge, alerts } = data;
  const name = u => players.find(p => p.user_id === u)?.display_name ?? 'لاعب';
  const playing = !me.is_observer && !me.eliminated;
  let head = '';
  if (me.is_observer) {
    head = `<div class="card"><h2>لوحة المنظّم</h2><p>القاضي: ${roles.length ? esc(name(roles[0].user_id)) : 'لا يوجد'}</p>
      <p class="muted">المحاكمات ${obs.trials.length}، الأحداث ${obs.events.length}. هوية الخونة لا تظهر لك.</p></div>`;
  } else if (me.eliminated) {
    const v = watch;
    head = `<div class="card"><h2>أنت مشاهد</h2><p class="muted">لا تتدخل ولا تخبر اللاعبين بأي معلومة.</p>
      ${v?.host ? '<p class="muted">أنت المضيف: لا تظهر لك الأدوار، ولا يمكنك الطرد.</p>' : ''}
      ${v ? `<p>${v.roles.filter(x => x.role !== 'citizen').map(x => `${roleName[x.role]}: ${esc(name(x.user_id))}`).join('. ')}</p>
      ${v.final_votes.length ? `<p class="muted">التصويت: ${v.final_votes.map(x => `${esc(name(x.user_id))} ${x.guilty ? 'يخرج' : 'يبقى'}`).join('، ')}</p>` : ''}` : ''}</div>`;
  } else {
    head = `<p class="muted">${m.training ? 'وضع التدريب' : 'دورك: <b>' + (roleName[role] ?? '') + '</b>'}</p>
      ${alerts?.impersonated ? '<div class="card alert"><p><b>أحدهم ينتحل شخصيتك الآن.</b> لا تخبر أحداً.</p></div>' : ''}`;
  }
  // العلامة الغامضة: تظهر 5 ثوانٍ ولا تحجب شيئاً
  const top = marks.reduce((a, x) => Math.max(a, x.id), 0);
  if (lastMark !== null && top > lastMark) { const el = $('mark'); el.classList.add('on'); clearTimeout(el._h); el._h = setTimeout(() => el.classList.remove('on'), 5000); celebrate('mark'); }
  lastMark = top;
  if (secret && secret.discovered > lastFound) toast(`اكتُشف أثر من آثارك (${secret.discovered})`);
  lastFound = secret?.discovered ?? lastFound;
  if (trial && trial.id !== trialOpen) { trialOpen = trial.id; inTask = false; tab = 'trial'; }

  const paused = m.host_paused, frozen = !!trial || paused;
  const left = Math.ceil((Clock.left('clock') ?? 0) / 1000);
  if (tab === 'bag') seenEv = bag.length;
  if (tab === 'trial' && !trial) tab = playing ? 'city' : 'players';
  if (tab === 'secret' && !secret) tab = 'city';
  if (!playing && tab === 'city') tab = me.is_observer ? 'bag' : 'players';
  chosenEv = new Set([...chosenEv].filter(x => bag.some(e => e.id === x)));
  const others = players.filter(p => p.user_id !== uid && !p.eliminated && !p.kicked && !p.is_observer);
  const tabs = [...(trial ? [['trial', 'medal', 'المحاكمة']] : []), ...(playing && !trial ? [['city', 'city', 'المدينة']] : []),
    ['bag', 'bag', playing ? 'الحقيبة' : 'الأدلة'], ['analysis', 'search', 'التحليل'], ['log', 'log', 'السجل'], ['players', 'people', 'اللاعبون'],
    ...(secret ? [['secret', 'mask', 'سري']] : [])];
  if (tab === 'city' && trial) tab = 'trial';

  const bagExtra = e => {
    if (!playing) return '';
    if (myTurn(trial)) return e.content?.place && !e.is_card ? `<div class="row"><button data-present="${e.id}">اعرض هذا الدليل</button></div>`
      : `${select('def_' + e.id, 'تدافع بها عن', players.filter(p => !p.eliminated && !p.is_observer && !p.kicked).map(p => option(p.user_id, p.display_name)).join(''))}<div class="row"><button data-card="${e.id}">اعرض البطاقة</button></div>`;
    if (!frozen && e.content?.place && role && !secret) return `<div class="row"><button data-choose="${e.id}" class="${chosenEv.has(e.id) ? 'primary' : ''}">${chosenEv.has(e.id) ? 'مختار للتحليل' : 'اختر للتحليل'}</button></div>`;
    return '';
  };
  let body = '';
  if (tab === 'trial') {
    const speaker = trial.phase === 'speeches' ? trial.speaker : trial.phase.startsWith('defense') ? trial.accused : null;
    World.set('court', { accused: trial.accused, speaker, players: players.filter(p => !p.kicked && !p.is_observer && (!p.eliminated || p.user_id === trial.accused)).map(p => ({ key: p.user_id, char: p.character_id, name: p.display_name })) });
    body = stage('قاعة المحاكمة') + trialView(trial, name, playing);
  }
  else if (tab === 'city') {
    if (paused) body = '<div class="card"><p>المهام متوقفة الآن. تعود حين يتحرك المؤقت.</p></div>';
    else if (inTask && t?.puzzle) { World.set('in:' + t.here, { char: me.character_id }); body = stage(bname(t.here)) + taskView(t); }
    else { World.set('city', { char: me.character_id, here: t?.here ?? null, task: t?.building ?? null }); body = stage('المدينة: اسحب للدوران واضغط اسم المبنى') + cityView(t, !secret); }
  }
  else if (tab === 'bag') body = `<div class="card"><h2>${me.is_observer ? 'أدلة اللاعبين' : playing ? 'حقيبتي' : 'كل الأدلة'} (${bag.length})</h2>
    ${chosenEv.size === 2 ? '<div class="row"><button class="primary" id="analyze">ابدأ التحليل الجماعي</button></div>' : ''}
    ${bag.map(e => evCard(e, e.owner && name(e.owner), bagExtra(e))).join('') || '<p class="muted">لا توجد أدلة بعد. حل الألغاز وزر المباني.</p>'}</div>`;
  else if (tab === 'analysis') body = analysisView(analyses, name, playing && !frozen);
  else if (tab === 'log') body = logView(events, name, playing ? note : null);
  else if (tab === 'secret') body = paused || trial ? '<div class="card"><p>المهام متوقفة الآن.</p></div>' : secretView(secret, others, t);
  else body = `<div class="card"><h2>اللاعبون</h2>${playerList(room, players, host && !me.eliminated)}</div>
    ${playing && !frozen ? `<div class="card"><h2>طلب محاكمة</h2><ul>${[...others].map(p => `<li><span class="name">${esc(p.display_name)}</span><button data-accuse="${p.user_id}">محاكمة</button>
      ${judge === 'ready' ? `<button class="danger" data-judge="${p.user_id}">حكم القاضي</button>` : ''}</li>`).join('')}</ul>
      ${judge ? `<p class="muted">${judge === 'ready' ? 'أنت القاضي: لك حكم واحد. إن أخطأت خرجت.' : 'استعملت حكمك.'}</p>` : ''}</div>` : ''}${kickList(kicks)}`;

  render(`<div class="card"><div class="clock ${left <= 300 ? 'low' : ''}" id="clock"></div>
      <p class="muted">${paused ? 'المباراة موقوفة' : trial ? 'المؤقت متوقف للمحاكمة' : left <= 300 ? 'بقي أقل من خمس دقائق' : ''}</p></div>${head}
    <nav class="tabs" style="grid-template-columns:repeat(${tabs.length},1fr)">${tabs.map(([k, ic, label]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${icon(ic)}<span>${label}</span>${k === 'bag' && playing && bag.length > seenEv ? '<i class="dot"></i>' : ''}</button>`).join('')}</nav>
    ${body}
    ${host ? `<div class="row"><button id="pause" class="primary">${paused ? 'استئناف' : 'إيقاف مؤقت'}</button></div>` : ''}
    <p class="muted">أبقِ هذه الصفحة ظاهرة: الغياب أكثر من 30 ثانية يخرجك من المباراة.</p>`, () => bindMatch(t, secret, paused), 'match');
  // العدّادات يكتبها Clock بعد الرسم، فلا تُعاد صفحة كاملة كل ثانية
  Clock.paint();
  const f = $('find'); if (f?.value) f.oninput();
}

function bindMatch(t, secret, paused) {
  const call = (fn, args) => rpc(fn, { p_room: roomId, ...args });
  const each = (attr, fn) => app.querySelectorAll(`[data-${attr}]`).forEach(b => b.onclick = act(() => fn(b.dataset[attr], b)));
  const now = (attr, fn) => app.querySelectorAll(`[data-${attr}]`).forEach(b => b.onclick = () => { fn(b.dataset[attr], b); draw(); });
  on('pause', () => call('pause_match', { p_pause: !paused })); bindKicks();
  now('tab', v => { tab = v; refresh(); });
  app.querySelectorAll('[data-b]').forEach(b => b.onclick = () => walk(b.dataset.b));
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => walk(b.dataset.go));
  now('log', v => { logKind = v; });
  now('pin', v => { pins.delete(+v) || pins.add(+v); });
  now('pick', (v, b) => { (picks[b.dataset.key] ??= []).push(+v); });
  now('clear', v => { picks[v] = []; });
  now('choose', v => { chosenEv.delete(v) || (chosenEv.size < 2 ? chosenEv.add(v) : toast('دليلان فقط')); });
  const find = $('find'); if (find) find.oninput = () => app.querySelectorAll('#events li').forEach(li => li.hidden = !li.textContent.includes(find.value));
  // المحاكمة
  on('yes', () => call('vote_request', { p_approve: true })); on('no', () => call('vote_request', { p_approve: false }));
  on('talk', () => call('speak', { p_done: false })); on('doneTalk', () => call('speak', { p_done: true }));
  on('skip', () => call('skip_deliberation'));
  on('guilty', () => call('vote_final', { p_guilty: true })); on('innocent', () => call('vote_final', { p_guilty: false }));
  on('shareBtn', async () => { const body = $('share').value.trim(); if (!body) return; await call('share_note', { p_body: body }); $('share').value = ''; });
  each('present', v => call('present_evidence', { p_evidence: v }));
  each('card', v => call('present_card', { p_evidence: v, p_defend: $('def_' + v).value }));
  each('accuse', async v => { if (confirm('طلب محاكمة هذا اللاعب؟')) { await call('request_trial', { p_accused: v }); tab = 'trial'; } });
  each('judge', async v => { if (confirm('حكم القاضي مرة واحدة: إن أخطأت خرجت أنت. تأكيد؟')) await call('judge_pick', { p_target: v }); });
  // الدفتر والتحليل
  if ($('notef')) $('notef').onsubmit = act(async () => { await call('save_note', { p_body: $('note').value }); $('note').defaultValue = $('note').value; toast('حُفظ'); });
  on('analyze', async () => { const [a, b] = [...chosenEv]; await call('start_analysis', { p_first: a, p_second: b }); chosenEv.clear(); tab = 'analysis'; });
  each('join', v => call('join_analysis', { p_analysis: v }));
  each('again', v => call('reanalyze', { p_analysis: v }));
  each('tamper', (v, b) => call('tamper_analysis', { p_analysis: b.dataset.id, p_action: v }));
  on('search', async () => { const hit = await call('investigate'); toast(hit ? 'وجدت أثراً. أُضيف دليل إلى حقيبتك' : 'لم تجد شيئاً هنا'); if (hit) celebrate('found'); });
  // الخائن
  on('pickB', () => call('choose_mission_building', { p_building: $('mb').value }));
  on('plant', async () => { await call('plant_fake', { p_building: $('pfb').value, p_target: $('pfw').value }); toast('زُرع الدليل'); });
  on('hide', () => call('hide_trace', { p_building: $('hb').value }));
  on('imp', () => call('impersonate', { p_victim: $('iv').value }));

  const f = $('puzzle'); if (!f) return;
  const key = f.dataset.id;
  on('toCity', () => { inTask = false; draw(); });
  on('hint', () => call('use_hint'));
  f.onsubmit = act(async () => {
    const answer = answerOf(key), kind = f.closest('[data-secret]')?.dataset.secret;
    const ok = kind === 'mission' ? await call('submit_mission', { p_answer: answer }) : kind === 'final' ? await call('submit_final', { p_answer: answer })
      : await call('submit_puzzle', { p_puzzle: key, p_answer: answer });
    clearAnswer(key);
    if (!ok) return toast('جواب غير صحيح. حاول مرة أخرى');
    if (!kind) inTask = false;
    celebrate('solved');
    toast(kind === 'mission' ? 'تمت المهمة. وصلتك بطاقة' : kind === 'final' ? 'تمت المرحلة' : 'أحسنت. أُضيف دليل إلى حقيبتك');
  });
}
