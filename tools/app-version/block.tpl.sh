b6022() {
  local R=${B6022_ROOT:-} H W CRON SHA=__SHA__ N TS KEYF rc v bad=0 s d u f
  H=$R/opt/app-version; W=$R/root/b6022; CRON=$R/etc/cron.d/app-version; KEYF=$R/root/RK-CRM/frontend/pc-api-key.json
  TS=$(date +%Y%m%d-%H%M%S); N=$(command -v node)
  echo "=== b6022 | $(TZ=Asia/Jerusalem date '+%d.%m.%Y %H:%M') | live store versions -> app-version.json (klafim, trivia, tod, betokef)"
  echo "    what: a small job that asks Apple and Google which version is live, and writes it next to each site."
  echo "    why:  the forced-update screen inside the apps reads this file. Only new files; nothing existing is changed."
  [ -n "$N" ] || { echo "X node not found. Nothing changed."; return 1; }
  [ -d "$R/etc/cron.d" ] || { echo "X /etc/cron.d not found. Nothing changed."; return 1; }
  mkdir -p "$W/bak-$TS" "$W/new" || { echo "X cannot create $W. Nothing changed."; return 1; }

  echo; echo "--- 1) before"
  echo "    node: $("$N" -v 2>/dev/null) | cron: $(systemctl is-active cron 2>/dev/null || echo unknown) | google key readable: $([ -r "$KEYF" ] && echo yes || echo NO)"
  for d in /srv/klafim/public /srv/trivia/public /srv/tod/public /srv/tokef/web; do
    echo "    $d: index $([ -f "$R$d/index.html" ] && echo yes || echo NO) | owner $(stat -c '%u:%g' "$R$d/index.html" 2>/dev/null) | app-version.json $([ -f "$R$d/app-version.json" ] && echo exists || echo none)"
    [ -f "$R$d/app-version.json" ] && cp -p "$R$d/app-version.json" "$W/bak-$TS/$(echo "$d" | tr / _).json"
  done
  [ -f "$H/publish.js" ] && cp -p "$H/publish.js" "$W/bak-$TS/publish.js"
  [ -f "$H/state.json" ] && cp -p "$H/state.json" "$W/bak-$TS/state.json"
  [ -f "$CRON" ] && cp -p "$CRON" "$W/bak-$TS/cron"

  echo; echo "--- 2) unpack and verify the script"
  base64 -d > "$W/publish.js.gz" <<'B64'
__B64__
B64
  gunzip -c "$W/publish.js.gz" > "$W/new/publish.js" 2>/dev/null
  s=$(sha256sum "$W/new/publish.js" 2>/dev/null | cut -d' ' -f1)
  [ "$s" = "$SHA" ] || { echo "X the script did not arrive whole (paste was cut). Nothing changed. Paste the block again."; return 1; }
  "$N" --check "$W/new/publish.js" || { echo "X node cannot read the script. Nothing changed."; return 1; }
  echo "    ok: sha256 matches, syntax fine"

  echo; echo "--- 3) dry check (asks the stores, writes nothing)"
  timeout 50 "$N" "$W/new/publish.js" --check 2>&1 | sed 's/^/    /'

  echo; echo "--- 4) install and first run"
  mkdir -p "$H" && install -m 755 "$W/new/publish.js" "$H/publish.js" || { echo "X install failed. Nothing else changed."; return 1; }
  timeout 50 "$N" "$H/publish.js" > "$W/run.out" 2>&1; rc=$?
  sed 's/^/    /' "$W/run.out"

  echo; echo "--- 5) sanity of the published files"
  "$N" "$H/publish.js" --verify > "$W/verify.out" 2>&1; v=$?
  sed 's/^/    /' "$W/verify.out"

  if [ "$rc" -ne 0 ] || [ "$v" -ne 0 ]; then
    echo; echo "X run rc=$rc verify rc=$v. Reverting to the state before this block."
    for d in /srv/klafim/public /srv/trivia/public /srv/tod/public /srv/tokef/web; do
      f="$W/bak-$TS/$(echo "$d" | tr / _).json"
      if [ -f "$f" ]; then cp -p "$f" "$R$d/app-version.json"; else rm -f "$R$d/app-version.json"; fi
    done
    if [ -f "$W/bak-$TS/publish.js" ]; then cp -p "$W/bak-$TS/publish.js" "$H/publish.js"; else rm -f "$H/publish.js"; fi
    if [ -f "$W/bak-$TS/state.json" ]; then cp -p "$W/bak-$TS/state.json" "$H/state.json"; else rm -f "$H/state.json"; fi
    echo "    reverted. Cron was not touched. Send me this output."
    return 1
  fi

  echo; echo "--- 6) hourly schedule"
  printf '%s\n' '# b6022: live store versions -> app-version.json (forced-update screen in the apps). Pause: touch /opt/app-version/PAUSE' "17 * * * * root $N /opt/app-version/publish.js >/dev/null 2>&1" > "$CRON" && chmod 644 "$CRON"
  echo "    $(grep -c publish.js "$CRON") line in $CRON: every hour at :17"

  echo; echo "--- 7) from outside (what the apps will read)"
  for u in klafim.roikodev.com:/srv/klafim/public trivia.roikodev.com:/srv/trivia/public tod.roikodev.com:/srv/tod/public rashum.org:/srv/tokef/web; do
    d=${u#*:}; u=${u%%:*}
    if [ -f "$R$d/app-version.json" ]; then
      if curl -s --max-time 8 "https://$u/app-version.json?t=$TS" 2>/dev/null | cmp -s - "$R$d/app-version.json"; then echo "    ok   https://$u/app-version.json : $(cat "$R$d/app-version.json" | cut -c1-150)"
      else bad=$((bad+1)); echo "    X    https://$u/app-version.json does not return the file (got: $(curl -s --max-time 8 "https://$u/app-version.json?t=$TS" 2>/dev/null | head -c 60 | tr -d '\n'))"; fi
    else bad=$((bad+1)); echo "    X    $u: no file was written (see step 4)"; fi
  done

  echo; echo "=== b6022 end | $(TZ=Asia/Jerusalem date '+%H:%M') | $([ "$bad" -eq 0 ] && echo 'ALL 4 SERVED' || echo "$bad OF 4 NOT SERVED - send me the output")"
  echo "    stores:  apple answered for $(grep -c 'ios live' "$W/run.out") of 4 | google answered for $(grep -c 'android live' "$W/run.out") of 4  (an app without an answer keeps its last value; android missing = that app is not checked on android yet)"
  echo "    done:    script in /opt/app-version, state and log there too, hourly run at :17, backup of what was there in $W/bak-$TS"
  echo "    remains: the screen itself reaches users only in new app builds (1.1.1 / 1.2.1) - waiting for Roi's yes on the cost"
  echo "    undo:    rm /etc/cron.d/app-version /opt/app-version/publish.js  (the json files are harmless without the job)"
}; b6022; type ac >/dev/null 2>&1 && ac
