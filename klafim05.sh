# klafim05 · ה-build הראשון של האפליקציה "הקלפים" לשתי החנויות (גרסה 1.0.0, build 1 בשתיהן).
# מה: מושך את קוד האפליקציה לשרת, מריץ את הבדיקות, מחבר את הפרויקט ל-Expo, ושולח build לאנדרואיד ולאייפון.
# למה: האתר באוויר והאפליקציה נבדקה. build 1 הוא זה שמוגש לאפל ולגוגל. הבנייה רצה אצל Expo.
# לא נוגע באתר, לא ב-nginx ולא באפליקציות אחרות. עובד רק בתיקייה /srv/klafim-app.
# הרצה חוזרת בטוחה: build מספר 1 שכבר נשלח לא נשלח שוב.
klafim05_run() {
  local C=5b66091037e610f9b0b0f0ddecdb5b3c0c098c8d APPJSON_SHA=c1f3d2dcebd07f56f6176fcdaa75ddc90ac503300026491bbd8b47b472ee45a3 BN=1
  local APP=${KLAFIM_APP:-/srv/klafim-app} REPO=${KLAFIM_REPO:-https://github.com/Roiko96/klafim.git} SITE=${KLAFIM_SITE:-https://klafim.roikodev.com}
  local LOG=/root/klafim05.log M WHO PID OLDPID GOT N1 N2 N3 R AST AURL IST RC=9 SENT_A SENT_I i
  M=$APP/mobile; : > "$LOG"
  echo "=================================================================="
  echo " klafim05 · מה: ה-build הראשון של האפליקציה לשתי החנויות (1.0.0, build 1 באפל ובגוגל)"
  echo " למה:  זה ה-build שמוגש ל-App Store ול-Google Play: 776 קלפים, 4 רמות, אותו משחק כמו באתר"
  echo " נוגע רק ב: $APP (קוד האפליקציה). האתר לא משתנה."
  echo "=================================================================="
  [ "$(id -u)" = 0 ] || { echo "X צריך root. לא שיניתי כלום."; return 1; }

  echo "--- 1/7 תנאים מוקדמים"
  for i in git node npm eas curl; do command -v "$i" >/dev/null 2>&1 || { echo "    X חסר הכלי $i בשרת. לא שיניתי כלום."; return 1; }; done
  if ! curl -s --max-time 8 "$SITE/" | grep -q 'app\.js?v=4"' || ! curl -s --max-time 8 "$SITE/privacy.html" | grep -q 'אפליקציית'; then
    echo "    X האתר לא בגרסה 4 (מדיניות הפרטיות צריכה להתייחס לאפליקציה לפני ההגשה)."
    echo "      מריצים קודם את klafim04. לא שיניתי כלום."; return 1
  fi
  echo "    V האתר בגרסה 4, ומדיניות הפרטיות מתייחסת לאפליקציה"
  WHO=$(eas whoami 2>/dev/null | head -1)
  [ -n "$WHO" ] || { echo "    X לא מחובר ל-Expo. מריצים: eas login   ואז שוב את הבלוק. לא שיניתי כלום."; return 1; }
  echo "    V מחובר ל-Expo בתור: $WHO"

  echo "--- 2/7 קוד האפליקציה -> $APP (גרסה ${C:0:7})"
  if [ -d "$APP/.git" ]; then
    OLDPID=$(cd "$M" 2>/dev/null && node scripts/project-id.js 2>/dev/null)
    git -C "$APP" fetch --quiet origin >>"$LOG" 2>&1
  else
    git clone --quiet "$REPO" "$APP" >>"$LOG" 2>&1 || { echo "    X ההורדה מ-GitHub נכשלה. פרטים ב-$LOG"; return 1; }
  fi
  git -C "$APP" checkout --quiet --force --detach "$C" >>"$LOG" 2>&1
  GOT=$(git -C "$APP" rev-parse HEAD 2>/dev/null)
  if [ "$GOT" != "$C" ] || [ "$(sha256sum "$M/app.json" | cut -d' ' -f1)" != "$APPJSON_SHA" ]; then
    echo "    X קוד האפליקציה לא תואם לגרסה המצופה. build לא נשלח. פרטים ב-$LOG"; return 1
  fi
  [ "$(node -e 'const e=require(process.argv[1]).expo;console.log(e.version+"|"+e.ios.buildNumber+"|"+e.android.versionCode)' "$M/app.json")" = "1.0.0|$BN|$BN" ] || { echo "    X מספר ה-build בקוד הוא לא $BN בשתי הפלטפורמות. build לא נשלח."; return 1; }
  echo "    V הקוד תואם למקור · גרסה 1.0.0, build מספר $BN לאייפון ולאנדרואיד"

  echo "--- 3/7 התקנת חבילות ובדיקות (כמה דקות)"
  (cd "$M" && timeout 1200 npm ci --no-audit --no-fund >>"$LOG" 2>&1) || { echo "    X התקנת החבילות נכשלה. build לא נשלח. פרטים ב-$LOG"; tail -5 "$LOG" | sed 's/^/      /'; return 1; }
  echo "    V החבילות הותקנו"
  (cd "$M" && node scripts/sync-data.js --check >>"$LOG" 2>&1) && { N1=1; echo "    V הקלפים והחוקים באפליקציה זהים לאתר ($(grep -o '[0-9]* קלפים' "$LOG" | tail -1))"; } || echo "    X הקלפים באפליקציה שונים מהאתר"
  (cd "$M" && timeout 400 npx tsc --noEmit >>"$LOG" 2>&1) && { N2=1; echo "    V בדיקת טיפוסים עברה"; } || echo "    X בדיקת טיפוסים נכשלה"
  (cd "$M" && CI=1 timeout 400 npx jest --ci >>"$LOG" 2>&1) && { N3=1; echo "    V בדיקות מנוע המשחק עברו ($(grep -o 'Tests: .*' "$LOG" | tail -1))"; } || echo "    X בדיקות מנוע המשחק נכשלו"
  [ "$N1$N2$N3" = 111 ] || { echo "    X בדיקה נכשלה, לא שולחת build. פרטים ב-$LOG"; return 1; }

  echo "--- 4/7 חיבור הפרויקט ל-Expo"
  PID=$(cd "$M" && node scripts/project-id.js 2>/dev/null)
  if [ -z "$PID" ] && [ -n "$OLDPID" ]; then (cd "$M" && node scripts/project-id.js set "$OLDPID" >/dev/null 2>&1); PID=$(cd "$M" && node scripts/project-id.js 2>/dev/null); fi
  if [ -z "$PID" ]; then
    (cd "$M" && EAS_NO_VCS=1 eas init --non-interactive --force >>"$LOG" 2>&1)
    PID=$(cd "$M" && node scripts/project-id.js 2>/dev/null)
  fi
  if [ -z "$PID" ]; then
    echo "    החיבור האוטומטי לא הצליח. Expo ישאל עכשיו אם ליצור את הפרויקט roikodev/klafim: עונים Y."
    (cd "$M" && EAS_NO_VCS=1 eas init)
    PID=$(cd "$M" && node scripts/project-id.js 2>/dev/null)
  fi
  [ -n "$PID" ] || { echo "    X הפרויקט לא חובר ל-Expo. build לא נשלח. לשלוח לי את הפלט."; return 1; }
  echo "    V מזהה הפרויקט ב-Expo: $PID"

  # מה כבר נשלח בעבר עם מספר build $BN (כדי לא לשלוח את אותו build פעמיים)
  klafim05_state() { (cd "$M" && EAS_NO_VCS=1 eas build:list --platform "$1" --app-build-version "$BN" --limit 5 --json --non-interactive 2>/dev/null) | BN="$BN" node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const b=JSON.parse(s).filter((x)=>x.appBuildVersion==null||String(x.appBuildVersion)===process.env.BN)[0];const a=b.artifacts||{};console.log(b.status+"|"+(a.applicationArchiveUrl||a.buildUrl||"")+"|"+b.id)}catch(e){console.log("NONE||")}})'; }

  echo "--- 5/7 build לאנדרואיד (AAB)"
  R=$(klafim05_state android); AST=${R%%|*}
  case "$AST" in
    NEW|IN_QUEUE|IN_PROGRESS|FINISHED) SENT_A=1; echo "    V build $BN לאנדרואיד כבר קיים אצל Expo (מצב: $AST). לא שולחת שוב." ;;
    *)
      echo "    זו אפליקציה חדשה, ולכן Expo ישאל אם ליצור מפתח חתימה חדש לאנדרואיד (Generate a new Android Keystore): עונים Y."
      echo "    המפתח נשמר אצל Expo, וכל build עתידי ישתמש בו."
      (cd "$M" && EAS_NO_VCS=1 eas build --platform android --profile production --no-wait) && SENT_A=1 || echo "    X ה-build לאנדרואיד לא נשלח. ממשיכה לאייפון." ;;
  esac

  echo "--- 6/7 build לאייפון, ושליחה ל-App Store Connect"
  R=$(klafim05_state ios); IST=${R%%|*}
  case "$IST" in
    NEW|IN_QUEUE|IN_PROGRESS|FINISHED) SENT_I=1; RC=0; echo "    V build $BN לאייפון כבר קיים אצל Expo (מצב: $IST). לא שולחת שוב."
      echo "      אם הוא עוד לא הגיע ל-App Store Connect: cd $M && EAS_NO_VCS=1 eas submit --platform ios --profile production --latest" ;;
    *)
      echo "    Expo יבקש להתחבר לחשבון Apple (Apple ID, סיסמה וקוד אימות). הפרטים מוקלדים רק כאן בשרת."
      echo "    תעודת הפצה (Distribution Certificate): להשתמש בקיימת (Reuse). פרופיל (Provisioning Profile): ליצור חדש, כי זו אפליקציה חדשה (Y)."
      echo "    אם Expo שואל אם ליצור את האפליקציה ב-App Store Connect: עונים Y."
      echo "    הבנייה לוקחת 20 עד 40 דקות, ובסוף ה-build עולה לבד ל-App Store Connect (TestFlight)."
      echo "    אפשר להשאיר את החלון פתוח. גם אם הוא נסגר, הבנייה ממשיכה אצל Expo."
      (cd "$M" && EAS_NO_VCS=1 eas build --platform ios --profile production --auto-submit); RC=$?
      [ "$RC" = 0 ] && SENT_I=1 ;;
  esac

  echo "--- 7/7 מחכה ל-AAB של אנדרואיד (עד 40 דקות)"
  AST=""; AURL=""
  if [ -n "$SENT_A" ]; then
    for i in $(seq 1 ${KLAFIM_WAIT:-80}); do
      R=$(klafim05_state android); AST=${R%%|*}; AURL=$(echo "$R" | cut -d'|' -f2)
      case "$AST" in FINISHED|ERRORED|CANCELED) break ;; esac
      sleep 30
    done
  fi
  R=$(klafim05_state ios); IST=${R%%|*}
  unset -f klafim05_state

  echo "=================================================================="
  echo " מזהה הפרויקט ב-Expo: $PID"
  if [ "$RC" = 0 ] && [ "$IST" = FINISHED ]; then echo " אייפון: build $BN נבנה. V  (אם השליחה ל-App Store Connect הצליחה, כתוב על זה למעלה)"
  else echo " אייפון: מצב ה-build: ${IST:-לא נשלח} (קוד $RC). לשלוח לי את הפלט."; fi
  if [ "$AST" = FINISHED ] && [ -n "$AURL" ]; then echo " אנדרואיד: build $BN מוכן. V"; echo " קובץ ה-AAB להעלאה ל-Google Play:"; echo "   $AURL"
  else echo " אנדרואיד: מצב ה-build: ${AST:-לא נשלח}. לשלוח לי את הפלט."; fi
  echo "------------------------------------------------------------------"
  if [ -n "$SENT_A" ] && [ -n "$SENT_I" ]; then echo " בוצע: build $BN נשלח לבנייה אצל Expo לשתי הפלטפורמות (commit ${C:0:7}). האתר לא השתנה."
  else echo " בוצע חלקית: לא כל ה-builds נשלחו (אנדרואיד: $([ -n "$SENT_A" ] && echo נשלח || echo "לא נשלח"), אייפון: $([ -n "$SENT_I" ] && echo נשלח || echo "לא נשלח")). אפשר להדביק שוב את אותו בלוק."; fi
  echo " נשאר: לשלוח לי את כל הפלט, ולנסות את האפליקציה באייפון דרך TestFlight."
  echo "       אני פותחת את האפליקציה ב-Play Console וממלאת את עמודי החנות בשתי החנויות. את קובץ ה-AAB תעלה אתה, כשאגיד."
  echo " רעיונות להמשך: תגי החנויות באתר אחרי האישור · חיבור Expo לגוגל כדי שה-AAB יעלה לבד בפעם הבאה."
  echo " חזרה לאחור: אין מה להחזיר בשרת. build שנשלח אפשר לבטל ב-expo.dev. פרטים ב-$LOG"
  echo "=================================================================="
}
klafim05_run
