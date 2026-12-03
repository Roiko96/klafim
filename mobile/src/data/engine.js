// הקלפים · מנוע המשחק. בלי תלויות, עובד בדפדפן וב-Node (לבדיקות).
(function (root, factory) {
  const K = factory();
  if (typeof module === 'object' && module.exports) module.exports = K; else root.KLAFIM = K;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const LEVELS = [null,
    { id: 1, name: 'ניצוץ', emoji: '✨', desc: 'צחוקים, רומנטיקה והיכרות' },
    { id: 2, name: 'חום', emoji: '🌶️', desc: 'פלירטוט, נשיקות ומגע' },
    { id: 3, name: 'אש', emoji: '🔥', desc: 'נועז: הבגדים מתחילים לרדת' },
    { id: 4, name: 'בלי בלמים', emoji: '😈', desc: 'הכי נועז שיש' },
  ];
  const TYPES = { q: 'שאלה', c: 'וידוי', d: 'משימה', t: 'ביחד', f: 'צחוקים' };
  const STEP = 12; // במסע מלא: כמה קלפים בכל רמה לפני שעולים לבאה

  function parse(level, raw) {
    return String(raw || '').split('\n').map((s) => s.trim()).filter(Boolean).map((line, i) => {
      // אות הסוג, שניות לשעון (לא חובה), ואז סימן קהל (לא חובה): * רק לזוג שכבר מכיר, ! רק למי שרק הכירו
      const m = /^([qcdtf])(\d+)?([*!])?:(.+)$/.exec(line);
      if (!m) throw new Error(`רמה ${level}, שורה ${i + 1}: ${line}`);
      return { id: level + '-' + (i + 1), level, type: m[1], secs: m[2] ? Number(m[2]) : 0, aud: m[3] === '*' ? 'old' : m[3] === '!' ? 'new' : '', text: m[4].trim() };
    });
  }
  function parseAll(raw) { const d = {}; for (let l = 1; l <= 4; l++) d[l] = parse(l, raw && raw[l]); return d; }
  function shuffle(a, rnd) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const fill = (text, name) => String(text).split('{b}').join(name);
  const find = (decks, id) => { const l = Number(String(id).split('-')[0]); return (decks[l] || []).find((c) => c.id === id) || null; };

  // הקלפים שמתאימים למשחק: זוג שרק הכיר לא מקבל קלפים שמניחים עבר משותף, ולהפך
  const pool = (g, decks, l) => decks[l].filter((c) => c.aud !== (g.fresh ? 'old' : 'new')).map((c) => c.id);
  // opts: names (שני שמות), mode (0 = מסע מלא, 1 עד 4 = רמה קבועה), fresh (רק הכרנו), seen (קלפים שכבר נראו במכשיר הזה, לפי רמה)
  function newGame(opts, decks, rnd) {
    const mode = [0, 1, 2, 3, 4].includes(opts.mode) ? opts.mode : 0;
    const g = { v: 1, names: [String(opts.names[0]), String(opts.names[1])], mode, fresh: !!opts.fresh, level: mode || 1, turn: rnd() < 0.5 ? 0 : 1, n: 0, total: 0, piles: {}, cur: null };
    for (let l = 1; l <= 4; l++) {
      const seen = new Set((opts.seen && opts.seen[l]) || []);
      const unseen = pool(g, decks, l).filter((id) => !seen.has(id));
      g.piles[l] = shuffle(unseen.length ? unseen : pool(g, decks, l), rnd);
    }
    return g;
  }
  function draw(g, decks, rnd) {
    let pile = g.piles[g.level];
    g.reshuffled = 0;
    if (!pile || !pile.length) { // החפיסה נגמרה: מערבבים מחדש את כל הרמה, חוץ מהקלף שעל המסך
      pile = g.piles[g.level] = shuffle(pool(g, decks, g.level).filter((id) => !g.cur || id !== g.cur.id), rnd);
      g.reshuffled = g.level;
    }
    g.cur = { id: pile.pop() };
    return view(g, decks);
  }
  function view(g, decks) {
    const c = g.cur && find(decks, g.cur.id);
    if (!c) return null;
    return { id: c.id, level: c.level, type: c.type, secs: c.secs, raw: c.text, text: fill(c.text, g.names[1 - g.turn]), who: g.turn, name: g.names[g.turn], partner: g.names[1 - g.turn] };
  }
  // הקלף הבא: התור עובר לשני (קלף "ביחד" לא מבזבז תור), ובמסע מלא עולים רמה כל STEP קלפים
  function next(g, decks, rnd) {
    const prev = g.cur && find(decks, g.cur.id);
    if (prev && prev.type !== 't') g.turn = 1 - g.turn;
    g.up = 0;
    if (g.mode === 0 && g.n >= STEP && g.level < 4) { g.level++; g.n = 0; g.up = g.level; }
    g.n++; g.total++;
    return draw(g, decks, rnd);
  }
  // דילוג: קלף אחר, אותו תור, בלי לספור
  function skip(g, decks, rnd) { g.up = 0; return draw(g, decks, rnd); }
  // מעבר ידני לרמה אחרת. במסע מלא ממשיכים לעלות משם
  function setLevel(g, level, decks, rnd) {
    if (![1, 2, 3, 4].includes(level)) return view(g, decks);
    g.level = level; g.n = 1; g.up = 0;
    if (g.mode !== 0) g.mode = level;
    return draw(g, decks, rnd);
  }
  // משחק שנשמר על המכשיר: מחזיר אותו רק אם הוא שלם ותואם לחפיסות של היום
  function restore(o, decks) {
    try {
      if (!o || o.v !== 1 || !Array.isArray(o.names) || o.names.length !== 2 || !o.names.every((x) => typeof x === 'string' && x)) return null;
      if (![0, 1, 2, 3, 4].includes(o.mode) || ![1, 2, 3, 4].includes(o.level) || ![0, 1].includes(o.turn) || !o.cur || !find(decks, o.cur.id)) return null;
      const g = { v: 1, names: o.names.slice(), mode: o.mode, fresh: !!o.fresh, level: o.level, turn: o.turn, n: Number(o.n) || 0, total: Number(o.total) || 0, piles: {}, cur: { id: o.cur.id } };
      for (let l = 1; l <= 4; l++) { const okIds = new Set(pool(g, decks, l)); g.piles[l] = (o.piles && Array.isArray(o.piles[l]) ? o.piles[l] : []).filter((id) => okIds.has(id)); }
      return g;
    } catch (e) { return null; }
  }
  return { LEVELS, TYPES, STEP, parse, parseAll, shuffle, fill, find, pool, newGame, next, skip, setLevel, view, restore };
});
