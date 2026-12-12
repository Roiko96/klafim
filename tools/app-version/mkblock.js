#!/usr/bin/env node
// בונה את הבלוק להדבקה בשרת: הסקריפט ארוז (gzip + base64) בתוך הבלוק, עם sha256 לאימות. הרצה: node tools/app-version/mkblock.js > b6022.sh
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const src = fs.readFileSync(path.join(__dirname, 'publish.js'));
const b64 = zlib.gzipSync(src, { level: 9 }).toString('base64').replace(/(.{76})/g, '$1\n').trim();
const out = fs.readFileSync(path.join(__dirname, 'block.tpl.sh'), 'utf8').replace('__SHA__', crypto.createHash('sha256').update(src).digest('hex')).replace('__B64__', b64);
if (out.includes('\x21')) { console.error('the block contains an exclamation mark'); process.exit(1); }
process.stdout.write(out);
