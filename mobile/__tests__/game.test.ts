// המנוע והקלפים באפליקציה: אותו מאגר כמו באתר, וחוקי המשחק עובדים גם בסביבת האפליקציה
import K, { TOTAL, decks, LEVELS } from '../src/game';

const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

test('המאגר המלא נטען: 776 קלפים בארבע רמות, חמישה סוגים', () => {
  expect(TOTAL).toBeGreaterThanOrEqual(776);
  expect([1, 2, 3, 4].every((l) => decks[l].length >= 185)).toBe(true);
  expect(Object.keys(K.TYPES).sort()).toEqual(['c', 'd', 'f', 'q', 't']);
  expect(LEVELS[4].name).toBe('בלי בלמים');
});

test('מסע מלא: עולים רמה כל 12 קלפים, בלי חזרות, והשם נכנס לקלף', () => {
  const g = K.newGame({ names: ['נועה', 'איתי'], mode: 0, fresh: false, seen: {} }, decks, rnd);
  const ids = new Set<string>(); const lv: number[] = [];
  for (let i = 0; i < 48; i++) { const c = K.next(g, decks, rnd); ids.add(c.id); lv.push(g.level); expect(c.text).not.toContain('{b}'); }
  expect(ids.size).toBe(48);
  expect([lv[0], lv[11], lv[12], lv[24], lv[36]]).toEqual([1, 1, 2, 3, 4]);
});

test('"רק הכרנו": אין קלפים שמניחים עבר משותף, והמשחק השמור משוחזר', () => {
  const g = K.newGame({ names: ['א', 'ב'], mode: 1, fresh: true, seen: {} }, decks, rnd);
  for (let i = 0; i < 300; i++) { const c = K.next(g, decks, rnd); const full = (decks[1] as { id: string; aud?: string }[]).find((x) => x.id === c.id); expect(full && full.aud).not.toBe('old'); }
  const back = K.restore(JSON.parse(JSON.stringify(g)), decks);
  expect(back && back.fresh).toBe(true);
  expect(back && back.cur && back.cur.id).toBe(g.cur && g.cur.id);
});
