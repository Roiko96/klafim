const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require(process.env.PLAYWRIGHT);
const DIST = '/tmp/tod-web', OUT = process.argv[2], VW = +process.argv[3], VH = +process.argv[4], PRE = process.argv[5];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.ttf': 'font/ttf' };
(async () => {
  const srv = http.createServer((req, res) => { let f = path.join(DIST, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); }).listen(0, '127.0.0.1');
  await new Promise((r) => srv.on('listening', r));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'he-IL' });
  const p = await ctx.newPage();
  const id = (n) => p.locator(`[data-testid="${n}"]`).last();
  const ids = async () => (await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))].join(',')));
  const shot = async (n) => { await p.waitForTimeout(700); await p.screenshot({ path: path.join(OUT, PRE + '-' + n + '.png') }); };
  fs.mkdirSync(OUT, { recursive: true });
  try {
    await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await id('play').waitFor(); await shot('1-home');
    await id('play').click(); await id('go').waitFor();
    for (const nm of ['נועה', 'איתי', 'דנה', 'יובל']) { await id('name').fill(nm); await id('add').click(); await p.waitForTimeout(150); }
    await id('cat-family').click(); await p.waitForTimeout(300);
    await shot('2-setup');
    await id('go').click(); await p.waitForTimeout(1200); console.log('after go:', await ids());
    if (await id('bottle').count()) { await shot('3-bottle'); await id('bottle').click(); }
    await id('turn-sheet').waitFor({ timeout: 15000 }); await shot('4-choose');
    await id('pick-dare').click(); await id('card').waitFor({ timeout: 8000 }); await shot('5-card');
    console.log('on card:', await ids());
    await id('done').click(); await p.waitForTimeout(1500); console.log('after done:', await ids());
    if (await id('scores').count()) { await id('scores').click(); await id('scores-sheet').waitFor({ timeout: 5000 }); await shot('6-scores'); console.log('scores:', await ids());
      if (await id('finish').count()) { await id('finish').click(); await p.waitForTimeout(1500); console.log('after finish:', await ids()); if (await id('winner').count()) await shot('7-end'); } }
  } catch (e) { console.log('ERR', String(e).slice(0, 300)); console.log('ids now:', await ids()); await p.screenshot({ path: path.join(OUT, PRE + '-debug.png') }); }
  await b.close(); srv.close();
})();
