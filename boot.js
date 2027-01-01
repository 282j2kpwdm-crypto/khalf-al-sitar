'use strict';
$('sky').innerHTML = skyline();
$('splash').innerHTML = `<div>${logo()}<h1>خلف الستار</h1><i></i></div>`;
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
(async () => {
  try {
    if (!window.sb || !sb.auth) return authScreen();
    const { data } = await sb.auth.getSession();
    if (!data.session) return authScreen();
    uid = data.session.user.id;
    const saved = store.get();
    if (saved && (await rows('rooms', 'id', saved)).length) return enter(saved);
    await afterAuth();
  } catch (x) {
    toast(x.message);
    authScreen();
  }
})().finally(() => setTimeout(() => $('splash').classList.add('gone'), 700));
