#!/usr/bin/env node
/* מפרסם לכל אפליקציה קובץ app-version.json באתר שלה: איזו גרסה חיה כרגע בכל חנות.
   האפליקציה קוראת את הקובץ, ואם החנות מקדימה אותה היא מציגה מסך עדכון חובה.

   כללים:
   - האמת היא מה שהחנות עצמה אומרת: אפל דרך שירות ה-lookup הציבורי, גוגל דרך Play Developer API
     (רק מהדורה במצב PUBLISHED; מהדורה שבבדיקה לא נספרת).
   - גרסה חדשה מוכרזת רק אחרי שעות המתנה (GRACE_H) מהרגע שנראתה חיה, כדי שהחנות תספיק להפיץ אותה.
   - בהפצה הדרגתית בגוגל (יותר ממהדורה חיה אחת) מוכרזת הנמוכה, זו שכולם יכולים לקבל.
   - הגרסה המוכרזת לא יורדת אף פעם. תשובה חסרה או לא תקינה מחנות: הקובץ נשאר כמו שהוא.
   - אם קיים הקובץ PAUSE ליד הסקריפט: לא עושים כלום.
   - שום סוד לא מודפס ולא נכתב ליומן.
   - RK (אפליקציית Capacitor שטוענת את האתר): אין קובץ באתר; המינימום נכתב לקובץ שה-API של RK כבר יודע לקרוא
     (/root/rkcrm_uploads/_version_gate.json -> /api/version). ברירת המחדל: אוכפים רק גרסה שעלתה לחנות אחרי ההתקנה
     (מה שהיה חי ברגע ההתקנה הוא קו הבסיס, ומי שנמצא על גרסה ישנה לא נחסם פתאום). כדי לאכוף גם את מה שחי היום:
     touch RK-ENFORCE-NOW ליד הסקריפט. קובץ ידני שמישהו אחר שם שם לא נדרס אף פעם.
   הרצה: node publish.js           (בודק וכותב)
          node publish.js --check   (בודק ומדפיס, לא כותב שום דבר)
          node publish.js --verify  (קורא את הקבצים שכבר פורסמו ומוודא שהם תקינים; לא פונה לחנויות) */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ENV = process.env;
const ROOT = ENV.APPVER_ROOT || '';
const HOME = ENV.APPVER_HOME || path.join(ROOT, '/opt/app-version');
const STATE = path.join(HOME, 'state.json');
const LOG = path.join(HOME, 'log');
const KEY = ENV.APPVER_KEY || path.join(ROOT, '/root/RK-CRM/frontend/pc-api-key.json');
const ITUNES = ENV.APPVER_ITUNES || 'https://itunes.apple.com';
const GTOKEN = ENV.APPVER_GTOKEN || 'https://oauth2.googleapis.com/token';
const PLAY = ENV.APPVER_PLAY || 'https://androidpublisher.googleapis.com';
const GRACE_H = Number(ENV.APPVER_GRACE_H || 6);
const NOW = ENV.APPVER_NOW ? Number(ENV.APPVER_NOW) : Date.now();
const CHECK = process.argv.includes('--check');
const VERIFY = process.argv.includes('--verify');

const APPS = [
  { key: 'klafim', dir: '/srv/klafim/public', ios: '6842601387', pkg: 'com.roikodev.klafim' },
  { key: 'trivia', dir: '/srv/trivia/public', ios: '6840268200', pkg: 'com.roikodev.trivia' },
  { key: 'tod', dir: '/srv/tod/public', ios: '6840018175', pkg: 'com.roikodev.tod' },
  { key: 'betokef', dir: '/srv/tokef/web', ios: '6794474906', pkg: 'com.roikodev.betokef' },
];

const RK = { key: 'rk', gate: '/root/rkcrm_uploads/_version_gate.json', ios: '6762461682', pkg: 'il.co.meetme.rkcrm' };

const out = [];
const say = (s) => { out.push(s); console.log(s); };

function cmp(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}

async function get(url, opt) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 12000);
  try { const r = await fetch(url, { ...opt, signal: c.signal }); const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* לא JSON */ } return { status: r.status, json }; }
  catch (e) { return { status: 0, json: null, err: String(e && e.name || 'error') }; }
  finally { clearTimeout(t); }
}

// אפל: הגרסה שמוצגת בחנות הישראלית
async function iosLive(app) {
  const r = await get(`${ITUNES}/lookup?id=${app.ios}&country=il&t=${NOW}`);
  const it = r.json && r.json.resultCount === 1 && r.json.results && r.json.results[0];
  if (!it) return { why: `no answer (HTTP ${r.status})` };
  if (it.bundleId !== app.pkg) return { why: 'answer is for another app' };
  if (!/^\d+(\.\d+){0,3}$/.test(String(it.version || ''))) return { why: 'version not readable' };
  return { value: String(it.version) };
}

// גוגל: אסימון קצר מועד מחשבון השירות (חתימה מקומית; המפתח לא יוצא מהשרת ולא מודפס)
async function googleToken() {
  let k;
  try { k = JSON.parse(fs.readFileSync(KEY, 'utf8')); } catch { return { why: 'key file not readable' }; }
  if (!k.client_email || !k.private_key) return { why: 'key file not a service account' };
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const iat = Math.floor(Date.now() / 1000);
  const body = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: k.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 600 });
  let sig;
  try { sig = crypto.createSign('RSA-SHA256').update(body).sign(k.private_key).toString('base64url'); } catch { return { why: 'key cannot sign' }; }
  const r = await get(GTOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + body + '.' + sig });
  if (r.status !== 200 || !r.json || !r.json.access_token) return { why: `no token (HTTP ${r.status})` };
  return { token: r.json.access_token };
}

// גוגל: קוד הגרסה שחי ב-production. רק מהדורות PUBLISHED; אם יש יותר מאחת (הפצה הדרגתית) לוקחים את הנמוכה.
async function androidLive(app, tok) {
  if (!tok.token) return { why: tok.why };
  const r = await get(`${PLAY}/androidpublisher/v3/applications/${app.pkg}/tracks/production/releases`, { headers: { Authorization: 'Bearer ' + tok.token } });
  if (r.status !== 200 || !r.json) return { why: `no answer (HTTP ${r.status})` };
  const live = (r.json.releases || []).filter((x) => x.releaseLifecycleState === 'RELEASE_LIFECYCLE_STATE_PUBLISHED')
    .map((x) => Math.max(0, ...(x.activeArtifacts || []).map((a) => Number(a.versionCode) || 0))).filter((n) => Number.isInteger(n) && n > 0);
  if (!live.length) return { why: 'no published release' };
  return { value: Math.min(...live), note: live.length > 1 ? `staged (${live.length} live releases)` : '' };
}

// שעות המתנה: גרסה חדשה מוכרזת רק אחרי שנראתה חיה ברציפות GRACE_H שעות. התצפית הראשונה מתקבלת מיד.
function settle(st, seen, newer) {
  if (!st || st.announced === undefined) return { announced: seen };
  if (!newer(seen, st.announced)) return { announced: st.announced };
  if (st.pending && st.pending.value === seen && NOW - st.pending.since >= GRACE_H * 3600e3) return { announced: seen };
  if (st.pending && st.pending.value === seen) return { announced: st.announced, pending: st.pending };
  return { announced: st.announced, pending: { value: seen, since: NOW } };
}

function writeAtomic(file, text, like) {
  const tmp = file + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, text, { mode: 0o644 });
  try { const s = fs.statSync(like); fs.chownSync(tmp, s.uid, s.gid); fs.chmodSync(tmp, 0o644); } catch { /* נשאר עם ברירת המחדל */ }
  fs.renameSync(tmp, file);
}

// בדיקת הקבצים שפורסמו: מבנה, כתובות חנות בלבד, ובעלות כמו שאר קבצי האתר
function verify() {
  let bad = 0;
  for (const app of APPS) {
    const dir = path.join(ROOT, app.dir), file = path.join(dir, 'app-version.json');
    let d, st, like;
    try { st = fs.statSync(file); } catch { say(`${app.key}: no file`); continue; }
    try { d = JSON.parse(fs.readFileSync(file, 'utf8')); like = fs.statSync(path.join(dir, 'index.html')); } catch { say(`${app.key}: BAD not readable`); bad++; continue; }
    const why = [];
    if (d === null || typeof d !== 'object' || Object.keys(d).some((k) => k !== 'ios' && k !== 'android') || Object.keys(d).length === 0) why.push('shape');
    if (d && d.ios && (/^\d+(\.\d+){0,3}$/.test(String(d.ios.version)) && d.ios.url === `https://apps.apple.com/il/app/id${app.ios}`) === false) why.push('ios');
    if (d && d.android && (Number.isInteger(d.android.versionCode) && d.android.versionCode > 0 && d.android.url === `https://play.google.com/store/apps/details?id=${app.pkg}`) === false) why.push('android');
    if (st.uid !== like.uid || st.gid !== like.gid) why.push('owner');
    if ((st.mode & 0o777) !== 0o644) why.push('mode');
    if (why.length) { say(`${app.key}: BAD ${why.join(',')}`); bad++; } else say(`${app.key}: ok ios ${d.ios ? d.ios.version : '-'} | android ${d.android ? d.android.versionCode : '-'}`);
  }
  const g = rkRead();
  if (g.state === 'none') say('rk: no gate file (nothing newer than the baseline yet)');
  else if (g.state === 'foreign') say('rk: manual gate file present (not ours) - left alone');
  else if (g.state === 'ours' && rkShapeOk(g.doc)) say(`rk: ok android ${g.doc.minBuild.android} | ios ${g.doc.minBuild.iosVersion || '-'}`);
  else { say('rk: BAD gate file'); bad++; }
  process.exitCode = bad ? 1 : 0;
}

// RK: קריאת קובץ השער הקיים. ours = אנחנו כתבנו אותו; foreign = מישהו אחר (לא נוגעים); none = אין; broken = שלנו ושבור
function rkRead() {
  const file = path.join(ROOT, RK.gate);
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); } catch { return { state: 'none' }; }
  let d = null; try { d = JSON.parse(raw); } catch { d = null; }
  if (d && typeof d === 'object' && d.by === 'app-version') return { state: 'ours', doc: d, raw };
  return { state: 'foreign', raw };
}
function rkShapeOk(d) {
  const m = d && d.minBuild;
  if (!m || typeof m !== 'object') return false;
  if (Object.keys(d).some((k) => k !== 'minBuild' && k !== 'by')) return false;
  if (Object.keys(m).some((k) => k !== 'ios' && k !== 'android' && k !== 'iosVersion')) return false;
  if (m.ios !== 1) return false;
  if (!(Number.isInteger(m.android) && m.android > 0)) return false;
  if (m.iosVersion !== undefined && !/^\d+(\.\d+){0,3}$/.test(String(m.iosVersion))) return false;
  return true;
}
// RK: מה אוכפים. קו הבסיס נקבע בתצפית הראשונה; אוכפים רק מה שגבוה ממנו (אלא אם קיים RK-ENFORCE-NOW).
async function rkGate(state, tok) {
  const file = path.join(ROOT, RK.gate), dir = path.dirname(file);
  if (!fs.existsSync(dir)) { say('rk: uploads folder not found - skipped'); return { wrote: 0, bad: 1 }; }
  const st = state.rk || {};
  const [i, a] = await Promise.all([iosLive(RK), androidLive(RK, tok)]);
  const next = { ios: st.ios, android: st.android, base: { ...(st.base || {}) } };
  if (i.value !== undefined) next.ios = settle(st.ios, i.value, (x, y) => cmp(x, y) > 0);
  if (a.value !== undefined) next.android = settle(st.android, a.value, (x, y) => x > y);
  if (next.base.ios === undefined && next.ios && next.ios.announced !== undefined) next.base.ios = next.ios.announced;
  if (next.base.android === undefined && next.android && next.android.announced !== undefined) next.base.android = next.android.announced;
  const now = fs.existsSync(path.join(HOME, 'RK-ENFORCE-NOW'));
  const iosV = next.ios && next.ios.announced !== undefined && (now || cmp(next.ios.announced, next.base.ios) > 0) ? next.ios.announced : undefined;
  const andC = next.android && next.android.announced !== undefined && (now || next.android.announced > next.base.android) ? next.android.announced : undefined;
  const wait = (p) => (p && p.pending ? ` (store shows ${p.pending.value}, announcing after ${Math.max(0, Math.ceil(GRACE_H - (NOW - p.pending.since) / 3600e3))}h)` : '');
  say(`rk: ios ${i.value !== undefined ? 'live ' + i.value : 'X ' + i.why} -> baseline ${next.base.ios !== undefined ? next.base.ios : '-'}, enforcing ${iosV !== undefined ? iosV : '-'}${wait(next.ios)} | android ${a.value !== undefined ? 'live ' + a.value + (a.note ? ' ' + a.note : '') : 'X ' + a.why} -> baseline ${next.base.android !== undefined ? next.base.android : '-'}, enforcing ${andC !== undefined ? andC : '-'}${wait(next.android)}${now ? ' [RK-ENFORCE-NOW]' : ''}`);
  state.rk = next;
  const bad = i.value === undefined || a.value === undefined ? 1 : 0;
  if (CHECK) return { wrote: 0, bad };
  if (iosV === undefined && andC === undefined) return { wrote: 0, bad };
  const cur = rkRead();
  if (cur.state === 'foreign') { say('rk: manual gate file present (not ours) - left alone'); return { wrote: 0, bad: 1 }; }
  const prev = cur.state === 'ours' && cur.doc.minBuild ? cur.doc.minBuild : {};
  // לא יורדים אף פעם: מה שכבר נאכף נשאר גם אם הערך החדש חסר
  const mb = { ios: 1, android: Math.max(andC || 1, Number.isInteger(prev.android) ? prev.android : 1) };
  const keepV = typeof prev.iosVersion === 'string' && /^\d+(\.\d+){0,3}$/.test(prev.iosVersion) ? prev.iosVersion : undefined;
  const v = iosV !== undefined && (keepV === undefined || cmp(iosV, keepV) > 0) ? iosV : keepV;
  if (v !== undefined) mb.iosVersion = v;
  const text = JSON.stringify({ minBuild: mb, by: 'app-version' }) + '\n';
  if (cur.raw === text) return { wrote: 0, bad };
  writeAtomic(file, text, dir);
  say(`rk: wrote ${RK.gate}`);
  return { wrote: 1, bad };
}

(async () => {
  if (VERIFY) { verify(); return; }
  if (fs.existsSync(path.join(HOME, 'PAUSE'))) { say('paused (PAUSE file exists) - nothing done'); return; }
  let state = {};
  try { state = JSON.parse(fs.readFileSync(STATE, 'utf8')) || {}; } catch { state = {}; }
  const tok = await googleToken();
  let wrote = 0, bad = 0;
  for (const app of APPS) {
    const dir = path.join(ROOT, app.dir), index = path.join(dir, 'index.html'), file = path.join(dir, 'app-version.json');
    if (!fs.existsSync(index)) { say(`${app.key}: site folder not found (${app.dir}) - skipped`); bad++; continue; }
    const st = state[app.key] || {};
    const [i, a] = await Promise.all([iosLive(app), androidLive(app, tok)]);
    const next = { ios: st.ios, android: st.android };
    if (i.value !== undefined) next.ios = settle(st.ios, i.value, (x, y) => cmp(x, y) > 0);
    if (a.value !== undefined) next.android = settle(st.android, a.value, (x, y) => x > y);
    if (i.value === undefined || a.value === undefined) bad++;
    const doc = {};
    if (next.ios && next.ios.announced !== undefined) doc.ios = { version: next.ios.announced, url: `https://apps.apple.com/il/app/id${app.ios}` };
    if (next.android && next.android.announced !== undefined) doc.android = { versionCode: next.android.announced, url: `https://play.google.com/store/apps/details?id=${app.pkg}` };
    const text = JSON.stringify(doc) + '\n';
    let cur = null; try { cur = fs.readFileSync(file, 'utf8'); } catch { cur = null; }
    const wait = (p) => (p && p.pending ? ` (store shows ${p.pending.value}, announcing after ${Math.max(0, Math.ceil(GRACE_H - (NOW - p.pending.since) / 3600e3))}h)` : '');
    say(`${app.key}: ios ${i.value !== undefined ? 'live ' + i.value : 'X ' + i.why} -> announced ${doc.ios ? doc.ios.version : '-'}${wait(next.ios)} | android ${a.value !== undefined ? 'live ' + a.value + (a.note ? ' ' + a.note : '') : 'X ' + a.why} -> announced ${doc.android ? doc.android.versionCode : '-'}${wait(next.android)}`);
    state[app.key] = next;
    if (CHECK) continue;
    if (Object.keys(doc).length && cur !== text) { writeAtomic(file, text, index); wrote++; say(`${app.key}: wrote ${app.dir}/app-version.json`); }
  }
  const g = await rkGate(state, tok); wrote += g.wrote; bad += g.bad;
  if (CHECK) { say('check only - nothing written'); return; }
  state._last = { at: new Date(NOW).toISOString(), wrote, problems: bad };
  fs.mkdirSync(HOME, { recursive: true });
  writeAtomic(STATE, JSON.stringify(state, null, 1) + '\n', HOME);
  try {
    const old = fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean) : [];
    fs.writeFileSync(LOG, old.concat(out.map((l) => new Date(NOW).toISOString() + ' ' + l)).slice(-400).join('\n') + '\n');
  } catch { /* יומן הוא לא תנאי */ }
  say(`done: files written ${wrote}, problems ${bad}`);
})().catch((e) => { console.log('failed: ' + String(e && e.message || e).slice(0, 200)); process.exitCode = 1; });
