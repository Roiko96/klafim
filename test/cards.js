// בדיקת מאגר הקלפים: כמות, מבנה, אורך, כפילויות, וניסוח שמתאים לכל זוג (בלי פנייה בזכר או בנקבה)
const assert = require('assert');
const path = require('path');
for (let i = 1; i <= 4; i++) require(path.join(__dirname, '..', 'public', `cards${i}.js`));
const K = require(path.join(__dirname, '..', 'public', 'engine.js'));
const decks = K.parseAll(globalThis.KLAFIM_RAW);
let n = 0; const ok = (m) => { n++; console.log('  V ' + m); };

const all = [].concat(...[1, 2, 3, 4].map((l) => decks[l]));
assert.ok(all.length >= 760, 'פחות מ-760 קלפים: ' + all.length);
for (const l of [1, 2, 3, 4]) assert.ok(decks[l].length >= 185, `רמה ${l}: רק ${decks[l].length} קלפים`);
ok(`${all.length} קלפים: ${[1, 2, 3, 4].map((l) => decks[l].length).join(' / ')}`);

const ids = new Set();
for (const c of all) {
  assert.ok(/^[1-4]-\d+$/.test(c.id) && !ids.has(c.id), 'מזהה: ' + c.id); ids.add(c.id);
  assert.ok(['q', 'c', 'd', 't', 'f'].includes(c.type) && ['', 'old', 'new'].includes(c.aud), c.id);
  assert.ok(c.secs === 0 || (c.secs >= 10 && c.secs <= 120), c.id + ' טיימר ' + c.secs);
  assert.ok(c.text.length >= 12 && c.text.length <= 130, `${c.id} אורך ${c.text.length}: ${c.text}`);
  assert.ok(!/[`$<>\\]/.test(c.text) && !/\s{2}/.test(c.text) && c.text === c.text.trim(), c.id + ' תווים: ' + c.text);
  assert.ok(/[.?!"]$/.test(c.text), c.id + ' בלי סימן פיסוק בסוף: ' + c.text);
  assert.ok(!/\{(?!b\})/.test(c.text.replace(/\{b\}/g, '')), c.id + ' סוגריים: ' + c.text);
  if (c.type === 'c') assert.ok(/\?/.test(c.text), c.id + ' וידוי בלי סימן שאלה: ' + c.text);
  if (c.type === 'q') assert.ok(/\?/.test(c.text) || /לומר|להראות|עכשיו/.test(c.text), c.id + ' שאלה בלי סימן שאלה: ' + c.text);
  if (c.type === 't') assert.ok(!c.text.includes('{b}'), c.id + ' קלף "ביחד" עם שם: ' + c.text);
}
ok('לכל קלף מזהה ייחודי, סוג, אורך סביר וסימן פיסוק');

const norm = (t) => t.replace(/[^א-ת]/g, '');
const seen = new Map();
for (const c of all) { const k = norm(c.text); assert.ok(!seen.has(k), `כפילות: ${c.id} ו-${seen.get(k)}: ${c.text}`); seen.set(k, c.id); }
ok('אין קלפים כפולים');

// אחרי שם של בן או בת הזוג לא בא פועל או תואר שמתאים רק למין אחד
const AFTER = new Set(['עושה', 'רוצה', 'לא', 'זה', 'הערב', 'עכשיו', 'בבוקר', 'בחיפוש', 'בטלפון', 'על', 'עם', 'את', 'בכל', 'במקום', 'בשלושה', 'בנקודה', 'מהצוואר', 'מהכתף', 'מכף', 'מתחת', 'מאחור', 'מהקרסול', 'מול', 'לחדר', 'לגמרי', 'למקלחת', 'קרוב', 'לקיר', 'דרך', 'כמו', 'רק', 'כאילו', 'עד', 'חצי', 'בעיניים', 'בחיים', 'אומר', 'כל', 'בין', 'בעדינות', 'שלוש', 'שליטה', 'פקודה', 'עיסוי', 'עוד', 'נשיקה', 'בלחש', 'חמש', 'משהו', 'שלושה', 'דבר', 'ב-30', 'קוביית', 'פריט', 'מילים', 'בלחישה', 'איפה', 'מה', 'איך', 'מיד', 'סוד', 'פנטזיה', 'מקום', 'תחזית', 'ראיון', 'סליחה', 'בפני', 'נישואים', 'חיבוק', 'כינוי', 'פתק', 'הודעה', 'שיר', 'שורה', 'בדיחה', 'ג׳ינגל', "ג'ינגל", 'שם', 'ברכת', 'ריקוד', 'סטריפטיז', 'תואר', 'נאום', 'מדליית', 'חשבון', 'דוח', 'סיור', 'המלצה', 'הדגמת', 'תנאי', 'מודעת', 'ביקורת', 'תנוחה', 'שלוש', 'לבחור', 'לנחש', 'לאשר', 'ללמוד', 'לציית', 'להוביל', 'להראות', 'להמשיך', 'לעצום', 'לעשות', 'לריקוד', 'לדייט', 'לפיקניק', 'לרקוד', 'לשינה', 'למיטה', 'לשם', 'בחיק', 'מסיבוב', 'יש', 'אסור', 'מותר', 'מבקש', 'הבטחה', 'חלום', 'מחמאה', 'נשיקת', 'ציון', 'בדיקת', 'סימן', 'דבר', 'לאן', 'להושיב', 'בנוחות', 'את', 'לעצום', 'פעמיים', 'ביד', 'במשהו', 'בשמן', 'בשמיכה', 'בנשיפות', 'במבטא', 'כמה', 'משפט', 'באוזן', 'מאחורי', 'במצח', 'אף', 'הכי', 'איפה', 'מושלם',
  // נבדקו ביד: המילה מתייחסת לשם עצם אחר במשפט (משפט, רגע, אצבע, בקשה) או שהיא נייטרלית
  'שאף', 'עשרים', 'היית', 'בפעם', 'באמצע', 'שזה', 'שהכי', 'רשימת', 'ראשון', 'נוגעת', 'מטריפים', 'מחר', 'מגיעה', 'מבפנים', 'לשלוש', 'לערב', 'לידך', 'לבקש', 'לאורך', 'יכול', 'יותר', 'יהיו', 'חוזר', 'ולהשאיר', 'ולהקדיש', 'ולהניח', 'וחשבת', 'הסבלנות', 'היא', 'דווקא', 'גורמת', 'בתוך', 'בשלוש', 'ברגע', 'בצורה', 'בעזרת', 'במיטה', 'במטבח', 'בחצי', 'בחמישה', 'בדיוק', 'משמשת', 'חזייה',
  // גרסה 2: נבדקו ביד
  'שתי', 'שאלה', 'תוכנית', 'להציץ', 'באינטרנט', 'אחרי', 'בראש', 'קצת', 'קלטו', 'בשתי', 'במשפטים', 'רשות', 'איזה', 'בבטן', 'הלילה', 'הזדמנות', 'בקול', 'מראש']);
const odd = [];
for (const c of all) {
  for (const m of c.text.matchAll(/\{b\}\s+([^\s.,:;?!"]+)/g)) if (!AFTER.has(m[1])) odd.push(`${c.id}: ${m[1]} · ${c.text}`);
  if (/(^|\s)(אתה|בואי?|מוכנה?)(\s|[.,?!"]|$)| או (את|איתה|לה|היא|מבקשת|צוחקת|מתאפקת)([\s.,?!"]|$)|\{b\} (הוא|היא) /.test(c.text)) odd.push(`${c.id}: מילה מגדרית · ${c.text}`);
}
if (odd.length) { console.log(odd.join('\n')); assert.fail('ניסוח שצריך לבדוק ביד: ' + odd.length); }
ok('הניסוח מתאים לכל זוג: אין פועל או כינוי במין אחד אחרי שם');

const byType = {}; for (const c of all) byType[c.type] = (byType[c.type] || 0) + 1;
for (const l of [1, 2, 3, 4]) for (const t of ['q', 'c', 'd', 't', 'f']) assert.ok(decks[l].filter((c) => c.type === t).length >= 12, `רמה ${l} סוג ${t}`);
ok(`בכל רמה יש מכל הסוגים: שאלות ${byType.q}, וידויים ${byType.c}, משימות ${byType.d}, ביחד ${byType.t}, צחוקים ${byType.f}`);

// שני סוגי זוגות: לכל אחד חפיסה מלאה בכל רמה, ומי שרק הכירו לא מקבלים קלף שמניח עבר משותף
const per = { couple: [], fresh: [] };
for (const l of [1, 2, 3, 4]) {
  const a = K.pool({ fresh: false }, decks, l), b = K.pool({ fresh: true }, decks, l);
  assert.ok(a.length >= 140 && b.length >= 140, `רמה ${l}: ${a.length} / ${b.length}`);
  for (const t of ['q', 'c', 'd', 't', 'f']) assert.ok(b.filter((id) => K.find(decks, id).type === t).length >= 12, `רק הכרנו, רמה ${l}, סוג ${t}`);
  assert.ok(b.every((id) => K.find(decks, id).aud !== 'old') && a.every((id) => K.find(decks, id).aud !== 'new'));
  per.couple.push(a.length); per.fresh.push(b.length);
}
// מילים שמסגירות עבר משותף לא אמורות להופיע בקלף שמגיע למי שרק הכירו
const HIST = /שלכם עד היום|שעשיתם|הייתם ביחד|הנשיקה הראשונה שלכם|החודש הראשון|השנה האחרונה|רבתם|התאהב ראשון|מאז ש\{b\}/;
for (const c of all) if (c.aud !== 'old') assert.ok(!HIST.test(c.text), 'קלף שמניח עבר משותף בלי סימון *: ' + c.id + ' ' + c.text);
ok(`חפיסה לכל סוג זוג: זוג ${per.couple.join(' / ')} · רק הכרנו ${per.fresh.join(' / ')}`);

// מנוע: חפיסה בלי חזרות עד שנגמרת, תורות, מסע שעולה ברמות
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
let g = K.newGame({ names: ['דנה', 'יואב'], mode: 0 }, decks, rnd);
assert.strictEqual(g.level, 1);
const got = []; let lv = [];
for (let i = 0; i < 60; i++) { const c = K.next(g, decks, rnd); got.push(c.id); lv.push(g.level); assert.ok(c.text && !c.text.includes('{b}')); }
assert.strictEqual(new Set(got).size, 60, 'קלף חזר במסע');
assert.deepStrictEqual([lv[0], lv[K.STEP - 1], lv[K.STEP], lv[2 * K.STEP], lv[3 * K.STEP], lv[59]], [1, 1, 2, 3, 4, 4]);
ok('מסע מלא: מתחיל בניצוץ, עולה רמה כל ' + K.STEP + ' קלפים, ונשאר ברמה האחרונה');
g = K.newGame({ names: ['דנה', 'יואב'], mode: 2 }, decks, rnd);
const s2 = new Set(); let turns = [];
for (let i = 0; i < decks[2].length; i++) { const c = K.next(g, decks, rnd); assert.ok(c.id.startsWith('2-')); s2.add(c.id); if (c.type !== 't') turns.push(c.who); }
assert.strictEqual(s2.size, decks[2].length, 'כל החפיסה עוברת בלי חזרות');
assert.ok(K.next(g, decks, rnd).id.startsWith('2-'), 'אחרי שהחפיסה נגמרת מערבבים מחדש');
for (let i = 1; i < turns.length; i++) assert.notStrictEqual(turns[i], turns[i - 1], 'התור מתחלף');
ok('רמה אחת: כל החפיסה בלי חזרות, ערבוב מחדש בסוף, והתור מתחלף בין שני השחקנים');
g = K.newGame({ names: ['דנה', 'יואב'], mode: 3 }, decks, rnd);
const c1 = K.next(g, decks, rnd); const who1 = g.turn; const c2 = K.skip(g, decks, rnd);
assert.ok(c2.id !== c1.id && g.turn === who1, 'דילוג מחליף קלף ומשאיר את התור');
const filled = K.fill('לנשק את {b}, ואז ל{b}', 'יואב');
assert.strictEqual(filled, 'לנשק את יואב, ואז ליואב');
const snap = JSON.parse(JSON.stringify(g));
assert.strictEqual(K.restore(snap, decks).cur.id, g.cur.id);
assert.strictEqual(K.restore({ junk: 1 }, decks), null);
assert.strictEqual(K.restore(Object.assign({}, snap, { cur: { id: '9-999' } }), decks), null);
g = K.newGame({ names: ['דנה', 'יואב'], mode: 0, fresh: true }, decks, rnd);
for (let i = 0; i < 700; i++) { const c = K.next(g, decks, rnd); assert.notStrictEqual(K.find(decks, c.id).aud, 'old', 'קלף של זוג ותיק במשחק של "רק הכרנו": ' + c.id); if (i % 40 === 0) K.setLevel(g, 1 + (i / 40) % 4, decks, rnd); }
const snapF = K.restore(JSON.parse(JSON.stringify(g)), decks);
assert.ok(snapF.fresh === true && [1, 2, 3, 4].every((l) => snapF.piles[l].every((id) => K.find(decks, id).aud !== 'old')));
g = K.newGame({ names: ['דנה', 'יואב'], mode: 1 }, decks, rnd);
for (let i = 0; i < 400; i++) assert.notStrictEqual(K.find(decks, K.next(g, decks, rnd).id).aud, 'new');
// משחק שנשמר בגרסה 1 (בלי השדה fresh) ממשיך כמו זוג רגיל
const legacy = JSON.parse(JSON.stringify(g)); delete legacy.fresh;
assert.strictEqual(K.restore(legacy, decks).fresh, false);
ok('דילוג, שמות בתוך הקלף, ושחזור משחק שנשמר');
ok('"רק הכרנו": 700 קלפים ברצף, כולל ערבוב מחדש ומעברי רמה, בלי אף קלף שמניח עבר משותף');
console.log(`cards: ${n} בדיקות עברו`);
