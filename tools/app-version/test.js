#!/usr/bin/env node
/* בדיקות ל-publish.js מול חנויות מדומות (שרת מקומי) ותיקיות זמניות. הרצה: node tools/app-version/test.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto');
const { execFile } = require('child_process');

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'appver-'));
const DIRS = { klafim: '/srv/klafim/public', trivia: '/srv/trivia/public', tod: '/srv/tod/public', betokef: '/srv/tokef/web' };
const IOS = { 6842601387: 'com.roikodev.klafim', 6840268200: 'com.roikodev.trivia', 6840018175: 'com.roikodev.tod', 6794474906: 'com.roikodev.betokef', 6762461682: 'il.co.meetme.rkcrm' };
for (const d of Object.values(DIRS)) { fs.mkdirSync(path.join(ROOT, d), { recursive: true }); fs.writeFileSync(path.join(ROOT, d, 'index.html'), '<html></html>'); }
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const PEM = privateKey.export({ type: 'pkcs8', format: 'pem' });
const KEY = path.join(ROOT, 'key.json');
fs.writeFileSync(KEY, JSON.stringify({ client_email: 'test@example.iam.gserviceaccount.com', private_key: PEM }));
const TOKEN = 'tok-' + crypto.randomBytes(8).toString('hex');
const GATE = path.join(ROOT, 'root/rkcrm_uploads/_version_gate.json');
fs.mkdirSync(path.dirname(GATE), { recursive: true });
const gate = () => { try { return fs.readFileSync(GATE, 'utf8'); } catch { return null; } };
const rkState = () => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'opt/app-version/state.json'), 'utf8')).rk; } catch { return null; } };

// מצב החנויות המדומות, משתנה בין התרחישים
const S = { ios: {}, play: {}, playStatus: 200, tokenStatus: 200, seenAuth: 0 };
const pub = (...codes) => codes.map((c) => ({ releaseLifecycleState: 'RELEASE_LIFECYCLE_STATE_PUBLISHED', activeArtifacts: [{ versionCode: c }] }));
const rev = (c) => ({ releaseLifecycleState: 'RELEASE_LIFECYCLE_STATE_IN_REVIEW', activeArtifacts: [{ versionCode: c }] });
const all = (o) => Object.fromEntries(Object.values(IOS).map((p) => [p, typeof o === 'function' ? o(p) : o]));

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (u.pathname === '/lookup') {
    const id = u.searchParams.get('id'), v = S.ios[IOS[id]];
    if (!v) return send(200, { resultCount: 0, results: [] });
    return send(200, { resultCount: 1, results: [{ bundleId: v.bundle || IOS[id], version: v.version }] });
  }
  if (u.pathname === '/token') {
    let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
      const jwt = new URLSearchParams(b).get('assertion') || ''; const [h, p, sig] = jwt.split('.');
      const ok = crypto.createVerify('RSA-SHA256').update(h + '.' + p).verify(crypto.createPublicKey(PEM), Buffer.from(sig || '', 'base64url'));
      if (!ok || S.tokenStatus !== 200) return send(S.tokenStatus === 200 ? 401 : S.tokenStatus, { error: 'no' });
      send(200, { access_token: TOKEN });
    });
    return;
  }
  const m = u.pathname.match(/^\/androidpublisher\/v3\/applications\/([^/]+)\/tracks\/production\/releases$/);
  if (m) {
    if (req.headers.authorization !== 'Bearer ' + TOKEN) return send(401, {});
    S.seenAuth++;
    if (S.playStatus !== 200) return send(S.playStatus, { error: {} });
    return send(200, { releases: S.play[m[1]] || [] });
  }
  send(404, {});
});

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); } };
const read = (k) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, DIRS[k], 'app-version.json'), 'utf8')); } catch { return null; } };
const H = 3600e3, T0 = Date.UTC(2026, 11, 12, 12, 0, 0);

function run(port, now, args = [], env = {}) {
  return new Promise((resolve) => {
    execFile(process.execPath, [path.join(__dirname, 'publish.js'), ...args], { env: { PATH: process.env.PATH, APPVER_ROOT: ROOT, APPVER_KEY: KEY, APPVER_ITUNES: `http://127.0.0.1:${port}`, APPVER_GTOKEN: `http://127.0.0.1:${port}/token`, APPVER_PLAY: `http://127.0.0.1:${port}`, APPVER_NOW: String(now), ...env } },
      (err, stdout, stderr) => resolve({ code: err ? err.code : 0, out: stdout + stderr }));
  });
}

srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port;
  let r;

  console.log('1. first run: live versions are taken as they are; a release in review is not counted');
  S.ios = all({ version: '1.0.0' }); S.ios['com.roikodev.klafim'] = { version: '1.0' };
  S.play = all((p) => [...pub(3), rev(4)]);
  r = await run(port, T0, ['--check']);
  ok('check mode writes nothing', read('trivia') === null && fs.existsSync(path.join(ROOT, 'opt/app-version/state.json')) === false, r.out);
  r = await run(port, T0);
  ok('exit 0', r.code === 0, r.out);
  ok('trivia file: ios 1.0.0, android 3', JSON.stringify(read('trivia')) === JSON.stringify({ ios: { version: '1.0.0', url: 'https://apps.apple.com/il/app/id6840268200' }, android: { versionCode: 3, url: 'https://play.google.com/store/apps/details?id=com.roikodev.trivia' } }), JSON.stringify(read('trivia')));
  ok('klafim short version "1.0" accepted', read('klafim').ios.version === '1.0');
  ok('all four files written', ['klafim', 'trivia', 'tod', 'betokef'].every((k) => read(k)));
  ok('token and key never printed or logged', r.out.includes(TOKEN) === false && r.out.includes('PRIVATE KEY') === false && fs.readFileSync(path.join(ROOT, 'opt/app-version/log'), 'utf8').includes(TOKEN) === false && fs.readFileSync(path.join(ROOT, 'opt/app-version/state.json'), 'utf8').includes(TOKEN) === false);
  ok('file mode 644', (fs.statSync(path.join(ROOT, DIRS.trivia, 'app-version.json')).mode & 0o777) === 0o644);
  ok('rk: first run only records the baseline, no gate file', gate() === null && JSON.stringify(rkState().base) === JSON.stringify({ ios: '1.0.0', android: 3 }) && /rk: ios live 1\.0\.0 -> baseline 1\.0\.0, enforcing - \| android live 3 -> baseline 3, enforcing -/.test(r.out), r.out);

  r = await run(port, T0, ['--verify']);
  ok('verify accepts the written files', r.code === 0 && (r.out.match(/: ok /g) || []).length === 4 && /rk: no gate file/.test(r.out), r.out);
  const tf = path.join(ROOT, DIRS.trivia, 'app-version.json'), keep = fs.readFileSync(tf, 'utf8');
  fs.writeFileSync(tf, JSON.stringify({ ios: { version: '1.0.0', url: 'https://evil.example/x' } }));
  r = await run(port, T0, ['--verify']);
  ok('verify rejects a foreign link', r.code === 1 && /trivia: BAD ios/.test(r.out), r.out);
  fs.writeFileSync(tf, '<html>'); r = await run(port, T0, ['--verify']);
  ok('verify rejects a broken file', r.code === 1 && /trivia: BAD/.test(r.out), r.out);
  fs.writeFileSync(tf, keep);

  console.log('2. the new version goes live: not announced before the waiting hours pass');
  S.ios = all({ version: '1.1.0' }); S.play = all(() => pub(4));
  r = await run(port, T0 + 1 * H);
  ok('still old right after going live', read('trivia').ios.version === '1.0.0' && read('trivia').android.versionCode === 3, r.out);
  r = await run(port, T0 + 6 * H);
  ok('still old after 5 hours', read('trivia').ios.version === '1.0.0' && read('trivia').android.versionCode === 3, r.out);
  ok('rk: no gate during the waiting hours', gate() === null, r.out);
  r = await run(port, T0 + 7 * H);
  ok('announced after 6 hours', read('trivia').ios.version === '1.1.0' && read('trivia').android.versionCode === 4, r.out);
  ok('rk: gate written for the version that came after the baseline', gate() === JSON.stringify({ minBuild: { ios: 1, android: 4, iosVersion: '1.1.0' }, by: 'app-version' }) + '\n' && (fs.statSync(GATE).mode & 0o777) === 0o644, String(gate()));
  r = await run(port, T0 + 7 * H, ['--verify']);
  ok('rk: verify accepts our gate file', r.code === 0 && /rk: ok android 4 \| ios 1\.1\.0/.test(r.out), r.out);
  const mt = fs.statSync(path.join(ROOT, DIRS.trivia, 'app-version.json')).mtimeMs;
  r = await run(port, T0 + 8 * H);
  ok('no rewrite when nothing changed', fs.statSync(path.join(ROOT, DIRS.trivia, 'app-version.json')).mtimeMs === mt && /files written 0/.test(r.out), r.out);

  console.log('3. waiting restarts if the store value changes in the middle');
  S.ios['com.roikodev.tod'] = { version: '1.1.1' };
  await run(port, T0 + 9 * H);
  S.ios['com.roikodev.tod'] = { version: '1.1.2' };
  await run(port, T0 + 14 * H);
  r = await run(port, T0 + 16 * H);
  ok('1.1.2 not announced 2 hours after it appeared', read('tod').ios.version === '1.1.0', r.out);
  r = await run(port, T0 + 20 * H);
  ok('1.1.2 announced 6 hours after it appeared', read('tod').ios.version === '1.1.2', r.out);

  console.log('4. staged rollout on Google: the lower live release is the one announced');
  S.play['com.roikodev.trivia'] = pub(4, 5);
  await run(port, T0 + 21 * H); r = await run(port, T0 + 40 * H);
  ok('stays on 4 while 5 is partial', read('trivia').android.versionCode === 4 && /staged/.test(r.out), r.out);
  S.play['com.roikodev.trivia'] = pub(5);
  await run(port, T0 + 41 * H); r = await run(port, T0 + 48 * H);
  ok('5 announced once it is the only live release (+6h)', read('trivia').android.versionCode === 5, r.out);

  console.log('5. stores not answering or answering nonsense: files stay as they are');
  const before = JSON.stringify(['klafim', 'trivia', 'tod', 'betokef'].map(read));
  S.playStatus = 403; S.ios = {};
  r = await run(port, T0 + 60 * H);
  ok('403 from Google and empty answer from Apple change nothing', JSON.stringify(['klafim', 'trivia', 'tod', 'betokef'].map(read)) === before && /problems 5/.test(r.out), r.out);
  S.playStatus = 200; S.tokenStatus = 500; S.ios = all({ version: '9.9.9', bundle: 'com.other.app' });
  r = await run(port, T0 + 61 * H); await run(port, T0 + 80 * H);
  ok('no token, and an answer for another app, change nothing', JSON.stringify(['klafim', 'trivia', 'tod', 'betokef'].map(read)) === before, r.out);
  S.tokenStatus = 200; S.ios = all({ version: '0.9.0' }); S.ios['com.roikodev.tod'] = { version: 'abc' }; S.play = all(() => pub(1));
  await run(port, T0 + 81 * H); r = await run(port, T0 + 100 * H);
  ok('a lower version is never announced', JSON.stringify(['klafim', 'trivia', 'tod', 'betokef'].map(read)) === before, r.out);
  S.play = all(() => [rev(9)]);
  await run(port, T0 + 101 * H); r = await run(port, T0 + 120 * H);
  ok('a release that is only in review is never announced', JSON.stringify(['klafim', 'trivia', 'tod', 'betokef'].map(read)) === before && /no published release/.test(r.out), r.out);

  ok('rk: gate untouched through all the bad answers', gate() === JSON.stringify({ minBuild: { ios: 1, android: 4, iosVersion: '1.1.0' }, by: 'app-version' }) + '\n', String(gate()));

  console.log('6. pause, deleted file, missing folder');
  fs.writeFileSync(path.join(ROOT, 'opt/app-version/PAUSE'), '');
  S.ios = all({ version: '5.0.0' }); S.play = all(() => pub(50));
  r = await run(port, T0 + 130 * H); await run(port, T0 + 140 * H);
  ok('PAUSE file stops everything', JSON.stringify(['klafim', 'trivia', 'tod', 'betokef'].map(read)) === before && /paused/.test(r.out), r.out);
  fs.unlinkSync(path.join(ROOT, 'opt/app-version/PAUSE'));
  S.ios = all({ version: '1.1.0' }); S.ios['com.roikodev.tod'] = { version: '1.1.2' }; S.play = all(() => pub(4)); S.play['com.roikodev.trivia'] = pub(5);
  fs.unlinkSync(path.join(ROOT, DIRS.klafim, 'app-version.json'));
  r = await run(port, T0 + 141 * H);
  ok('a file deleted by a site deploy is written again', read('klafim') && read('klafim').ios.version === '1.1.0', r.out);
  fs.rmSync(path.join(ROOT, DIRS.betokef), { recursive: true });
  r = await run(port, T0 + 142 * H);
  ok('missing site folder is skipped, others fine', /betokef: site folder not found/.test(r.out) && r.code === 0, r.out);
  if (process.getuid && process.getuid() === 0) {
    fs.chownSync(path.join(ROOT, DIRS.tod, 'index.html'), 1000, 1000); fs.unlinkSync(path.join(ROOT, DIRS.tod, 'app-version.json'));
    await run(port, T0 + 143 * H);
    const st = fs.statSync(path.join(ROOT, DIRS.tod, 'app-version.json'));
    ok('new file gets the owner of the site files (1000:1000)', st.uid === 1000 && st.gid === 1000);
  }
  ok('Google was asked with the token', S.seenAuth > 0);

  console.log('7. RK gate: manual file, enforce-now switch, one store only, broken file');
  const SF = path.join(ROOT, 'opt/app-version/state.json');
  const dropRk = () => { const j = JSON.parse(fs.readFileSync(SF, 'utf8')); delete j.rk; fs.writeFileSync(SF, JSON.stringify(j)); };
  S.ios = all({ version: '1.1.0' }); S.ios['il.co.meetme.rkcrm'] = { version: '1.0.38' }; S.play = all(() => pub(4)); S.play['il.co.meetme.rkcrm'] = pub(38);
  fs.writeFileSync(GATE, JSON.stringify({ minBuild: { ios: 50, android: 50 } })); dropRk();
  fs.writeFileSync(path.join(ROOT, 'opt/app-version/RK-ENFORCE-NOW'), '');
  r = await run(port, T0 + 150 * H);
  ok('a manual gate file is never overwritten', gate() === JSON.stringify({ minBuild: { ios: 50, android: 50 } }) && /manual gate file present/.test(r.out), r.out);
  r = await run(port, T0 + 150 * H, ['--verify']);
  ok('verify reports the manual file without failing', r.code === 0 && /rk: manual gate file present/.test(r.out), r.out);
  fs.unlinkSync(GATE); dropRk();
  r = await run(port, T0 + 151 * H);
  ok('RK-ENFORCE-NOW: what is live today is enforced at once', gate() === JSON.stringify({ minBuild: { ios: 1, android: 38, iosVersion: '1.0.38' }, by: 'app-version' }) + '\n', String(gate()));
  fs.unlinkSync(path.join(ROOT, 'opt/app-version/RK-ENFORCE-NOW')); fs.unlinkSync(GATE); dropRk();
  r = await run(port, T0 + 152 * H);
  ok('without the switch: baseline only, nobody blocked', gate() === null && JSON.stringify(rkState().base) === JSON.stringify({ ios: '1.0.38', android: 38 }), r.out);
  S.play['il.co.meetme.rkcrm'] = pub(39);
  await run(port, T0 + 153 * H); r = await run(port, T0 + 160 * H);
  ok('only Android moved: Android enforced, iPhone not', gate() === JSON.stringify({ minBuild: { ios: 1, android: 39 }, by: 'app-version' }) + '\n', String(gate()));
  S.ios['il.co.meetme.rkcrm'] = { version: '1.0.39' }; S.playStatus = 403;
  await run(port, T0 + 161 * H); r = await run(port, T0 + 168 * H);
  ok('iPhone moved while Google is silent: iPhone added, Android kept', gate() === JSON.stringify({ minBuild: { ios: 1, android: 39, iosVersion: '1.0.39' }, by: 'app-version' }) + '\n', String(gate()));
  S.playStatus = 200; S.ios['il.co.meetme.rkcrm'] = { version: '1.0.1' }; S.play['il.co.meetme.rkcrm'] = pub(2);
  await run(port, T0 + 169 * H); r = await run(port, T0 + 180 * H);
  ok('lower store values never lower the gate', gate() === JSON.stringify({ minBuild: { ios: 1, android: 39, iosVersion: '1.0.39' }, by: 'app-version' }) + '\n', String(gate()));
  S.play['il.co.meetme.rkcrm'] = [...pub(39), rev(40)]; S.ios['il.co.meetme.rkcrm'] = { version: '1.0.39' };
  r = await run(port, T0 + 181 * H); r = await run(port, T0 + 200 * H);
  ok('a build that is only in review is not enforced', gate() === JSON.stringify({ minBuild: { ios: 1, android: 39, iosVersion: '1.0.39' }, by: 'app-version' }) + '\n', String(gate()));
  const keepG = gate();
  fs.writeFileSync(GATE, JSON.stringify({ minBuild: { ios: 1, android: -3, iosVersion: 'x' }, by: 'app-version' }));
  r = await run(port, T0 + 200 * H, ['--verify']);
  ok('verify rejects a broken gate file of ours', r.code === 1 && /rk: BAD gate file/.test(r.out), r.out);
  fs.writeFileSync(GATE, keepG);
  r = await run(port, T0 + 201 * H, ['--check']);
  ok('check mode prints the rk line and writes nothing', /rk: ios live 1\.0\.39/.test(r.out) && gate() === keepG && /check only/.test(r.out), r.out);
  fs.rmSync(path.dirname(GATE), { recursive: true });
  r = await run(port, T0 + 202 * H);
  ok('missing uploads folder: rk skipped, the other apps fine', /rk: uploads folder not found/.test(r.out) && r.code === 0, r.out);

  srv.close();
  fs.rmSync(ROOT, { recursive: true, force: true });
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exitCode = fail ? 1 : 0;
});
