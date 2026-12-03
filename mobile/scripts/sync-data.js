// מעתיק את מנוע המשחק ואת מאגר הקלפים מהאתר אל האפליקציה, כדי שיהיה מקור אחד לקלפים ולחוקים.
// מריצים מתוך mobile/:  node scripts/sync-data.js        (מעתיק)
//                        node scripts/sync-data.js --check (רק בודק שהעותק זהה)
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..', 'public');
const out = path.join(__dirname, '..', 'src', 'data');
const check = process.argv.includes('--check');
const files = ['engine.js', 'cards1.js', 'cards2.js', 'cards3.js', 'cards4.js'];

let bad = 0;
fs.mkdirSync(out, { recursive: true });
for (const name of files) {
  const text = fs.readFileSync(path.join(root, name), 'utf8');
  const p = path.join(out, name);
  const cur = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
  if (cur === text) continue;
  if (check) { console.log('שונה מהמקור: ' + name); bad++; } else { fs.writeFileSync(p, text); console.log('עודכן: ' + name); }
}
if (check && bad) { console.error('העותק באפליקציה לא זהה לאתר. מריצים: node scripts/sync-data.js'); process.exit(1); }
const K = require(path.join(out, 'engine.js'));
for (let i = 1; i <= 4; i++) require(path.join(out, `cards${i}.js`));
const d = K.parseAll(globalThis.KLAFIM_RAW);
const n = [1, 2, 3, 4].reduce((a, l) => a + d[l].length, 0);
console.log(check ? `תקין: ${n} קלפים, זהה לאתר` : `מוכן: ${n} קלפים`);
