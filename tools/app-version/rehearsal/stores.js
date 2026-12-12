// חנויות מדומות לחזרה על b6022
const http = require('http'), crypto = require('crypto'), fs = require('fs');
const IOS = { 6842601387: ['com.roikodev.klafim', '1.0'], 6840268200: ['com.roikodev.trivia', '1.0.0'], 6840018175: ['com.roikodev.tod', '1.0.0'], 6794474906: ['com.roikodev.betokef', '1.1.21'] };
const PLAY = { 'com.roikodev.klafim': [1, 2], 'com.roikodev.trivia': [3, 4], 'com.roikodev.tod': [5, 6], 'com.roikodev.betokef': [33, 34] };
const PS = Number(process.env.PLAY_STATUS || 200);
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); const send = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (u.pathname === '/lookup') { const a = IOS[u.searchParams.get('id')]; return send(200, a ? { resultCount: 1, results: [{ bundleId: a[0], version: a[1] }] } : { resultCount: 0, results: [] }); }
  if (u.pathname === '/token') return send(200, { access_token: 'SECRET-TOKEN-VALUE' });
  const m = u.pathname.match(/applications\/([^/]+)\/tracks\/production\/releases$/);
  if (m) { if (PS !== 200) return send(PS, {}); const p = PLAY[m[1]] || []; return send(200, { releases: [{ releaseLifecycleState: 'RELEASE_LIFECYCLE_STATE_PUBLISHED', activeArtifacts: [{ versionCode: p[0] }] }, { releaseLifecycleState: 'RELEASE_LIFECYCLE_STATE_IN_REVIEW', activeArtifacts: [{ versionCode: p[1] }] }] }); }
  send(404, {});
}).listen(Number(process.env.PORT), '127.0.0.1', () => fs.writeFileSync(process.env.READY, 'up'));
