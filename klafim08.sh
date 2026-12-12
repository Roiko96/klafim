# klafim08 · אתר גרסה 7: עמודי תוכן לגוגל ונתונים מובנים
# "הקלפים" הוא אתר סטטי: nginx מגיש קבצים מתיקייה אחת. אין קונטיינר, אין פורט, אין מסד נתונים.
# הקובץ הזה נוצר אוטומטית על ידי tools/mkblock.js. לא עורכים אותו ביד.
klafim08_run() {
  local DOM=klafim.roikodev.com C=94e85028aa52788ee01a0fe3d664e5a2586ec26e V=7 N=28 CARDS=776
  local ROOT=${KLAFIM_ROOT:-/srv/klafim} NGX=${KLAFIM_NGX:-/etc/nginx} RAW=${KLAFIM_RAW:-https://raw.githubusercontent.com/Roiko96/klafim}
  local TS BK PUB TMP OLD CONF LINK="" OTHER MAN f want got HAD_PUB="" HAD_CONF="" MADE_CONF="" L6="" SCHEME=http IP="" DNS="" PASS=0 BAD="" NOCERT="" TODO=""
  TS=$(date +%F-%H%M%S); BK=${KLAFIM_BK:-/root/backups}/klafim08-$TS; PUB=$ROOT/public; TMP=$ROOT/.new-$TS; OLD=$ROOT/.old-$TS
  echo "=================================================================="
  echo " klafim08 · מה: אתר גרסה 7: עמודי תוכן לגוגל ונתונים מובנים"
  echo " למה:  כדי שימצאו את המשחק בגוגל בחיפושים כמו שאלות לזוגות ושאלות לדייט ראשון"
  echo " נוגע רק ב: $ROOT וקובץ nginx אחד של $DOM (נוצר רק אם הוא עוד לא קיים)."
  echo " לא נוגע ב: tod, טריוויה, הילד איתי, EFS flow, RK CRM, לוח העיר, בתוקף, וההגדרות הכלליות של nginx."
  echo "=================================================================="

  # ---------- בדיקות לפני שנוגעים במשהו ----------
  [ "$(id -u)" = 0 ] || { echo "X צריך root. להריץ: sudo -i ואז להדביק שוב."; return 1; }
  [ -n "$ROOT" ] && [ "$ROOT" != / ] || { echo "X תיקיית יעד לא תקינה. לא שיניתי כלום."; return 1; }
  for f in curl sha256sum nginx; do command -v "$f" >/dev/null || { echo "X חסר $f בשרת. לא שיניתי כלום."; return 1; }; done
  nginx -t >/dev/null 2>&1 || { echo "X nginx -t נכשל עוד לפני שנגעתי. לא שיניתי כלום."; nginx -t; return 1; }
  if [ -d "$NGX/sites-available" ] && [ -d "$NGX/sites-enabled" ]; then
    CONF=$NGX/sites-available/$DOM; LINK=$NGX/sites-enabled/$DOM
  else
    CONF=$NGX/conf.d/$DOM.conf
  fi
  OTHER=$(grep -rlsE "server_name[^;]*[[:space:]]$DOM([[:space:];]|$)" "$NGX/sites-enabled" "$NGX/conf.d" 2>/dev/null | grep -vxF -e "$CONF" -e "$LINK" | head -1)
  [ -z "$OTHER" ] || { echo "X $DOM כבר מוגדר בקובץ nginx אחר: $OTHER. לא שיניתי כלום."; return 1; }
  if [ -f "$CONF" ]; then
    HAD_CONF=1
    grep -q "root $PUB;" "$CONF" || { echo "X קובץ ה-nginx של $DOM קיים אבל לא מגיש את $PUB. לא שיניתי כלום, לשלוח לי את הפלט."; return 1; }
  fi
  echo "    V בדיקות מקדימות עברו (root, nginx תקין, הדומיין לא מוגדר במקום אחר)"

  MAN=$(cat <<'KLAFIM_FILES'
aa7e3a0e5e3ce74b6639f5d537c7333df2d0d74d2d780b38baed280b4ea9f2de public/404.html
6b115493a5e76f24a175d6c7c31b805ab9a6db21fd5e492fec61d6a37c6853d2 public/accessibility.html
3ba8d28f4b3e9f09f7e78efabead473926c77603e82a1a1cbb88e81c615978bf public/app.css
1a7b3354a65f161a7961ce8342f283e4771e9947767ab46e58498fdcfb8ee296 public/app.js
9d16e6f8077746e0c0654ea88ea35645cd50fca9675c42f76bec7868c3d7b1ca public/cards1.js
e169624773883199897cd360edd632e06271364abce0f24d35f37ed55870aa22 public/cards2.js
8ea48be20984f1a733a8652b27c75c89d9c76ade7a6ffd3db0893b2e48328012 public/cards3.js
c4737b630065a4b4cc82d63412a92d66f21b783a32e8bd02ff714e999bbc1d78 public/cards4.js
b7cc25eef0732b388fb72d341279f8a834485825a9e9cb7523c60a93d8b8c1d1 public/engine.js
63ae1aa56e502ded41dc3143f44af0b9e3ef6b4be2bc00ffb3477b1a774d63fc public/googlee42653728a907f29.html
492c616b25bb099763c9a33ed0145a6d913cbd89488e69da48beda4d9f5d2732 public/icons/apple-touch-icon.png
e0ed003efa194a29a51b70222ed5b3cce84c6192c08b3409c418f4ff212c195f public/icons/badge-app-store-he.svg
8d15dc1036350d62443089bf1e284d99e5c1389b9baac10e7bf1de9f8e5c1a66 public/icons/badge-google-play-he.png
715019b1dfca2809c93f3ca0cc7fdf4fd55751909e1ca32a18cea43a65f01ef7 public/icons/icon-192.png
79e4961d415600aad5dde9a4a97efd5c3e9f7657c0339a389086f74bc59a92f1 public/icons/icon-512.png
d98ee29e4b4e73ad97b77419204efa4ccbb4033d599829fd960e62e2997de0a6 public/icons/icon-maskable-512.png
8290d899ca4464e837659a43eea1187f2eadfb09778f826a3a3e0253171a70d6 public/icons/icon.svg
3af80cf61a6211d565d8eab2c910e8e11ee5c5a518a1d6f72bdb16d3bc93834f public/icons/og.jpg
f757503fb8b981bd6e6fca4d3617c5691f8959558f33a254ccb080efb780c5b5 public/index.html
4f5c36372268577e6fde84ce2e2cf7ab9d8998b126a01546ff2119c9686fd862 public/manifest.json
b6c08ff988ea0faca161196ca60c09a6163cb2928df87777cafbb06044f8f174 public/mesimot-lezugot.html
223b90ce66c5e1d1dbe0e4d6ef286e15b10ede281a44e3c44eac0a1c4a910371 public/privacy.html
09817c593d0463c61906dafb0512b117e5aaca45ed0e243da3a10d9651608a16 public/robots.txt
64f8bf6b8aab2635003309dcf3a3864192cb39ad2dd487656340b34c21c01855 public/sheelot-ledate-rishon.html
d7483a911268c15671af02df492fbedd7622112a7abc640b31020f758e6f786d public/sheelot-lezugot.html
d22bf9b4336bacc9256f186ac4829d37a92f9340e5ed933f8719474935864a4a public/sitemap.xml
75b028fbffedc80fbc7d8c9342f26e045aae80fb77781657915628475ed14bf3 public/sw.js
a5d0ce999d438b5dde371a7889425f94e6993c2cae0a12cbd95be22072b0d1f2 public/terms.html
KLAFIM_FILES
)

  echo "--- 1/7 גיבוי -> $BK"
  mkdir -p "$BK" || { echo "X הגיבוי נכשל. לא שיניתי כלום."; return 1; }
  if [ -d "$PUB" ]; then HAD_PUB=1; cp -a "$PUB" "$BK/public" || { echo "X גיבוי האתר נכשל. לא שיניתי כלום."; return 1; }; fi
  if [ -n "$HAD_CONF" ]; then cp -a "$CONF" "$BK/nginx.conf" || { echo "X גיבוי קובץ ה-nginx נכשל. לא שיניתי כלום."; return 1; }; fi
  if [ -n "$HAD_PUB" ]; then echo "    V הגרסה הקודמת גובתה"; else echo "    V התקנה ראשונה: אין עדיין מה לגבות"; fi

  echo "--- 2/7 הורדה ואימות של $N קבצים (עוד לא נוגע באתר)"
  mkdir -p "$TMP" || { echo "X לא הצלחתי ליצור תיקייה זמנית. לא שיניתי כלום."; return 1; }
  while read -r want f; do
    mkdir -p "$TMP/$(dirname "${f#public/}")"
    curl -fsSL --max-time 40 "$RAW/$C/$f" -o "$TMP/${f#public/}" || { echo "X ההורדה נכשלה: $f. לא שיניתי כלום."; rm -rf "$TMP"; return 1; }
    got=$(sha256sum "$TMP/${f#public/}" | cut -d' ' -f1)
    [ "$got" = "$want" ] || { echo "X הקובץ $f לא תואם למקור. לא שיניתי כלום."; rm -rf "$TMP"; return 1; }
  done <<< "$MAN"
  [ "$(find "$TMP" -type f | wc -l)" = "$N" ] || { echo "X מספר הקבצים שירדו לא תואם. לא שיניתי כלום."; rm -rf "$TMP"; return 1; }
  echo "    V כל הקבצים ירדו ותואמים למקור (commit ${C:0:7})"

  # החזרה לאחור: מה שהיה לפני חוזר, ומה שלא היה נמחק. קובץ nginx מוסר רק אם הבלוק הזה יצר אותו.
  klafim08_revert() {
    rm -rf "$PUB"
    if [ -n "$HAD_PUB" ]; then
      if [ -d "$OLD" ]; then mv "$OLD" "$PUB"; else cp -a "$BK/public" "$PUB"; fi
      echo "V הגרסה הקודמת של האתר הוחזרה."
    else
      rmdir "$ROOT" 2>/dev/null; echo "V הוסרו הקבצים שהותקנו."
    fi
    if [ -n "$MADE_CONF" ]; then
      rm -f "$CONF"; [ -n "$LINK" ] && rm -f "$LINK"
      if nginx -t >/dev/null 2>&1; then systemctl reload nginx 2>/dev/null || nginx -s reload; echo "V קובץ ה-nginx שנוצר הוסר, ו-nginx חזר למצב שלפני. שאר האתרים לא הושפעו."; else echo "X nginx -t נכשל גם אחרי ההחזרה. לשלוח לי את הפלט:"; nginx -t; fi
    fi
  }

  echo "--- 3/7 התקנה ב-$PUB"
  find "$TMP" -type d -exec chmod 755 {} + && find "$TMP" -type f -exec chmod 644 {} + && chown -R root:root "$TMP" && chmod 755 "$ROOT" \
    || { echo "X קביעת ההרשאות נכשלה. לא שיניתי כלום."; rm -rf "$TMP"; return 1; }
  if [ -n "$HAD_PUB" ]; then mv "$PUB" "$OLD" || { echo "X לא הצלחתי להזיז את הגרסה הקודמת. לא שיניתי כלום."; rm -rf "$TMP"; return 1; }; fi
  mv "$TMP" "$PUB" || { echo "X ההתקנה נכשלה."; klafim08_revert; return 1; }
  echo "    V הקבצים במקום"

  echo "--- 4/7 קובץ nginx (רק $DOM)"
  if [ -n "$HAD_CONF" ]; then
    echo "    V הקובץ כבר קיים ומגיש את $PUB. לא נוגע בו."
  else
    [ -e /proc/net/if_inet6 ] && L6="listen [::]:80;"
    cat > "$CONF" <<KLAFIMNG
server {
    listen 80;
    $L6
    server_name $DOM;
    root $PUB;
    index index.html;
    charset utf-8;
    server_tokens off;

    add_header Content-Security-Policy "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "no-referrer" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
    add_header Strict-Transport-Security "max-age=15552000" always;

    expires -1;
    gzip on;
    gzip_types text/css text/javascript application/javascript application/json image/svg+xml;
    error_page 404 /404.html;

    location / {
        try_files \$uri \$uri/ =404;
    }
    location /icons/ {
        expires 7d;
    }
    location ~ /\.(?!well-known) {
        return 404;
    }
}
KLAFIMNG
    MADE_CONF=1
    [ -n "$LINK" ] && ln -sf "$CONF" "$LINK"
    if ! nginx -t 2>&1; then
      echo "X nginx -t נכשל עם הקובץ החדש. מחזיר לאחור."
      klafim08_revert; return 1
    fi
    echo "    V נוצר קובץ nginx חדש, ו-nginx -t תקין"
  fi
  systemctl reload nginx 2>/dev/null || nginx -s reload
  grep -q "ssl_certificate" "$CONF" && SCHEME=https

  echo "--- 5/7 בדיקה דרך nginx על השרת עצמו (auto-revert אם נכשל)"
  # הכתובת נקבעת ידנית, כדי שהבדיקה לא תהיה תלויה ב-DNS. כשיש תעודה היא נבדקת כרגיל.
  R() { curl -s --max-time 8 --resolve "$DOM:443:$1" --resolve "$DOM:80:$1" "${@:2}"; }
  klafim08_same() { # בודק שכל קובץ מוגש בדיוק כמו במקור
    local bad=0 w p g
    while read -r w p; do
      g=$(R "$1" "$2/${p#public/}" | sha256sum | cut -d' ' -f1)
      [ "$g" = "$w" ] || { bad=$((bad+1)); echo "      לא מוגש כמו במקור: ${p#public/}"; }
    done <<< "$MAN"
    [ "$bad" = 0 ]
  }
  sleep 1
  if ! R 127.0.0.1 "$SCHEME://$DOM/" | grep -q "app.js?v=$V\"" || ! klafim08_same 127.0.0.1 "$SCHEME://$DOM"; then
    echo "X nginx לא מגיש את הגרסה החדשה כמו שצריך. מחזיר לאחור."
    klafim08_revert
    [ -z "$MADE_CONF" ] && { systemctl reload nginx 2>/dev/null || nginx -s reload; }
    return 1
  fi
  rm -rf "$OLD"
  echo "    V nginx מגיש את גרסה $V, וכל $N הקבצים זהים למקור"

  echo "--- 6/7 DNS ותעודת HTTPS"
  IP=$(curl -s4 --max-time 6 https://api.ipify.org || true)
  DNS=$(curl -s --max-time 6 -H 'accept: application/dns-json' "https://cloudflare-dns.com/dns-query?name=$DOM&type=A" | grep -o '"data":"[0-9.]*"' | head -1 | cut -d'"' -f4)
  [ -n "$DNS" ] || DNS=$(curl -s --max-time 6 "https://dns.google/resolve?name=$DOM&type=A" | grep -o '"data":"[0-9.]*"' | head -1 | cut -d'"' -f4)
  [ -n "$DNS" ] || DNS=$(getent ahostsv4 "$DOM" 2>/dev/null | awk 'NR==1{print $1}')
  echo "    IP של השרת: ${IP:-לא זוהה} | $DOM מצביע אל: ${DNS:-אין רשומה}"
  if [ "$SCHEME" = https ]; then
    echo "    V כבר יש תעודה מוגדרת, לא נוגע"
  elif [ -z "$IP" ] || [ "$IP" != "$DNS" ]; then
    NOCERT="ה-DNS של $DOM לא מצביע לשרת הזה"; TODO="ב-Cloudflare: A | klafim | ${IP:-168.231.79.3} | DNS only (ענן אפור), ואז להדביק שוב את אותו בלוק. הוא ימשיך מכאן."
  elif ! command -v certbot >/dev/null; then
    NOCERT="certbot לא מותקן בשרת"; TODO="לשלוח לי את הפלט."
  else
    cp -a "$CONF" "$BK/nginx.pre-certbot"
    if certbot --nginx -d "$DOM" --non-interactive --redirect --keep-until-expiring && nginx -t >/dev/null 2>&1; then
      systemctl reload nginx 2>/dev/null || nginx -s reload
      SCHEME=https; echo "    V התעודה הותקנה, ו-HTTP מפנה ל-HTTPS"
    else
      echo "X certbot נכשל (השגיאה למעלה). מחזיר את קובץ ה-nginx למצב שלפני התעודה."
      cp -a "$BK/nginx.pre-certbot" "$CONF"
      if nginx -t >/dev/null 2>&1; then systemctl reload nginx 2>/dev/null || nginx -s reload; echo "V האתר נשאר ב-HTTP. שאר האתרים לא הושפעו."; else echo "X nginx -t נכשל גם אחרי ההחזרה. לשלוח לי את הפלט:"; nginx -t; fi
      NOCERT="certbot נכשל"; TODO="לחכות שתי דקות ולהדביק שוב את אותו בלוק. אם זה נכשל שוב, לשלוח לי את הפלט."
    fi
  fi

  echo "--- 7/7 אימות דרך הכתובת החיצונית של השרת"
  ok() { echo "    V $1"; PASS=$((PASS+1)); }
  bad() { echo "    X $1"; BAD=1; }
  if [ -n "$NOCERT" ] || [ -z "$IP" ]; then
    echo "    ! מדלג על הבדיקות מבחוץ: עדיין אין HTTPS ($NOCERT)"
  else
    [ "$(R "$IP" -o /dev/null -w '%{http_code}' "https://$DOM/")" = 200 ] && ok "https://$DOM חי, עם תעודה תקפה" || bad "https://$DOM לא עונה 200"
    R "$IP" "https://$DOM/" | grep -q '<title>הקלפים' && ok "העמוד הראשי נטען (גרסה $V)" || bad "העמוד הראשי לא נטען"
    klafim08_same "$IP" "https://$DOM" && ok "כל $N הקבצים מוגשים וזהים למקור ($CARDS קלפים)" || bad "יש קובץ שלא מוגש כמו במקור"
    R "$IP" -I "https://$DOM/" | grep -qi "^content-security-policy:.*script-src 'self'" && ok "כותרות האבטחה מוגשות (CSP)" || bad "כותרת ה-CSP חסרה"
    R "$IP" "https://$DOM/terms.html" | grep -q '<h1>תנאי שימוש</h1>' && ok "עמודי המידע מוגשים" || bad "עמודי המידע לא מוגשים"
    [ "$(R "$IP" -o /dev/null -w '%{http_code}' "https://$DOM/no-such-page")" = 404 ] && ok "כתובת שלא קיימת מחזירה 404" || bad "כתובת שלא קיימת לא מחזירה 404"
    [ "$(R "$IP" -o /dev/null -w '%{http_code}' "http://$DOM/")" = 301 ] && ok "HTTP מפנה ל-HTTPS" || bad "HTTP לא מפנה ל-HTTPS"
  fi
  [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 https://trivia.roikodev.com/api/health)" = 200 ] && ok "טריוויה ממשיכה לעבוד כרגיל" || bad "trivia.roikodev.com לא ענה 200, לבדוק"
  [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 https://tod.roikodev.com/api/health)" = 200 ] && ok "אמת או חובה ממשיך לעבוד כרגיל" || bad "tod.roikodev.com לא ענה 200, לבדוק"
  echo "    עברו $PASS בדיקות"
  unset -f R ok bad klafim08_same klafim08_revert

  echo "=================================================================="
  if [ -n "$NOCERT" ]; then
    echo " בוצע חלקית: האתר מותקן ו-nginx מגיש אותו, אבל עדיין בלי HTTPS ($NOCERT). גיבוי ב-$BK"
    echo " נשאר: $TODO"
  elif [ -n "$BAD" ]; then
    echo " בוצע חלקית: האתר מותקן, אבל יש בדיקה שנכשלה (מסומנת ב-X). גיבוי ב-$BK"
    echo " נשאר: לשלוח לי את הפלט."
  else
    echo " בוצע: שלושה עמודי תוכן מתוך הקלפים של רמה 1, נתונים מובנים בעמוד הבית, באנר האפליקציה בספארי, מפת אתר עם שבעה עמודים · https://$DOM · גיבוי ב-$BK"
    echo " נשאר: אותו מנוע לטריוויה ולאמת או חובה; לבדוק ב-Search Console בעוד שבוע שהעמודים נסרקו"
  fi
  echo " רעיונות להמשך: עמוד שאלות לזוגות נשואים; עמוד קלפי צחוקים; קישור הדדי בין שלושת המשחקים"
  echo " ביטול מלא: rm -f $CONF $LINK; rm -rf $ROOT; nginx -t && systemctl reload nginx"
  echo "=================================================================="
}
klafim08_run
