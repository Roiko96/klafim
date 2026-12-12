// בדיקות קצה לקצה של האפליקציה, על הגרסה שמיוצאת לדפדפן (אותו קוד שרץ בטלפון).
// שימוש: node scripts/e2e-web.js <תיקיית הייצוא> [תיקייה לצילומי מסך לחנויות]
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const DIST = process.argv[2], SHOTS = process.argv[3] || '';
const K = require('../src/data/engine.js'); for (let i = 1; i <= 4; i++) require(`../src/data/cards${i}.js`);
const decks = K.parseAll(globalThis.KLAFIM_RAW);
const all = [].concat(decks[1], decks[2], decks[3], decks[4]);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon', '.ttf': 'font/ttf' };
let pass = 0; const fails = [];
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('V ' + name); } else { fails.push(name); console.log('X ' + name + (extra ? ' · ' + extra : '')); } };
const T = (id) => `[data-testid="${id}"]`;

(async () => {
  const srv = http.createServer((req, res) => {
    let f = path.join(DIST, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
  }).listen(0, '127.0.0.1');
  await new Promise((r) => srv.on('listening', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch(); const problems = [];
  const open = async (vp, dpr) => {
    const ctx = await browser.newContext({ viewport: vp || { width: 390, height: 844 }, deviceScaleFactor: dpr || 1, isMobile: true, hasTouch: true, locale: 'he-IL' });
    const p = await ctx.newPage(); p.on('pageerror', (e) => problems.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
    await p.goto(base + '/'); await p.waitForSelector(T('gate') + ',' + T('home'));
    return { ctx, p };
  };
  const txt = (p, id) => p.locator(T(id)).innerText();
  const tap = (p, id) => p.locator(T(id)).first().click();
  const begin = async (p, a, b, mode, who) => {
    if (await p.locator(T('enter')).count()) await tap(p, 'enter');
    await p.fill(T('n1'), a); await p.fill(T('n2'), b); if (who) await tap(p, 'who-1'); await tap(p, 'mode-' + mode); await tap(p, 'start'); await p.waitForSelector(T('card-text'));
  };
  // מזהים את הקלף שעל המסך לפי הטקסט שלו, כדי לבדוק רמה וקהל יעד מול המאגר
  const which = async (p, partnerNames) => { const t = (await txt(p, 'card-text')).replace(/\s+/g, ' ').trim(); return all.find((c) => partnerNames.some((n) => K.fill(c.text, n).replace(/\s+/g, ' ') === t)); };

  let { ctx, p } = await open();
  ok('נפתחים בשער גיל 18', (await p.locator(T('gate')).innerText()).includes('18') && !(await p.locator(T('home')).count()));
  ok('הדף בעברית, מימין לשמאל', await p.evaluate(() => document.documentElement.dir === 'rtl'));
  await tap(p, 'enter'); await p.waitForSelector(T('home'));
  await tap(p, 'start');
  ok('בלי שמות: הודעת שגיאה, ולא מתחיל משחק', (await txt(p, 'err')).includes('שני שמות') && !(await p.locator(T('game')).count()));
  await begin(p, 'נועה', 'איתי', 0, false);
  ok('מסע מלא מתחיל ברמה 1, עם ספירת קלפים', (await txt(p, 'where')).includes('ניצוץ') && (await txt(p, 'where')).includes('קלף 1 מתוך 12'));
  const seen = new Set([await txt(p, 'card-text')]); let rep = 0, turnsOk = true, prevTurn = await txt(p, 'turn'), prevTag = await txt(p, 'tag'), at13 = '', known = 0;
  for (let i = 2; i <= 40; i++) {
    await tap(p, 'next'); const t = await txt(p, 'card-text'), turn = await txt(p, 'turn'), tag = await txt(p, 'tag');
    if (seen.has(t)) rep++; seen.add(t);
    if (tag !== 'ביחד' && prevTag !== 'ביחד' && turn === prevTurn) turnsOk = false;
    if (tag === 'ביחד' && turn !== 'קלף לשניכם') turnsOk = false;
    if (i === 13) at13 = await txt(p, 'where');
    if (await which(p, ['נועה', 'איתי'])) known++;
    prevTurn = turn; prevTag = tag;
  }
  ok('40 קלפים ברצף בלי חזרות, וכולם קלפים מהמאגר של האתר', rep === 0 && known === 39, `חזרות ${rep}, זוהו ${known}`);
  ok('התור מתחלף, וקלף "ביחד" מסומן לשניכם', turnsOk);
  ok('עולים לרמה 2 אחרי 12 קלפים ולרמה 4 אחרי 36', at13.includes('חום') && (await txt(p, 'where')).includes('בלי בלמים'));
  ok('אין סוגריים מסולסלים שנשארו בקלפים', ![...seen].some((t) => /[{}]/.test(t)));
  const bt = await txt(p, 'turn'), bc = await txt(p, 'card-text'); await tap(p, 'skip'); const at = await txt(p, 'turn');
  ok('דילוג: קלף אחר, אותו תור', (await txt(p, 'card-text')) !== bc && (at === bt || at === 'קלף לשניכם' || bt === 'קלף לשניכם'));
  await tap(p, 'chip-2');
  ok('מעבר רמה בכפתור, עם הודעה', (await txt(p, 'where')).includes('חום') && (await txt(p, 'toast')).includes('חום'));
  await tap(p, 'howto'); await p.waitForSelector(T('how'));
  ok('חלון ההוראות נפתח ומסביר על וידוי ועל "רק הכרנו"', /וידוי/.test(await txt(p, 'how')) && /רק הכרנו/.test(await txt(p, 'how')));
  await tap(p, 'how-close'); await p.waitForSelector(T('how'), { state: 'detached' });
  const keep = await txt(p, 'card-text'), keepTurn = await txt(p, 'turn');
  await p.reload(); await p.waitForSelector(T('home'));
  ok('אחרי סגירה ופתיחה: בלי שער גיל שוב, ועם הצעה להמשיך', !(await p.locator(T('gate')).count()) && !!(await p.locator(T('resume')).count()));
  ok('השמות נשמרו', (await p.inputValue(T('n1'))) === 'נועה' && (await p.inputValue(T('n2'))) === 'איתי');
  await tap(p, 'resume'); await p.waitForSelector(T('card-text'));
  ok('ההמשך מחזיר בדיוק את אותו קלף ואותו תור', (await txt(p, 'card-text')) === keep && (await txt(p, 'turn')) === keepTurn);
  await tap(p, 'home-x'); await p.waitForSelector(T('home'));
  ok('כפתור ✕ מחזיר למסך הראשי', !!(await p.locator(T('home')).count()));
  await ctx.close();

  // שעון
  ({ ctx, p } = await open()); await p.clock.install(); await begin(p, 'דנה', 'יובל', 3, false);
  let timed = false, l3 = true;
  for (let i = 0; i < 60; i++) { if (!(await txt(p, 'where')).includes('אש')) l3 = false; if (await p.locator(T('timer')).count()) { timed = true; break; } await tap(p, 'next'); }
  ok('רמה קבועה נשארת ברמה שנבחרה, בלי ספירת מסע', l3 && !(await txt(p, 'where')).includes('מתוך'));
  if (timed) {
    const before = await txt(p, 'timer'); await tap(p, 'timer'); await p.clock.runFor(2100); const run = await txt(p, 'timer');
    ok('השעון מתחיל בלחיצה וסופר לאחור', before.includes('להפעיל') && /^\d+ · לעצור$/.test(run), before + ' -> ' + run);
    await tap(p, 'timer'); ok('לחיצה נוספת עוצרת ומאפסת', (await txt(p, 'timer')) === before);
    await tap(p, 'timer'); await p.clock.runFor(125000); ok('בסוף הזמן כתוב "הזמן נגמר"', (await txt(p, 'timer')) === 'הזמן נגמר');
  } else ok('נמצא קלף עם שעון', false);
  await ctx.close();

  // רק הכרנו
  ({ ctx, p } = await open()); await begin(p, 'מאיה', 'עומר', 1, true);
  let old = 0, unknown = 0; const types = new Set();
  for (let i = 0; i < 170; i++) { const c = await which(p, ['מאיה', 'עומר']); if (!c) unknown++; else if (c.aud === 'old') old++; types.add(await txt(p, 'tag')); await tap(p, 'next'); }
  ok('"רק הכרנו": 170 קלפים (כולל ערבוב מחדש) בלי אף קלף שמניח עבר משותף', old === 0 && unknown === 0, `ישנים ${old}, לא זוהו ${unknown}`);
  ok('חמשת סוגי הקלפים מופיעים', ['שאלה', 'וידוי', 'משימה', 'ביחד', 'צחוקים'].every((t) => types.has(t)));
  await ctx.close();

  // מסך צר ושמות ארוכים
  ({ ctx, p } = await open({ width: 320, height: 568 })); await tap(p, 'enter'); await p.waitForSelector(T('home'));
  const fits = () => p.evaluate(() => [...document.querySelectorAll('[data-testid]')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= window.innerWidth + 1; }));
  ok('רוחב 320: המסך הראשי כולו בתוך המסך', await fits());
  await begin(p, 'אלכסנדרה-מרים', 'WWWWWWWWWWWWWW', 1, false);
  let wide = false;
  for (let i = 0; i < 25; i++) { if (!(await fits())) wide = true; await tap(p, 'next'); }
  ok('רוחב 320 עם שמות ארוכים: בלי גלישה לצדדים', !wide);
  ok('כפתורים בגודל נגיעה נוח (44 לפחות)', await p.evaluate(() => ['next', 'skip', 'home-x', 'howto', 'chip-1', 'chip-4'].every((id) => { const r = document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect(); return r.width >= 44 && r.height >= 44; })));
  await ctx.close();

  // מגע: הקלף עוקב אחרי האצבע, הגיליון נסגר במשיכה, וסרגל הפעולות לא מסתיר את הקלף
  ({ ctx, p } = await open()); await begin(p, 'נועה', 'איתי', 1, false);
  const box = (id) => p.locator(T(id)).boundingBox();
  const dragBy = async (id, dx, dy) => { const b = await box(id); const x = b.x + b.width / 2, y = b.y + Math.min(b.height / 2, 30); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(x + (dx * i) / 8, y + (dy * i) / 8); await p.waitForTimeout(16); } return async () => { await p.mouse.up(); }; };
  const c0 = await txt(p, 'card-text'), x0 = (await box('card')).x;
  let up = await dragBy('card', 60, 0); const xMid = (await box('card')).x; await up(); await p.waitForTimeout(1600); const xBack = (await box('card')).x;
  ok('משיכה קצרה: הקלף זז עם האצבע וחוזר למקום, בלי להחליף קלף', Math.abs(xMid - x0) > 20 && Math.abs(xBack - x0) < 2 && (await txt(p, 'card-text')) === c0, `${x0} -> ${xMid} -> ${xBack}`);
  up = await dragBy('card', 230, 0); await up(); await p.waitForTimeout(900);
  ok('החלקה ארוכה: עוברים לקלף הבא, והוא יושב במקום', (await txt(p, 'card-text')) !== c0 && Math.abs((await box('card')).x - x0) < 2);
  const c1 = await txt(p, 'card-text'); up = await dragBy('card', -230, 0); await up(); await p.waitForTimeout(900);
  ok('החלקה לצד השני: גם היא מעבירה קלף', (await txt(p, 'card-text')) !== c1);
  const dock = await box('dock'), cardB = await box('card');
  ok('סרגל הפעולות צף בתחתית ולא מסתיר את הקלף', dock.y + dock.height <= 844 && cardB.y + cardB.height <= dock.y + 1, `קלף עד ${Math.round(cardB.y + cardB.height)}, סרגל מ-${Math.round(dock.y)}`);
  await tap(p, 'howto'); await p.waitForSelector(T('how')); await p.waitForTimeout(700);
  const h0 = (await box('how')).y; up = await dragBy('how', 0, 40); const hMid = (await box('how')).y; await up(); await p.waitForTimeout(1600); const hBack = (await p.locator(T('how')).count()) ? (await box('how')).y : -1;
  ok('גיליון ההוראות: משיכה קצרה למטה מחזירה אותו למקום', hMid - h0 > 15 && Math.abs(hBack - h0) < 2, `${h0} -> ${hMid} -> ${hBack}`);
  up = await dragBy('how', 0, 260); await up(); await p.waitForSelector(T('how'), { state: 'detached' });
  ok('גיליון ההוראות: משיכה ארוכה למטה סוגרת אותו', !(await p.locator(T('how')).count()));
  await tap(p, 'howto'); await p.waitForSelector(T('how')); await p.waitForTimeout(500); await tap(p, 'how-x'); await p.waitForSelector(T('how'), { state: 'detached' });
  ok('גיליון ההוראות: ✕ סוגר', !(await p.locator(T('how')).count()));
  if (process.env.LOOK) { await p.screenshot({ path: process.env.LOOK + '/game.png' }); await tap(p, 'howto'); await p.waitForTimeout(700); await p.screenshot({ path: process.env.LOOK + '/how.png' }); }
  await ctx.close();

  ok('אין שגיאות בקונסול', problems.length === 0, problems.slice(0, 3).join(' | '));

  // צילומי מסך לחנויות: רק מרמות 1 ו-2, בדיוק מה שהמשתמש רואה
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    for (const [prefix, vp, dpr] of [['ios63', { width: 402, height: 874 }, 3], ['android', { width: 360, height: 780 }, 3]]) {
      ({ ctx, p } = await open(vp, dpr));
      const shot = (n) => p.screenshot({ path: path.join(SHOTS, `${prefix}-${n}.png`) });
      await tap(p, 'enter'); await p.fill(T('n1'), 'נועה'); await p.fill(T('n2'), 'איתי'); await p.locator(T('n2')).blur(); await shot('1-home');
      await tap(p, 'start'); await p.waitForSelector(T('card-text'));
      const until = async (pred) => { for (let i = 0; i < 400; i++) { const c = await which(p, ['נועה', 'איתי']); if (c && pred(c)) return; if (i % 11 === 10) { await tap(p, 'home-x'); await tap(p, 'start'); } else await tap(p, 'skip'); await p.waitForTimeout(20); } throw new Error('לא נמצא קלף מתאים לצילום'); };
      await until((c) => c.id === '1-2'); await p.waitForTimeout(400); await shot('2-question');
      await until((c) => c.id === '1-150'); await p.waitForTimeout(400); await shot('3-confession');
      await until((c) => c.id === '1-51'); await p.waitForTimeout(400); await shot('4-task-timer');
      await until((c) => c.id === '1-127'); await p.waitForTimeout(400); await shot('5-funny');
      await tap(p, 'howto'); await p.waitForTimeout(500); await shot('6-how');
      await ctx.close();
    }
    console.log('צילומי מסך: ' + fs.readdirSync(SHOTS).length + ' קבצים ב-' + SHOTS);
  }
  await browser.close(); srv.close();
  console.log(fails.length ? `אפליקציה: ${fails.length} נכשלו, ${pass} עברו` : `אפליקציה: ${pass} בדיקות עברו`);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
