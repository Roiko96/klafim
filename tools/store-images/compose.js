const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT);
const F = (w) => 'file://' + path.join(__dirname, 'node_modules/@fontsource/rubik/files/rubik-hebrew-' + w + '-normal.woff2');
const FL = (w) => 'file://' + path.join(__dirname, 'node_modules/@fontsource/rubik/files/rubik-latin-' + w + '-normal.woff2');
const APPS = {
  klafim: { dir: '/home/claude/shots/klafim', bg: 'radial-gradient(120% 70% at 50% 0%, #5a2a66 0%, #2b1535 45%, #170b1c 100%)', accent: '#f6b352', sub: '#dcc7e2', frame: 'rgba(253,243,234,0.22)', items: [
    ['2-question', 'שאלות ש<b>מקרבות</b>', 'משחק קלפים לזוגות'],
    ['3-confession', 'וידויים <b>קטנים</b>', 'עונים בכנות, בלי לדלג'],
    ['4-task-timer', 'משימות עם <b>טיימר</b>', 'דקה אחת, רק שניכם'],
    ['5-funny', 'והרבה <b>צחוק</b>', 'קלפי צחוקים בין השאלות'],
    ['1-home', 'אתם בוחרים את <b>החום</b>', 'מתחילים רגוע ומתחממים מרמה לרמה'],
    ['6-how', 'מחליקים <b>לקלף הבא</b>', 'פשוט, בלי הסברים ארוכים'] ] },
  trivia: { dir: '/home/claude/shots/trivia3', bg: 'radial-gradient(120% 70% at 50% 0%, #2b2a8c 0%, #15133F 45%, #05050B 100%)', accent: '#7fb6ff', sub: '#c9cbe8', frame: 'rgba(255,255,255,0.2)', items: [
    ['5-question', 'כולם עונים <b>ביחד</b>', 'כל אחד מהטלפון שלו'],
    ['6-reveal', 'מי <b>צדק</b>?', 'נקודות על מהירות ועל רצף'],
    ['14-flag', 'דגלים, תמונות <b>ועוד</b>', 'מגוון נושאים ורמות קושי'],
    ['3-lobby', 'פותחים <b>חדר</b>', 'שולחים קוד ומתחילים'],
    ['8-end', 'טבלת <b>ניצחון</b>', 'ותארים מצחיקים בסוף'],
    ['9-solo-setup', 'אפשר גם <b>לבד</b>', 'משחק יחיד, גם בלי אינטרנט'] ] },
  tod: { dir: '/home/claude/shots/tod3', bg: 'radial-gradient(120% 70% at 50% 0%, #5c1f4a 0%, #24102e 45%, #09060f 100%)', accent: '#ff9d3a', sub: '#e2cfe0', frame: 'rgba(255,255,255,0.2)', items: [
    ['3-bottle', 'מסובבים את <b>הבקבוק</b>', 'גוררים באצבע או פשוט נוגעים'],
    ['4-choose', 'אמת או <b>חובה</b>?', 'הבקבוק בוחר, אתם מחליטים'],
    ['5-card', 'קלף לכל <b>תור</b>', 'שאלות ומשימות לכל קהל'],
    ['2-setup', 'קטגוריה לכל <b>ערב</b>', 'משפחה, נוער, זוגות והכרות'],
    ['7-end', 'מי <b>ניצח</b> הערב?', 'טבלת ניקוד בסוף המשחק'],
    ['1-home', 'חדר חי או <b>טלפון אחד</b>', 'כל אחד מהטלפון שלו, או מעבירים ביניכם'] ] },
};
// iPhone: 1206x2622 (המשבצת של App Store Connect לאייפון עם Dynamic Island), אנדרואיד: 1080x1920. הצילום שבפנים הוא המסך האמיתי של האפליקציה, בלי שינוי.
const KINDS = { ios: { W: 1206, H: 2622, pre: 'ios63', iw: 944, top: 140, h1: 110, h2: 49, gap: 66, r: 73 }, android: { W: 1080, H: 1920, pre: 'android', iw: 716, top: 78, h1: 84, h2: 38, gap: 40, r: 56 } };
(async () => {
  const b = await chromium.launch();
  for (const [app, A] of Object.entries(APPS)) for (const [kind, K] of Object.entries(KINDS)) {
    const out = path.join('/home/claude/store-out', app); fs.mkdirSync(out, { recursive: true });
    const ctx = await b.newContext({ viewport: { width: K.W, height: K.H }, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); let n = 0;
    for (const [name, title, sub] of A.items) {
      n++; const img = 'file://' + path.join(A.dir, K.pre + '-' + name + '.png');
      const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>
@font-face{font-family:R;font-weight:500;src:url(${F(500)})}@font-face{font-family:R;font-weight:800;src:url(${F(800)})}
@font-face{font-family:RL;font-weight:500;src:url(${FL(500)})}@font-face{font-family:RL;font-weight:800;src:url(${FL(800)})}
*{margin:0;box-sizing:border-box}body{width:${K.W}px;height:${K.H}px;overflow:hidden;background:${A.bg};font-family:R,RL,sans-serif;color:#fff;text-align:center}
h1{padding:${K.top}px 60px 0;font-size:${K.h1}px;line-height:1.12;font-weight:800;letter-spacing:-1px}h1 b{color:${A.accent};font-weight:800}
p{margin-top:${Math.round(K.h2 * 0.45)}px;padding:0 70px;font-size:${K.h2}px;line-height:1.3;font-weight:500;color:${A.sub}}
.ph{margin:${K.gap}px auto 0;width:${K.iw}px;border-radius:${K.r}px;overflow:hidden;border:4px solid ${A.frame};box-shadow:0 50px 120px rgba(0,0,0,.6),0 0 0 14px rgba(0,0,0,.28)}
.ph img{display:block;width:100%}</style></head><body><h1>${title}</h1><p>${sub}</p><div class="ph"><img src="${img}"></div></body></html>`;
      const f = path.join(__dirname, 'tmp.html'); fs.writeFileSync(f, html);
      await p.goto('file://' + f); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
      const fit = await p.evaluate(() => { const r = document.querySelector('.ph').getBoundingClientRect(); return { bottom: Math.round(r.bottom), h1: document.querySelector('h1').getBoundingClientRect().height }; });
      const file = path.join(out, kind + '-' + n + '.jpg');
      await p.screenshot({ path: file, type: 'jpeg', quality: 90 });
      console.log(app, kind, n, name, 'phone bottom', fit.bottom, '/', K.H, 'h1', Math.round(fit.h1), Math.round(fs.statSync(file).size / 1024) + 'KB');
    }
    await ctx.close();
  }
  await b.close();
})();
