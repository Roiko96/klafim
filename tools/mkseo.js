// מנוע התוכן לגוגל: בונה עמודי נחיתה סטטיים מתוך מאגר הקלפים עצמו (רמה 1 בלבד), ואת מפת האתר.
// כך כל עמוד מכיל טקסט אמיתי שגוגל קורא בלי להריץ את המשחק, והוא תמיד תואם לקלפים שבמשחק.
// הרצה: node tools/mkseo.js          בונה מחדש את העמודים ואת sitemap.xml
//        node tools/mkseo.js --check  נכשל אם העמודים השמורים לא תואמים למאגר (לפני כל שחרור)
'use strict';
const fs = require('fs');
const path = require('path');
const PUB = path.join(__dirname, '..', 'public');
const SITE = 'https://klafim.roikodev.com';
const K = require(path.join(PUB, 'engine.js'));
[1, 2, 3, 4].forEach((n) => require(path.join(PUB, `cards${n}.js`)));
const decks = K.parseAll(globalThis.KLAFIM_RAW);
const TOTAL = [1, 2, 3, 4].reduce((n, l) => n + decks[l].length, 0);
const V = (fs.readFileSync(path.join(PUB, 'index.html'), 'utf8').match(/app\.js\?v=(\d+)"/) || [])[1];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const STORE_IOS = 'https://apps.apple.com/il/app/id6842601387';
const STORE_ANDROID = 'https://play.google.com/store/apps/details?id=com.roikodev.klafim';

// כל עמוד: כתובת, כותרות, פתיח, אילו קלפים מרמה 1 נכנסים, ואיך קוראים לצד השני בתוך הקלף.
const PAGES = [
  { slug: 'sheelot-lezugot', h1: 'שאלות לזוגות', n: 30, who: 'בן או בת הזוג',
    title: (n) => `שאלות לזוגות: ${n} שאלות להכיר מחדש · הקלפים`,
    desc: (n) => `${n} שאלות לזוגות, מתוך משחק הקלפים הזוגי "הקלפים": שאלות מצחיקות, רומנטיות וכנות לערב בבית. חינם ובלי הרשמה.`,
    intro: 'ערב בבית, שניכם על הספה, והטלפונים בצד. השאלות כאן לקוחות מהרמה הראשונה של "הקלפים", הרמה הרגועה: צחוקים, רומנטיקה והיכרות מחדש. שואלים בתורות, ועונים בכנות.',
    list: 'שאלות לזוגות, לפי הסדר שבמשחק',
    pick: (c) => c.type === 'q' && c.aud !== 'new' },
  { slug: 'sheelot-ledate-rishon', h1: 'שאלות לדייט ראשון', n: 25, who: 'מי שמולך',
    title: (n) => `שאלות לדייט ראשון: ${n} שאלות ששוברות את הקרח · הקלפים`,
    desc: (n) => `${n} שאלות לדייט ראשון, מתוך המסלול "רק הכרנו" של משחק הקלפים "הקלפים". בלי שאלות שמניחות שכבר יש לכם עבר משותף. חינם ובלי הרשמה.`,
    intro: 'בדייט ראשון עוד אין בדיחות פרטיות ואין עבר משותף. לכן במשחק יש מסלול "רק הכרנו": הוא מדלג על כל קלף שמניח שאתם כבר זוג. השאלות כאן הן מהמסלול הזה, מהרמה הראשונה והרגועה.',
    list: 'שאלות לדייט ראשון, לפי הסדר שבמשחק',
    pick: (c) => c.type === 'q' && c.aud !== 'old' },
  { slug: 'mesimot-lezugot', h1: 'משימות לזוגות', n: 20, who: 'בן או בת הזוג',
    title: (n) => `משימות לזוגות: ${n} משימות קלילות לערב בבית · הקלפים`,
    desc: (n) => `${n} משימות לזוגות מתוך משחק הקלפים הזוגי "הקלפים": משימות קצרות ומצחיקות מהרמה הראשונה, חלקן עם שעון. חינם ובלי הרשמה.`,
    intro: 'לא רק מדברים: בחלק מהקלפים צריך גם לעשות. המשימות כאן הן מהרמה הראשונה של "הקלפים", הקלילה ביותר. במשחק עצמו לחלק מהן יש שעון שסופר בשבילכם, וכל משימה אפשר לדלג.',
    list: 'משימות לזוגות, לפי הסדר שבמשחק',
    pick: (c) => c.type === 'd' && c.aud !== 'new' },
];

const cardsOf = (pg) => decks[1].filter(pg.pick).slice(0, pg.n).map((c) => K.fill(c.text, pg.who));

function page(pg) {
  const items = cardsOf(pg), n = items.length, url = `${SITE}/${pg.slug}.html`;
  const others = PAGES.filter((o) => o !== pg).map((o) => `<a href="/${o.slug}.html">${esc(o.h1)}</a>`).join(' · ');
  const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: pg.h1, url, inLanguage: 'he', description: pg.desc(n),
    isPartOf: { '@type': 'WebSite', name: 'הקלפים', url: SITE + '/' },
    breadcrumb: { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'הקלפים', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: pg.h1, item: url }] } };
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(pg.title(n))}</title>
<meta name="description" content="${esc(pg.desc(n))}">
<meta name="theme-color" content="#1c0f22">
<meta name="color-scheme" content="dark">
<meta name="apple-itunes-app" content="app-id=6842601387">
<meta property="og:type" content="article">
<meta property="og:locale" content="he_IL">
<meta property="og:title" content="${esc(pg.title(n))}">
<meta property="og:description" content="${esc(pg.desc(n))}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/icons/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${url}">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/app.css?v=${V}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<main class="doc land">
<nav><a href="/">‹ למשחק עצמו</a></nav>
<h1>${esc(pg.h1)}</h1>
<p>${esc(pg.intro)}</p>
<p><a class="btn primary" href="/">משחקים עכשיו, חינם</a></p>
<h2>${esc(pg.list)}</h2>
<ol class="cards">
${items.map((t) => `<li>${esc(t)}</li>`).join('\n')}
</ol>
<h2>רוצים עוד?</h2>
<p>אלה ${n} קלפים מתוך ${TOTAL} שיש במשחק. ב"הקלפים" יש חמישה סוגי קלפים (שאלה, וידוי, משימה, ביחד, צחוקים) וארבע רמות, מהרגועה ועד הנועזת. הקלפים פונים אליכם בשמות שלכם, התור מתחלף לבד, וכל קלף אפשר לדלג.</p>
<p><a class="btn primary" href="/">פותחים את המשחק</a></p>
<h2>שאלות נפוצות</h2>
<h3>זה בחינם?</h3>
<p>כן. המשחק חינם, בלי הרשמה ובלי חשבון. הכול נשמר על המכשיר שלכם בלבד.</p>
<h3>לאיזה גיל המשחק מתאים?</h3>
<p>מגיל 18 בלבד. הרמה הראשונה רגועה, אבל ברמות הגבוהות יש תוכן נועז למבוגרים, ולכן בכניסה למשחק מאשרים שאתם מעל 18.</p>
<h3>יש גם אפליקציה?</h3>
<p>כן, אותו משחק ואותם קלפים: <a href="${STORE_IOS}" rel="noopener">App Store</a> לאייפון ו-<a href="${STORE_ANDROID}" rel="noopener">Google Play</a> לאנדרואיד.</p>
<h2>עוד רשימות</h2>
<p>${others}</p>
<footer><p><a href="/privacy.html">מדיניות פרטיות</a> · <a href="/terms.html">תנאי שימוש</a> · <a href="/accessibility.html">הצהרת נגישות</a></p></footer>
</main>
</body>
</html>
`;
}

function sitemap() {
  const urls = ['/', ...PAGES.map((p) => `/${p.slug}.html`), '/terms.html', '/privacy.html', '/accessibility.html'];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`;
}

const out = Object.fromEntries([...PAGES.map((p) => [`${p.slug}.html`, page(p)]), ['sitemap.xml', sitemap()]]);
if (process.argv.includes('--check')) {
  const bad = Object.keys(out).filter((f) => !fs.existsSync(path.join(PUB, f)) || fs.readFileSync(path.join(PUB, f), 'utf8') !== out[f]);
  if (bad.length) { console.error('עמודי התוכן לא תואמים למאגר. להריץ node tools/mkseo.js: ' + bad.join(', ')); process.exit(1); }
  console.log(`תקין: ${PAGES.length} עמודי תוכן ומפת האתר תואמים למאגר`);
} else {
  for (const f of Object.keys(out)) fs.writeFileSync(path.join(PUB, f), out[f]);
  console.log(PAGES.map((p) => `${p.slug}.html: ${cardsOf(p).length} קלפים`).join(' · ') + ' · sitemap.xml');
}
module.exports = { PAGES, cardsOf };
