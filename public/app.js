// הקלפים · האתר. בלי שרת ובלי חשבונות: הכול רץ ונשמר על המכשיר.
(function () {
  'use strict';
  const K = window.KLAFIM;
  const decks = K.parseAll(window.KLAFIM_RAW);
  const TOTAL = [1, 2, 3, 4].reduce((n, l) => n + decks[l].length, 0);
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // אחסון על המכשיר. בדפדפן שחוסם אחסון (גלישה פרטית, למשל) המשחק עובד, רק בלי לזכור
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* בלי אחסון */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* בלי אחסון */ } },
    json(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
  };

  const S = { view: LS.get('klf_ok', '') === '1' ? 'home' : 'gate', g: null, card: null, err: '' };
  let timer = null, wake = null, toastT = null, audio = null;

  const LOGO = '<svg class="logo" viewBox="0 0 96 96" aria-hidden="true" focusable="false"><rect x="14" y="20" width="44" height="60" rx="9" transform="rotate(-12 36 50)" fill="#3a1d42" stroke="#c77dff" stroke-width="2.5"/><rect x="36" y="16" width="44" height="60" rx="9" transform="rotate(9 58 46)" fill="#fff7ef"/><path d="M58 60c-9-6.5-13-11-13-16.5a6.8 6.8 0 0 1 13-2.8a6.8 6.8 0 0 1 13 2.8c0 5.5-4 10-13 16.5z" transform="rotate(9 58 46)" fill="#ff5a4d"/></svg>';

  function toast(msg) {
    toastEl.textContent = '';
    clearTimeout(toastT);
    setTimeout(() => { toastEl.textContent = msg; toastEl.classList.add('on'); }, 30);
    toastT = setTimeout(() => { toastEl.classList.remove('on'); }, 3200);
  }

  // הורדת האפליקציה: התגים הרשמיים של אפל ושל גוגל, בלי שום שינוי בקבצים (שמורים אצלנו, בלי טעינה מאתרים אחרים).
  // באייפון ובאייפד רק App Store, באנדרואיד רק Google Play, ובמחשב שניהם. לפי הכללים של אפל, App Store ראשון בשורה.
  // GP_LIVE: גוגל אישרה ופרסמה ב-10.12.2026. אם האפליקציה תרד מ-Google Play, מכבים כאן.
  const STORE_IOS = 'https://apps.apple.com/il/app/id6842601387';
  const STORE_ANDROID = 'https://play.google.com/store/apps/details?id=com.roikodev.klafim';
  const GP_LIVE = true;
  const PLAT = (() => {
    const ua = navigator.userAgent || '';
    if (/android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
    return '';
  })();
  function stores() {
    const ios = PLAT !== 'android';
    const gp = GP_LIVE && PLAT !== 'ios';
    if (!ios && !gp) return '';
    return `<section class="stores" aria-labelledby="stores-h"><h2 id="stores-h" class="stores-h">גם באפליקציה</h2><div class="stores-row">${ios ? `<a class="store" href="${STORE_IOS}" target="_blank" rel="noopener" data-fid="store-ios"><img src="/icons/badge-app-store-he.svg" alt="להורדה ב-App Store" width="139" height="48"><span class="sr"> (נפתח בלשונית חדשה)</span></a>` : ''}${gp ? `<a class="store" href="${STORE_ANDROID}" target="_blank" rel="noopener" data-fid="store-android"><img class="gp" src="/icons/badge-google-play-he.png" alt="כעת ב-Google Play" width="185" height="71"><span class="sr"> (נפתח בלשונית חדשה)</span></a>` : ''}</div></section>`;
  }

  // ---------- מסכים ----------
  function vGate() {
    return `<main class="gate">
      ${LOGO}
      <h1 tabindex="-1">הקלפים</h1>
      <p class="lead">משחק קלפים זוגי, עם תוכן נועז למבוגרים.</p>
      <p class="age">הכניסה מגיל 18 ומעלה בלבד.</p>
      <button class="btn primary" data-act="enter">אנחנו מעל 18, נכנסים</button>
      <a class="btn ghost" href="https://www.google.com/" rel="noopener">יציאה</a>
      <p class="consent">בכניסה מסכימים ל<a href="/terms.html">תנאי השימוש</a> ול<a href="/privacy.html">מדיניות הפרטיות</a>.</p>
      ${stores()}
    </main>`;
  }

  function vHome() {
    const names = LS.json('klf_names', ['', '']);
    const mode = Number(LS.get('klf_mode', '0')) || 0;
    const saved = K.restore(LS.json('klf_game', null), decks);
    const fresh = LS.get('klf_new', '') === '1';
    const who = (v, name, desc) => `<label class="lv who"><input type="radio" name="who" value="${v}"${fresh === (v === 1) ? ' checked' : ''}><span class="lv-t"><b>${name}</b><small>${desc}</small></span></label>`;
    const opt = (m, emoji, name, desc, tag) => `<label class="lv lv${m}"><input type="radio" name="mode" value="${m}"${mode === m ? ' checked' : ''}><span class="lv-e" aria-hidden="true">${emoji}</span><span class="lv-t"><b>${name}${tag ? ` <i>${tag}</i>` : ''}</b><small>${desc}</small></span></label>`;
    return `<main class="home">
      <header class="top">${LOGO}<h1 tabindex="-1">הקלפים</h1><p class="sub">משחק קלפים זוגי. נועז בדיוק כמה שתבחרו.</p></header>
      ${saved ? `<button class="btn primary" data-act="resume">ממשיכים מאיפה שעצרנו</button>` : ''}
      <form class="panel" data-form="start" novalidate>
        <fieldset class="names"><legend>מי משחק?</legend>
          <div class="pair">
            <label class="sr" for="n1">שם ראשון</label><input id="n1" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="next" placeholder="שם ראשון" value="${esc(names[0] || '')}">
            <span class="amp" aria-hidden="true">+</span>
            <label class="sr" for="n2">שם שני</label><input id="n2" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="done" placeholder="שם שני" value="${esc(names[1] || '')}">
          </div>
          <p class="err" id="err" role="alert">${esc(S.err)}</p>
        </fieldset>
        <fieldset class="seg"><legend>מה אתם?</legend>
          ${who(0, 'כבר זוג', 'מכירים היטב')}${who(1, 'רק הכרנו', 'דייטים ראשונים')}
        </fieldset>
        <fieldset class="levels"><legend>איפה מתחילים?</legend>
          ${opt(0, '🎢', 'מסע מלא', 'מתחילים רגוע, ומתחממים מרמה לרמה', 'מומלץ')}
          ${[1, 2, 3, 4].map((l) => opt(l, K.LEVELS[l].emoji, K.LEVELS[l].name, K.LEVELS[l].desc, '')).join('')}
        </fieldset>
        <button class="btn ${saved ? 'ghost' : 'primary'}" type="submit" data-act="start">${saved ? 'משחק חדש' : 'מתחילים'}</button>
      </form>
      <div class="row"><button class="btn small" data-act="howto">איך משחקים</button><button class="btn small" data-act="share">שיתוף</button></div>
      ${stores()}
      <p class="stat">${TOTAL} קלפים · 4 רמות · הכול נשאר על המכשיר שלכם</p>
      <footer class="legal"><p><a href="/sheelot-lezugot.html">שאלות לזוגות</a> · <a href="/sheelot-ledate-rishon.html">שאלות לדייט ראשון</a> · <a href="/mesimot-lezugot.html">משימות לזוגות</a></p><p><a href="/privacy.html">מדיניות פרטיות</a> · <a href="/terms.html">תנאי שימוש</a> · <a href="/accessibility.html">הצהרת נגישות</a></p><p>פיתוח - <a href="https://roikodev.com" rel="noopener">roikodev.com</a></p></footer>
    </main>`;
  }

  function vGame() {
    return `<main class="game">
      <header class="bar">
        <button class="icon" data-act="home" aria-label="חזרה למסך הראשי">✕</button>
        <div class="chips" role="group" aria-label="רמת החום">${[1, 2, 3, 4].map((l) => `<button class="chip lv${l}" data-act="level" data-v="${l}" aria-pressed="false"><span aria-hidden="true">${K.LEVELS[l].emoji}</span><span class="chip-n">${K.LEVELS[l].name}</span></button>`).join('')}</div>
        <button class="icon" data-act="howto" aria-label="איך משחקים">?</button>
      </header>
      <h1 class="sr" tabindex="-1">הקלפים: משחק</h1>
      <div class="stage" aria-live="polite" aria-atomic="true">
        <p class="turn" id="turn"></p>
        <article class="card" id="card"></article>
      </div>
      <div class="tslot" id="tslot"></div>
      <div class="actions">
        <button class="btn ghost" data-act="skip">דילוג</button>
        <button class="btn primary" data-act="next" id="next">הקלף הבא</button>
      </div>
      <p class="hint">משחקים רק מה שנעים לשניכם. כל קלף אפשר לדלג.</p>
    </main>`;
  }

  // מעדכן את הקלף במקום, בלי לבנות את המסך מחדש, כדי שקורא מסך יקריא רק את הקלף החדש
  function paintCard(anim) {
    const c = S.card, g = S.g;
    if (!c) return;
    stopTimer();
    const main = app.querySelector('.game');
    main.className = 'game lv' + g.level;
    app.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === g.level)));
    document.getElementById('turn').innerHTML = c.type === 't' ? 'קלף לשניכם' : `התור של <b>${esc(c.name)}</b>`;
    const el = document.getElementById('card');
    el.className = 'card t-' + c.type;
    el.dataset.id = c.id;
    const where = `${K.LEVELS[g.level].emoji} ${K.LEVELS[g.level].name}` + (g.mode === 0 && g.level < 4 ? ` · קלף ${Math.min(g.n, K.STEP)} מתוך ${K.STEP}` : '');
    el.innerHTML = `<span class="tag">${K.TYPES[c.type]}</span><p class="ctext"><span>${esc(c.raw).split('{b}').join(`<b>${esc(c.partner)}</b>`)}</span></p><span class="cnum">${where}</span>`;
    document.getElementById('tslot').innerHTML = c.secs ? `<button class="timer" data-act="timer"><span aria-hidden="true">⏱</span> <span id="tlabel">${secLabel(c.secs)}</span></button>` : '';
    if (anim && !matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
  }
  const secLabel = (s) => (s === 60 ? 'דקה' : s === 120 ? 'שתי דקות' : s + ' שניות') + ' · להפעיל';

  function render() {
    stopTimer();
    document.querySelectorAll('dialog').forEach((d) => d.remove());
    app.innerHTML = S.view === 'gate' ? vGate() : S.view === 'home' ? vHome() : vGame();
    document.body.className = 'v-' + S.view;
    if (S.view === 'game') paintCard(false);
    const h = app.querySelector('h1');
    if (h) h.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  // ---------- משחק ----------
  function saveGame() { if (S.g) LS.set('klf_game', JSON.stringify(S.g)); }
  function markSeen(c) {
    const seen = LS.json('klf_seen', {});
    if (S.g.reshuffled) seen[S.g.reshuffled] = []; // החפיסה של הרמה נגמרה והתערבבה מחדש
    const list = seen[c.level] = seen[c.level] || [];
    if (!list.includes(c.id)) list.push(c.id);
    LS.set('klf_seen', JSON.stringify(seen));
  }
  function show(c, anim) {
    S.card = c;
    markSeen(c);
    saveGame();
    paintCard(anim);
    if (S.g.up) toast(`עולים רמה: ${K.LEVELS[S.g.up].emoji} ${K.LEVELS[S.g.up].name}`);
  }
  function startGame() {
    const n1 = document.getElementById('n1').value.trim().slice(0, 14), n2 = document.getElementById('n2').value.trim().slice(0, 14);
    const mode = Number((app.querySelector('input[name="mode"]:checked') || {}).value) || 0;
    const fresh = (app.querySelector('input[name="who"]:checked') || {}).value === '1';
    LS.set('klf_names', JSON.stringify([n1, n2])); LS.set('klf_mode', String(mode)); LS.set('klf_new', fresh ? '1' : '0');
    if (!n1 || !n2) {
      S.err = 'כותבים שני שמות, כדי שהקלפים ידעו למי לפנות.';
      document.getElementById('err').textContent = S.err;
      document.getElementById(n1 ? 'n2' : 'n1').focus();
      return;
    }
    S.err = '';
    S.g = K.newGame({ names: [n1, n2], mode, fresh, seen: LS.json('klf_seen', {}) }, decks, Math.random);
    enterGame(K.next(S.g, decks, Math.random));
  }
  function enterGame(card) {
    S.view = 'game'; S.card = card;
    try { history.pushState({ klf: 'game' }, ''); } catch (e) { /* בלי היסטוריה */ }
    render();
    markSeen(card); saveGame();
    keepAwake();
  }
  function goHome() { S.view = 'home'; releaseWake(); render(); }

  // ---------- טיימר ----------
  function beep() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.22, 0.44].forEach((t) => {
        const o = audio.createOscillator(), gn = audio.createGain();
        o.frequency.value = 880; o.connect(gn); gn.connect(audio.destination);
        gn.gain.setValueAtTime(0.0001, audio.currentTime + t); gn.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + t + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.16);
        o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.18);
      });
    } catch (e) { /* בלי צליל */ }
  }
  function stopTimer() { if (timer) { clearInterval(timer.iv); timer = null; } }
  function toggleTimer() {
    const btn = app.querySelector('.timer'), label = document.getElementById('tlabel');
    if (!btn || !S.card) return;
    if (timer) { stopTimer(); btn.classList.remove('run', 'done'); label.textContent = secLabel(S.card.secs); return; }
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { /* בלי צליל */ }
    const end = Date.now() + S.card.secs * 1000;
    btn.classList.remove('done'); btn.classList.add('run');
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      label.textContent = left > 0 ? `${left} · לעצור` : 'הזמן נגמר';
      if (left <= 0) {
        stopTimer(); btn.classList.remove('run'); btn.classList.add('done');
        if (navigator.vibrate) navigator.vibrate([180, 90, 180]);
        beep(); toast('הזמן נגמר');
      }
    };
    timer = { iv: setInterval(tick, 250) };
    tick();
  }

  // המסך נשאר דולק בזמן המשחק (אם הדפדפן תומך)
  function keepAwake() { try { if (navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then((w) => { wake = w; w.addEventListener('release', () => { wake = null; }); }).catch(() => {}); } catch (e) { /* לא נתמך */ } }
  function releaseWake() { try { if (wake) wake.release(); } catch (e) { /* לא נתמך */ } wake = null; }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.view === 'game') keepAwake(); });

  // ---------- הוראות ----------
  function howto(opener) {
    const d = document.createElement('dialog');
    d.className = 'sheet';
    d.setAttribute('aria-labelledby', 'how-t');
    d.innerHTML = `<div class="sh"><h2 id="how-t">איך משחקים</h2><button class="icon" data-act="close" aria-label="סגירה">✕</button></div>
      <ol class="how">
        <li>יושבים קרוב. בכל תור אחד מכם פותח קלף.</li>
        <li><b>שאלה</b>: עונים בכנות. <b>וידוי</b>: מספרים משהו מהעבר, בלי להתחמק. <b>משימה</b>: מבצעים. <b>ביחד</b>: קלף לשניכם. <b>צחוקים</b>: בשביל לשחרר.</li>
        <li>רק הכרתם? בוחרים "רק הכרנו" במסך הראשי, והקלפים לא יניחו שיש לכם עבר משותף.</li>
        <li>קלף עם שעון? לוחצים על השעון, והוא סופר בשבילכם.</li>
        <li>לא מתאים עכשיו? לוחצים "דילוג". בלי הסברים ובלי פרצופים.</li>
        <li>ארבע רמות חום: ✨ ניצוץ, 🌶️ חום, 🔥 אש, 😈 בלי בלמים. ב"מסע מלא" עולים רמה כל ${K.STEP} קלפים, ותמיד אפשר לעבור רמה בכפתורים שלמעלה.</li>
        <li>משחקים רק מה שנעים לשניכם. עוצרים מתי שרוצים, והמשחק זוכר איפה הייתם.</li>
      </ol>
      <button class="btn primary" data-act="close">הבנו, ממשיכים</button>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => { d.remove(); if (opener && document.contains(opener)) opener.focus(); });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }

  function share() {
    const data = { title: 'הקלפים', text: 'הקלפים: משחק קלפים זוגי, נועז בדיוק כמה שתבחרו', url: location.origin + '/' };
    if (navigator.share) navigator.share(data).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(data.url).then(() => toast('הקישור הועתק'), () => toast(data.url));
    else toast(data.url);
  }

  // ---------- אירועים ----------
  const ACT = {
    enter() { LS.set('klf_ok', '1'); S.view = 'home'; render(); },
    start() { startGame(); },
    resume() {
      const g = K.restore(LS.json('klf_game', null), decks);
      if (!g) { LS.del('klf_game'); return render(); }
      S.g = g; enterGame(K.view(g, decks));
    },
    next() { show(K.next(S.g, decks, Math.random), true); },
    skip() { show(K.skip(S.g, decks, Math.random), true); },
    level(el) {
      const l = Number(el.dataset.v);
      if (l === S.g.level) return;
      show(K.setLevel(S.g, l, decks, Math.random), true);
      toast(`עברתם לרמה: ${K.LEVELS[l].emoji} ${K.LEVELS[l].name}`);
    },
    timer() { toggleTimer(); },
    home() { if (history.state && history.state.klf === 'game') history.back(); else goHome(); },
    howto(el) { howto(el); },
    share() { share(); },
    close(el) { const d = el.closest('dialog'); if (d && d.close) d.close(); else if (d) d.remove(); },
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.getAttribute('type') === 'submit') return; // כפתור השליחה של הטופס מטופל באירוע submit
    e.preventDefault();
    if (ACT[el.dataset.act]) ACT[el.dataset.act](el);
  });
  document.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.dataset.form === 'start') startGame(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'n1') { e.preventDefault(); document.getElementById('n2').focus(); } });
  window.addEventListener('popstate', () => { if (S.view === 'game') goHome(); });

  // טעינה מחדש באמצע משחק מחזירה למסך הראשי: מנקים את סימון ה"משחק" מההיסטוריה, כדי ש"חזרה" לא תדרוש לחיצה מיותרת
  try { if (history.state && history.state.klf) history.replaceState(null, ''); } catch (e) { /* בלי היסטוריה */ }
  render();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
