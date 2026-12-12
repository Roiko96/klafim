b6022() {
  local R=${B6022_ROOT:-} H W CRON SHA=93d5b6c81f027cd414da6f047614d3c0ec50e37c5a29188fd908dbf328892d5a N TS KEYF rc v bad=0 s d u f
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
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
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
