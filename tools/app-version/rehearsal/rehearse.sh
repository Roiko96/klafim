# חזרה על b6022 מול שרת מדומה. שימוש: bash rehearse.sh <scenario>
SC=$1; HERE=$(cd "$(dirname "$0")" && pwd); R=$(mktemp -d); PORT=$((20000 + RANDOM % 20000))
for d in srv/klafim/public srv/trivia/public srv/tod/public srv/tokef/web; do mkdir -p "$R/$d"; echo '<html>' > "$R/$d/index.html"; done
chown 1000:1000 "$R/srv/trivia/public/index.html" "$R/srv/tod/public/index.html"
mkdir -p "$R/etc/cron.d" "$R/root/RK-CRM/frontend" "$R/bin"
node -e 'const c=require("crypto");const {privateKey}=c.generateKeyPairSync("rsa",{modulusLength:2048});require("fs").writeFileSync(process.argv[1],JSON.stringify({client_email:"t@x.iam.gserviceaccount.com",private_key:privateKey.export({type:"pkcs8",format:"pem"})}))' "$R/root/RK-CRM/frontend/pc-api-key.json"
# curl מדומה: מגיש את הקובץ מהתיקייה של האתר (או HTML אם SC=notserved)
cat > "$R/bin/curl" <<CURL
#!/bin/bash
for a in "\$@"; do case "\$a" in https://*) url=\$a;; esac; done
h=\${url#https://}; h=\${h%%/*}
case "\$h" in klafim.roikodev.com) d=/srv/klafim/public;; trivia.roikodev.com) d=/srv/trivia/public;; tod.roikodev.com) d=/srv/tod/public;; rashum.org) d=/srv/tokef/web;; esac
if [ "$SC" = notserved ] && [ "\$h" = tod.roikodev.com ]; then echo '<html>home page'; else cat "$R\$d/app-version.json" 2>/dev/null; fi
CURL
chmod +x "$R/bin/curl"
READY="$R/ready"; PLAY_STATUS=200; [ "$SC" = google403 ] && PLAY_STATUS=403
PORT=$PORT READY=$READY PLAY_STATUS=$PLAY_STATUS node "$HERE/stores.js" & SP=$!
for i in $(seq 1 50); do [ -f "$READY" ] && break; sleep 0.1; done
export B6022_ROOT=$R APPVER_ROOT=$R APPVER_ITUNES=http://127.0.0.1:$PORT APPVER_GTOKEN=http://127.0.0.1:$PORT/token APPVER_PLAY=http://127.0.0.1:$PORT PATH="$R/bin:$PATH"
BLOCK=/home/claude/blocks/b6022.sh
case "$SC" in
  cut) head -c 6000 "$BLOCK" > "$R/cut.sh"; printf '\nB64\n}; b6022\n' >> "$R/cut.sh"; sed -n '/^b6022() {/,/^B64$/p' "$BLOCK" | sed '60,80d' > "$R/cut.sh"; sed -n '/^B64$/,$p' "$BLOCK" | tail -n +2 >> "$R/cut.sh"; BLOCK="$R/cut.sh";;
  crash) mkdir -p "$R/opt/app-version/state.json";;
  existing) echo '{"ios":{"version":"0.1","url":"https://apps.apple.com/il/app/id6840268200"}}' > "$R/srv/trivia/public/app-version.json";;
esac
bash "$BLOCK" > "$R/out1" 2>&1; echo "rc1=$?" >> "$R/out1"
[ "$SC" = twice ] && { bash "$BLOCK" > "$R/out2" 2>&1; echo "rc2=$?" >> "$R/out2"; }
kill $SP 2>/dev/null; wait $SP 2>/dev/null
cat "$R/out1"; [ -f "$R/out2" ] && { echo "######## second paste"; grep -E "^===|ok |X |app-version.json (exists|none)|files written" "$R/out2"; }
echo "######## left on the fake server:"
(cd "$R" && find srv opt etc/cron.d -type f | sort | while read f; do echo "  $f $(stat -c '%u:%g %a' "$f")"; done; echo "  cron: $(cat etc/cron.d/app-version 2>/dev/null | tail -1)")
grep -rl "SECRET-TOKEN-VALUE\|PRIVATE KEY" "$R/out1" "$R/opt" "$R/root/b6022" 2>/dev/null | sed 's/^/  SECRET LEAK in /'
echo "ROOT=$R"
