// בדיקות קצה לקצה בדפדפן אמיתי (Chromium דרך Playwright) + בדיקת נגישות אוטומטית (axe).
// שימוש: node test/e2e.js   (משתני סביבה: PLAYWRIGHT=נתיב לחבילה, AXE=נתיב ל-axe.min.js)
// בדיקה מול האתר החי: BASE=https://klafim.roikodev.com node test/e2e.js
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const { start } = require('../tools/serve.js');
const AXE = process.env.AXE && fs.existsSync(process.env.AXE) ? fs.readFileSync(process.env.AXE, 'utf8') : null;
const PUB = path.join(__dirname, '..', 'public');

let pass = 0; const fails = [];
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('V ' + name); } else { fails.push(name); console.log('X ' + name + (extra ? ' · ' + extra : '')); } };

(async () => {
  const LIVE = (process.env.BASE || '').replace(/\/$/, '');
  const srv = LIVE ? { close() {} } : await start(0); const base = LIVE || 'http://127.0.0.1:' + srv.address().port;
  const PROXY = LIVE && (process.env.HTTPS_PROXY || process.env.https_proxy);
  const browser = await chromium.launch(PROXY ? { proxy: { server: PROXY } } : {});
  if (LIVE) console.log('בודק את האתר החי: ' + base);
  const problems = [], outside = [];
  const open = async (opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 780 }, locale: 'he-IL' }, opts || {}));
    const p = await ctx.newPage();
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
    p.on('pageerror', (e) => problems.push(String(e)));
    p.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) outside.push(r.url()); });
    return { ctx, p };
  };
  const axe = async (p, name) => {
    if (!AXE) return;
    await p.evaluate(AXE);
    const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }));
    ok('נגישות (axe): ' + name, r.violations.length === 0, r.violations.map((v) => v.id + ' [' + v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ') + ']').join('; '));
  };
  const cardText = (p) => p.locator('.ctext').innerText();
  const cardLevel = (p) => p.locator('.cnum').innerText();
  const enterHome = async (p) => { await p.goto(base + '/'); await p.click('[data-act=enter]'); await p.waitForSelector('.home'); };
  const startGame = async (p, a, b, mode) => {
    await p.fill('#n1', a); await p.fill('#n2', b);
    await p.check(`input[name=mode][value="${mode}"]`);
    await p.click('button[type=submit]'); await p.waitForSelector('.card .ctext');
  };

  // ---------- שער גיל ----------
  let { ctx, p } = await open();
  const res = await p.goto(base + '/');
  ok('העמוד נטען עם מדיניות אבטחת תוכן (CSP) בלי קוד מוטמע', /script-src 'self'/.test(res.headers()['content-security-policy'] || ''));
  ok('נפתחים בשער גיל, בלי גישה למשחק', (await p.locator('.gate h1').innerText()) === 'הקלפים' && !(await p.$('.home')) && (await p.locator('.gate').innerText()).includes('18'));
  ok('המיקוד בכותרת כשהעמוד נפתח', await p.evaluate(() => document.activeElement.tagName === 'H1'));
  await axe(p, 'שער גיל');
  await p.keyboard.press('Tab');
  ok('מקלדת: Tab מגיע לכפתור הכניסה', await p.evaluate(() => document.activeElement.dataset.act === 'enter'));
  await p.keyboard.press('Enter'); await p.waitForSelector('.home');
  ok('אחרי אישור גיל מגיעים למסך הראשי', await p.locator('.home h1').innerText() === 'הקלפים');
  await p.reload(); await p.waitForSelector('#app main');
  ok('אישור הגיל נזכר אחרי טעינה מחדש', !!(await p.$('.home')));
  await axe(p, 'מסך ראשי');

  // ---------- תגי החנויות ----------
  const storeInfo = (pg) => pg.evaluate(() => Array.from(document.querySelectorAll('.store')).map((a) => { const i = a.querySelector('img'); const r = i.getBoundingClientRect(); return { fid: a.dataset.fid, href: a.href, target: a.target, rel: a.rel, alt: i.alt, loaded: i.complete && i.naturalWidth > 0, h: r.height, w: r.width }; }));
  await p.waitForFunction(() => Array.from(document.querySelectorAll('.store img')).every((i) => i.complete && i.naturalWidth > 0));
  const stHome = await storeInfo(p);
  ok('מסך ראשי במחשב: שני התגים, App Store ראשון', stHome.length === 2 && stHome[0].fid === 'store-ios' && stHome[1].fid === 'store-android', JSON.stringify(stHome));
  const gp = stHome[1] || {};
  ok('התג של Google Play: הקישור לאפליקציה, נפתח בלשונית חדשה, טקסט חלופי, התג עצמו בגובה 48', gp.href === 'https://play.google.com/store/apps/details?id=com.roikodev.klafim' && gp.target === '_blank' && /noopener/.test(gp.rel) && gp.alt === 'כעת ב-Google Play' && gp.loaded && Math.abs(gp.h - 71.43) < 0.8 && (await p.evaluate(() => Math.round(document.querySelector('[data-fid=store-android]').getBoundingClientRect().height))) <= 49, JSON.stringify(gp));
  ok('התג של App Store: הקישור לאפליקציה, נפתח בלשונית חדשה, טקסט חלופי, בגובה 48', stHome[0] && stHome[0].href === 'https://apps.apple.com/il/app/id6842601387' && stHome[0].target === '_blank' && /noopener/.test(stHome[0].rel) && stHome[0].alt === 'להורדה ב-App Store' && stHome[0].loaded && Math.abs(stHome[0].h - 48) < 0.6, JSON.stringify(stHome[0]));
  ok('התגים לא חורגים מרוחב המסך', stHome[0] && (await p.evaluate(() => Array.from(document.querySelectorAll('.store')).every((a) => { const r = a.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }))));
  for (const [who, ua, want] of [
    ['אייפון', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', ['store-ios']],
    ['אנדרואיד', 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', ['store-android']],
  ]) {
    const o = await open({ userAgent: ua });
    await o.p.goto(base + '/'); await o.p.waitForSelector('.gate');
    const g = (await storeInfo(o.p)).map((x) => x.fid);
    await o.p.click('[data-act=enter]'); await o.p.waitForSelector('.home');
    const h = (await storeInfo(o.p)).map((x) => x.fid);
    ok(who + ': תגים בשער ובמסך הראשי ' + JSON.stringify(want), JSON.stringify(g) === JSON.stringify(want) && JSON.stringify(h) === JSON.stringify(want), JSON.stringify([g, h]));
    if (!want.length) ok(who + ': בלי תגים אין גם כותרת "גם באפליקציה"', !(await o.p.$('.stores')));
    await o.ctx.close();
  }

  // ---------- שמות ----------
  await p.click('button[type=submit]');
  ok('בלי שמות: הודעת שגיאה, המיקוד בשדה הראשון, ולא מתחיל משחק', (await p.locator('#err').innerText()).includes('שני שמות') && await p.evaluate(() => document.activeElement.id === 'n1') && !(await p.$('.game')));
  await p.fill('#n1', 'נועה'); await p.click('button[type=submit]');
  ok('שם אחד בלבד: המיקוד עובר לשדה החסר', await p.evaluate(() => document.activeElement.id === 'n2') && !(await p.$('.game')));
  await axe(p, 'מסך ראשי עם שגיאה');
  await p.fill('#n1', ''); await p.focus('#n1'); await p.keyboard.type('נועה'); await p.keyboard.press('Enter');
  ok('מקלדת: Enter בשם הראשון עובר לשם השני', await p.evaluate(() => document.activeElement.id === 'n2'));
  await p.keyboard.type('איתי'); await p.keyboard.press('Enter'); await p.waitForSelector('.card .ctext');
  ok('מקלדת: Enter בשם השני מתחיל משחק', !!(await p.$('.game')));

  // ---------- מסע מלא ----------
  ok('במסע מלא רואים כמה קלפים נשארו עד הרמה הבאה', (await cardLevel(p)).includes('קלף 1 מתוך 12'));
  ok('מסע מלא מתחיל ברמה 1 (ניצוץ), והכפתור שלה מסומן', (await cardLevel(p)).includes('ניצוץ') && (await p.locator('.chip.lv1').getAttribute('aria-pressed')) === 'true');
  await axe(p, 'מסך המשחק');
  const seenTexts = new Set([await cardText(p)]); let repeats = 0, turnsOk = true, prevTurn = await p.locator('#turn').innerText(), prevType = await p.locator('.tag').innerText();
  let lvAt13 = '';
  for (let i = 2; i <= 40; i++) {
    await p.click('[data-act=next]');
    const t = await cardText(p), turn = await p.locator('#turn').innerText(), type = await p.locator('.tag').innerText();
    if (seenTexts.has(t)) repeats++; seenTexts.add(t);
    // התור מתחלף בכל קלף אישי. קלף "ביחד" הוא של שניהם ולא "אוכל" תור.
    if (type !== 'ביחד' && prevType !== 'ביחד' && prevTurn !== 'קלף לשניכם' && turn === prevTurn) turnsOk = false;
    if (type === 'ביחד' && turn !== 'קלף לשניכם') turnsOk = false;
    if (i === 13) lvAt13 = await cardLevel(p);
    prevTurn = turn; prevType = type;
  }
  ok('40 קלפים ברצף בלי אף קלף חוזר', repeats === 0, 'חזרות: ' + repeats);
  ok('התור מתחלף בין השניים, וקלף "ביחד" מסומן לשניהם', turnsOk);
  ok('מסע מלא: אחרי 12 קלפים עולים לרמה 2, ואחרי 36 לרמה 4', lvAt13.includes('חום') && (await cardLevel(p)).includes('בלי בלמים') && (await p.locator('.chip.lv4').getAttribute('aria-pressed')) === 'true');
  ok('שם בן הזוג מופיע בתוך הקלפים, ואין סוגריים מסולסלים שנשארו', [...seenTexts].some((t) => /נועה|איתי/.test(t)) && ![...seenTexts].some((t) => /[{}]/.test(t)));

  // ---------- דילוג, רמות ----------
  const beforeSkipTurn = await p.locator('#turn').innerText(), beforeSkip = await cardText(p);
  await p.click('[data-act=skip]');
  const afterSkipTurn = await p.locator('#turn').innerText();
  ok('דילוג: קלף אחר, והתור נשאר אצל אותו שחקן', (await cardText(p)) !== beforeSkip && (afterSkipTurn === beforeSkipTurn || afterSkipTurn === 'קלף לשניכם' || beforeSkipTurn === 'קלף לשניכם'));
  await p.click('.chip.lv2');
  ok('מעבר רמה בכפתור: הקלף מתחלף לרמה שנבחרה, עם הודעה', (await cardLevel(p)).includes('חום') && (await p.locator('.chip.lv2').getAttribute('aria-pressed')) === 'true' && (await p.locator('.chip.lv4').getAttribute('aria-pressed')) === 'false');
  await p.waitForFunction(() => document.getElementById('toast').textContent.includes('חום'));
  ok('ההודעה מוקראת לקורא מסך (role=status)', (await p.locator('#toast').getAttribute('role')) === 'status');

  // ---------- הוראות ----------
  await p.click('.bar [data-act=howto]'); await p.waitForSelector('dialog[open]');
  await axe(p, 'חלון ההוראות');
  await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('dialog'));
  ok('חלון ההוראות נסגר ב-Esc והמיקוד חוזר לכפתור שפתח אותו', await p.evaluate(() => document.activeElement.dataset.act === 'howto'));

  // ---------- שמירה והמשך ----------
  const saved = await cardText(p), savedTurn = await p.locator('#turn').innerText();
  await p.reload(); await p.waitForSelector('.home');
  ok('אחרי טעינה מחדש מוצע להמשיך את המשחק', await p.locator('[data-act=resume]').isVisible());
  ok('טעינה מחדש באמצע משחק לא משאירה סימון "משחק" בהיסטוריה', await p.evaluate(() => !history.state));
  await axe(p, 'מסך ראשי עם משחק שמור');
  await p.click('[data-act=resume]'); await p.waitForSelector('.card .ctext');
  ok('ההמשך מחזיר בדיוק את אותו קלף ואותו תור', (await cardText(p)) === saved && (await p.locator('#turn').innerText()) === savedTurn);
  await p.goBack(); await p.waitForSelector('.home');
  ok('כפתור "חזרה" של הטלפון מחזיר למסך הראשי, לא יוצא מהאתר', !!(await p.$('.home')));
  ok('השמות נשמרים למשחק הבא', (await p.inputValue('#n1')) === 'נועה' && (await p.inputValue('#n2')) === 'איתי');
  await p.click('[data-act=resume]'); await p.waitForSelector('.card'); await p.click('[data-act=home]'); await p.waitForSelector('.home');
  ok('כפתור ✕ מחזיר למסך הראשי', !!(await p.$('.home')));
  await ctx.close();

  // ---------- רמה קבועה + שעון ----------
  ({ ctx, p } = await open());
  await p.clock.install();
  await enterHome(p); await startGame(p, 'דנה', 'יובל', 3);
  let allL3 = true, timed = false;
  for (let i = 0; i < 40; i++) {
    if (!(await cardLevel(p)).includes('אש')) allL3 = false;
    if (await p.$('.timer')) { timed = true; break; }
    await p.click('[data-act=next]');
  }
  ok('רמה קבועה: כל הקלפים מהרמה שנבחרה, בלי עלייה אוטומטית', allL3 && !(await cardLevel(p)).includes('מתוך'));
  ok('יש קלפים עם שעון', timed);
  if (timed) {
    const before = await p.locator('#tlabel').innerText();
    await p.click('.timer'); await p.clock.runFor(2100);
    const running = await p.locator('#tlabel').innerText();
    ok('השעון מתחיל רק בלחיצה וסופר לאחור', before.includes('להפעיל') && /^\d+ · לעצור$/.test(running), before + ' -> ' + running);
    await p.click('.timer');
    ok('לחיצה נוספת עוצרת ומאפסת את השעון', (await p.locator('#tlabel').innerText()) === before);
    await p.click('.timer'); await p.clock.runFor(125000);
    ok('בסוף הזמן כתוב "הזמן נגמר"', (await p.locator('#tlabel').innerText()) === 'הזמן נגמר' && (await p.locator('.timer').getAttribute('class')).includes('done'));
    await p.click('[data-act=next]'); await p.clock.runFor(3000);
    ok('מעבר לקלף הבא מנקה את השעון הקודם', !(await p.$('.timer.done')) && !(await p.$('.timer.run')));
  }
  await ctx.close();

  // ---------- רק הכרנו ----------
  ({ ctx, p } = await open());
  await enterHome(p);
  ok('ברירת המחדל היא "כבר זוג"', await p.isChecked('input[name=who][value="0"]'));
  await p.check('input[name=who][value="1"]');
  await axe(p, 'מסך ראשי עם "רק הכרנו"');
  await startGame(p, 'מאיה', 'עומר', 1);
  const audOf = () => p.evaluate(() => { const d = window.KLAFIM.parseAll(window.KLAFIM_RAW); return window.KLAFIM.find(d, document.getElementById('card').dataset.id).aud; });
  let oldSeen = 0, types = new Set();
  for (let i = 0; i < 175; i++) { if ((await audOf()) === 'old') oldSeen++; types.add(await p.locator('.tag').innerText()); await p.click('[data-act=next]'); }
  ok('"רק הכרנו": 175 קלפים (כולל ערבוב מחדש) בלי אף קלף שמניח עבר משותף', oldSeen === 0, 'נמצאו: ' + oldSeen);
  ok('חמישה סוגי קלפים מופיעים, כולל "וידוי"', ['שאלה', 'וידוי', 'משימה', 'ביחד', 'צחוקים'].every((t) => types.has(t)), [...types].join(','));
  for (const l of [2, 3, 4]) { await p.click('.chip.lv' + l); for (let i = 0; i < 25; i++) { if ((await audOf()) === 'old') oldSeen++; await p.click('[data-act=next]'); } }
  ok('"רק הכרנו" נשמר גם אחרי מעבר רמות', oldSeen === 0);
  await p.reload(); await p.waitForSelector('.home');
  ok('הבחירה "רק הכרנו" נזכרת, והמשחק השמור ממשיך באותו מצב', await p.isChecked('input[name=who][value="1"]') && await p.evaluate(() => JSON.parse(localStorage.getItem('klf_game')).fresh === true));
  // משחק שנשמר בגרסה הקודמת של האתר (בלי השדה החדש) עדיין נפתח
  await p.evaluate(() => { const g = JSON.parse(localStorage.getItem('klf_game')); delete g.fresh; g.cur = { id: '1-1' }; g.level = 1; localStorage.setItem('klf_game', JSON.stringify(g)); });
  await p.reload(); await p.waitForSelector('.home'); await p.click('[data-act=resume]'); await p.waitForSelector('.card .ctext');
  ok('משחק שנשמר בגרסה 1 של האתר ממשיך לעבוד', (await cardText(p)).includes('בפעם הראשונה'));
  await ctx.close();

  // ---------- זיכרון קלפים בין משחקים ----------
  ({ ctx, p } = await open());
  await enterHome(p); await startGame(p, 'א', 'ב', 1);
  const first = new Set([await cardText(p)]);
  for (let i = 0; i < 59; i++) { await p.click('[data-act=next]'); first.add(await cardText(p)); }
  await p.click('[data-act=home]'); await p.waitForSelector('.home');
  await p.click('button[type=submit]'); await p.waitForSelector('.card .ctext');
  let again = first.has(await cardText(p)) ? 1 : 0;
  for (let i = 0; i < 59; i++) { await p.click('[data-act=next]'); if (first.has(await cardText(p))) again++; }
  ok('משחק חדש מתחיל מקלפים שעוד לא ראיתם (60 + 60 בלי חזרה)', again === 0, 'חזרו: ' + again);
  for (let i = 0; i < 100; i++) await p.click('[data-act=next]');
  ok('רשימת הקלפים שנראו נשמרת בלי כפילויות', await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('klf_seen')); return Object.values(s).every((a) => new Set(a).size === a.length); }));
  ok('כשהחפיסה של הרמה נגמרת היא מתערבבת מחדש, והמשחק ממשיך', !!(await cardText(p)) && (await p.evaluate(() => JSON.parse(localStorage.getItem('klf_seen'))[1].length)) < 195);
  await ctx.close();

  // ---------- קלט עוין ושמות ארוכים, מסך צר ----------
  ({ ctx, p } = await open({ viewport: { width: 320, height: 568 } }));
  await enterHome(p);
  ok('רוחב 320: המסך הראשי בלי גלילה לצדדים', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await p.fill('#n1', '<img src=x onerror=window.__x=1>'); await p.fill('#n2', 'אלכסנדרה-מרים');
  ok('שם מוגבל ל-14 תווים', (await p.inputValue('#n1')).length === 14);
  await p.check('input[name=mode][value="1"]'); await p.click('button[type=submit]'); await p.waitForSelector('.card .ctext');
  let overflow = false;
  for (let i = 0; i < 25; i++) {
    if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth || [...document.querySelectorAll('.card, .btn, .chip, .timer')].some((e) => e.scrollWidth > e.clientWidth + 1))) overflow = true;
    await p.click('[data-act=next]');
  }
  ok('רוחב 320 עם שמות ארוכים: שום דבר לא נחתך ולא גולש', !overflow);
  ok('שם עם תגיות HTML מוצג כטקסט ולא מורץ', await p.evaluate(() => !window.__x && !document.querySelector('.card img, .turn img')));
  ok('רוחב 320: שמות הרמות נשארים זמינים לקורא מסך', await p.evaluate(() => [...document.querySelectorAll('.chip')].every((c) => c.textContent.trim().length > 2)));
  ok('כפתורים בגודל נגיעה נוח (44 פיקסלים לפחות)', await p.evaluate(() => [...document.querySelectorAll('.game button')].every((b) => { const r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; })));
  await axe(p, 'מסך המשחק ברוחב 320');
  await ctx.close();

  // ---------- בלי אינטרנט ----------
  ({ ctx, p } = await open());
  await enterHome(p);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(async () => { const k = await caches.keys(); if (!k.length) return false; const c = await caches.open(k[0]); return (await c.keys()).length >= 16; }, null, { timeout: 15000 });
  await ctx.setOffline(true);
  await p.reload(); await p.waitForSelector('.home');
  await startGame(p, 'גל', 'שי', 0);
  for (let i = 0; i < 14; i++) await p.click('[data-act=next]');
  ok('בלי אינטרנט: האתר נטען מהמכשיר והמשחק עובד, כולל עליית רמה', (await cardLevel(p)).includes('חום'));
  await p.goto(base + '/terms.html');
  ok('בלי אינטרנט: גם עמודי המידע נפתחים', (await p.locator('h1').innerText()) === 'תנאי שימוש');
  ok('על המכשיר נשמר מטמון אחד בלבד, של הגרסה הנוכחית', await p.evaluate(async () => { const k = await caches.keys(); return k.length === 1 && /^klafim-v\d+$/.test(k[0]); }));
  await ctx.setOffline(false); await ctx.close();

  // ---------- בלי אחסון (גלישה פרטית מחמירה) ----------
  ({ ctx, p } = await open());
  await p.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
  await p.goto(base + '/'); await p.click('[data-act=enter]'); await p.waitForSelector('.home');
  await startGame(p, 'א', 'ב', 2); await p.click('[data-act=next]');
  ok('דפדפן שחוסם אחסון: המשחק עובד, רק בלי לזכור', (await cardLevel(p)).includes('חום'));
  await ctx.close();

  // ---------- עמודי מידע ----------
  ({ ctx, p } = await open());
  ok('בתנאי השימוש יש סעיף סימנים מסחריים של Apple ושל Google', /App Store is a service mark of Apple Inc\./.test(fs.readFileSync(path.join(PUB, 'terms.html'), 'utf8')) && /Google Play והלוגו של Google Play/.test(fs.readFileSync(path.join(PUB, 'terms.html'), 'utf8')));
  ok('התגים הם הקבצים הרשמיים בלי שינוי (זהים לאלה שבטריוויה)', require('crypto').createHash('sha256').update(fs.readFileSync(path.join(PUB, 'icons/badge-app-store-he.svg'))).digest('hex') === 'e0ed003efa194a29a51b70222ed5b3cce84c6192c08b3409c418f4ff212c195f' && require('crypto').createHash('sha256').update(fs.readFileSync(path.join(PUB, 'icons/badge-google-play-he.png'))).digest('hex') === '8d15dc1036350d62443089bf1e284d99e5c1389b9baac10e7bf1de9f8e5c1a66');
  for (const [file, h1] of [['privacy.html', 'מדיניות פרטיות'], ['terms.html', 'תנאי שימוש'], ['accessibility.html', 'הצהרת נגישות']]) {
    await p.goto(base + '/' + file);
    ok('עמוד ' + h1 + ' נטען, עם קישור חזרה למשחק', (await p.locator('h1').innerText()) === h1 && (await p.locator('nav a').getAttribute('href')) === '/');
    await axe(p, h1);
  }
  // עמודי התוכן לגוגל: טקסט אמיתי בלי JavaScript, נתונים מובנים תקינים, וקישור למשחק
  const seo = require('../tools/mkseo.js');
  for (const pg of seo.PAGES) {
    const want = seo.cardsOf(pg);
    const raw = await (await ctx.request.get(base + '/' + pg.slug + '.html')).text();
    await p.goto(base + '/' + pg.slug + '.html');
    const ld = await p.evaluate(() => { try { return JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent); } catch (e) { return null; } });
    ok('עמוד התוכן "' + pg.h1 + '": כותרת, ' + want.length + ' קלפים בקוד העמוד עצמו, כתובת קנונית ונתונים מובנים',
      (await p.locator('h1').innerText()) === pg.h1 && (raw.match(/<li>/g) || []).length === want.length && (await p.locator('ol.cards li').first().innerText()) === want[0]
      && (await p.locator('link[rel=canonical]').getAttribute('href')) === 'https://klafim.roikodev.com/' + pg.slug + '.html' && !!ld && ld.url.endsWith(pg.slug + '.html') && !/[{}]/.test(want.join('')));
    ok('עמוד התוכן "' + pg.h1 + '": כפתור למשחק וקישורים לשתי הרשימות האחרות', (await p.locator('a.btn.primary').first().getAttribute('href')) === '/' && (await p.locator('a[href$=".html"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')))).filter((h) => seo.PAGES.some((o) => '/' + o.slug + '.html' === h)).length === 2);
    await axe(p, pg.h1);
  }
  await p.goto(base + '/'); await p.click('[data-act=enter]'); await p.waitForSelector('.home');
  ok('במסך הראשי יש קישורים לשלושת עמודי התוכן', (await p.locator('footer.legal a').evaluateAll((a) => a.map((x) => x.getAttribute('href')))).filter((h) => seo.PAGES.some((o) => '/' + o.slug + '.html' === h)).length === 3);
  const home = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8'); let hld = null; try { hld = JSON.parse(home.match(/ld\+json">(.*?)<\/script>/)[1]); } catch (e) { hld = null; }
  ok('עמוד הבית: נתונים מובנים תקינים עם קישורי החנויות, ובאנר האפליקציה של ספארי', !!hld && JSON.stringify(hld).includes('id6842601387') && JSON.stringify(hld).includes('com.roikodev.klafim') && home.includes('<meta name="apple-itunes-app" content="app-id=6842601387">'));
  const sm = await (await ctx.request.get(base + '/sitemap.xml')).text(), rb = await (await ctx.request.get(base + '/robots.txt')).text();
  ok('מפת האתר ו-robots.txt מוגשים, עם שבעת העמודים', (sm.match(/<loc>https:\/\/klafim\.roikodev\.com\//g) || []).length === 7 && rb.includes('Sitemap: https://klafim.roikodev.com/sitemap.xml'));
  const r404 = await p.goto(base + '/nope');
  ok('כתובת שלא קיימת: 404 עם עמוד מסודר', r404.status() === 404 && (await p.locator('a.btn').getAttribute('href')) === '/');
  await ctx.close();

  // ---------- הפחתת תנועה ----------
  ({ ctx, p } = await open({ reducedMotion: 'reduce' }));
  await enterHome(p); await startGame(p, 'א', 'ב', 1); await p.click('[data-act=next]');
  ok('מי שביקש להפחית תנועה לא מקבל הנפשת קלף', !(await p.locator('#card').getAttribute('class')).includes(' in'));
  await ctx.close();

  // ---------- קבצים ----------
  const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8');
  const vs = [...html.matchAll(/\?v=(\d+)/g)].map((m) => m[1]), v = vs[0];
  ok('מספר הגרסה זהה בכל הקבצים (index, sw, עמודי המידע)', vs.every((x) => x === v) && sw.includes(`'klafim-v${v}'`) && [...sw.matchAll(/\?v=(\d+)/g)].every((m) => m[1] === v) && ['privacy', 'terms', 'accessibility', '404'].every((f) => fs.readFileSync(path.join(PUB, f + '.html'), 'utf8').includes(`app.css?v=${v}`)));
  const shell = [...sw.matchAll(/'(\/[^']*)'/g)].map((m) => m[1].split('?')[0]).filter((u) => u !== '/');
  ok('כל קובץ שה-service worker שומר באמת קיים', shell.every((u) => fs.existsSync(path.join(PUB, u))), shell.filter((u) => !fs.existsSync(path.join(PUB, u))).join(','));
  const man = JSON.parse(fs.readFileSync(path.join(PUB, 'manifest.json'), 'utf8'));
  ok('קובץ ההתקנה למסך הבית תקין, וכל הסמלים קיימים', man.start_url === '/' && man.icons.every((i) => fs.existsSync(path.join(PUB, i.src))));
  const all = ['index.html', 'app.js', 'app.css', 'privacy.html', 'terms.html', 'accessibility.html', '404.html'].map((f) => fs.readFileSync(path.join(PUB, f), 'utf8')).join('\n');
  ok('אין קוד או עיצוב מוטמעים בעמודים (מתאים ל-CSP), ואין משאבים מאתרים אחרים', !/<style|style="|<script>|onclick=|src="http|href="http(?!s:\/\/(roikodev\.com|www\.google\.com|klafim\.roikodev\.com))/.test(all));

  ok('אין בקשות רשת לאתרים אחרים', outside.length === 0, outside.slice(0, 3).join(', '));
  const real = problems.filter((m) => !/net::ERR_INTERNET_DISCONNECTED|Failed to load resource.*404|ERR_FAILED/.test(m));
  ok('אין שגיאות או אזהרות בקונסול (כולל הפרות CSP)', real.length === 0, real.slice(0, 4).join(' | '));

  await browser.close(); srv.close();
  console.log(fails.length ? `e2e: ${fails.length} נכשלו, ${pass} עברו` : `e2e: ${pass} בדיקות עברו${AXE ? '' : ' (בלי axe)'}`);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
