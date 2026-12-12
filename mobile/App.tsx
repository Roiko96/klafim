// הקלפים · האפליקציה. אותו משחק ואותם קלפים כמו באתר, בלי שרת ובלי חשבונות: הכול נשמר על המכשיר בלבד.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { UpdateGate } from './src/ui/UpdateGate';
import { scheduleOnRN } from 'react-native-worklets';
import K, { Card, Game, LEVELS, TOTAL, decks } from './src/game';
import { C, HL, LV, SITE, SPRING } from './src/theme';
import { Glass } from './src/ui/Glass';
import { Sheet } from './src/ui/Sheet';

type Screen = 'boot' | 'gate' | 'home' | 'game';
type Seen = Record<string, string[]>;
const buzz = (kind: 'tap' | 'done') => { if (Platform.OS === 'web') return; try { if (kind === 'done') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); else Haptics.selectionAsync(); } catch { /* בלי רטט */ } };
const save = (k: string, v: string) => { AsyncStorage.setItem(k, v).catch(() => {}); };
const open = (path: string) => { Linking.openURL(path.startsWith('http') ? path : SITE + path).catch(() => {}); };
const secLabel = (s: number) => (s === 60 ? 'דקה' : s === 120 ? 'שתי דקות' : s + ' שניות') + ' · להפעיל';

function Btn({ title, onPress, kind = 'primary', color, testID, small }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'soft'; color?: string; testID?: string; small?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.btn, small && s.btnSmall, kind === 'primary' && { backgroundColor: color || LV[1] }, kind === 'ghost' && s.btnGhost, kind === 'soft' && s.btnSoft, pressed && s.pressed]}>
      <Text style={[s.btnT, small && s.btnSmallT, kind === 'primary' && { color: C.dark }]} maxFontSizeMultiplier={1.3}>{title}</Text>
    </Pressable>
  );
}

function Radio({ checked, onPress, title, desc, emoji, tag, color, testID, half }: { checked: boolean; onPress: () => void; title: string; desc: string; emoji?: string; tag?: string; color: string; testID: string; half?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked }} accessibilityLabel={`${title}. ${desc}`} onPress={onPress} style={[s.radio, half && s.half, checked && { borderColor: color, backgroundColor: C.soft }]}>
      <View style={[s.dot, checked && { borderColor: color }]}>{checked ? <View style={[s.dotIn, { backgroundColor: color }]} /> : null}</View>
      {emoji ? <Text style={s.emoji} accessible={false}>{emoji}</Text> : null}
      <View style={s.radioT}>
        <View style={s.rowC}><Text style={s.radioTitle}>{title}</Text>{tag ? <Text style={s.tagSmall}>{tag}</Text> : null}</View>
        <Text style={s.radioDesc}>{desc}</Text>
      </View>
    </Pressable>
  );
}

function Timer({ secs, color }: { secs: number; color: string }) {
  const [left, setLeft] = useState<number | null>(null); // null = לא רץ, 0 = נגמר
  const iv = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (iv.current) { clearInterval(iv.current); iv.current = null; } };
  useEffect(() => stop, []);
  const toggle = () => {
    if (iv.current) { stop(); setLeft(null); return; }
    const end = Date.now() + secs * 1000;
    setLeft(secs);
    iv.current = setInterval(() => {
      const l = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(l);
      if (l <= 0) { stop(); buzz('done'); AccessibilityInfo.announceForAccessibility('הזמן נגמר'); }
    }, 250);
  };
  const run = left !== null && left > 0;
  const label = left === null ? secLabel(secs) : left > 0 ? `${left} · לעצור` : 'הזמן נגמר';
  return (
    <Pressable testID="timer" accessibilityRole="button" accessibilityLabel={'שעון: ' + label} onPress={toggle} style={[s.timer, { borderColor: color }, run && { backgroundColor: color }, left === 0 && s.timerDone]}>
      <Text style={[s.timerT, run && { color: C.dark }]} maxFontSizeMultiplier={1.3}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('boot');
  const [names, setNames] = useState(['', '']);
  const [mode, setMode] = useState(0);
  const [fresh, setFresh] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const [card, setCard] = useState<Card | null>(null);
  const [err, setErr] = useState('');
  const [how, setHow] = useState(false);
  const [toast, setToast] = useState('');
  const g = useRef<Game | null>(null);
  const seen = useRef<Seen>({});
  const savedRaw = useRef<unknown>(null);
  const n2 = useRef<TextInput>(null);
  const [dockH, setDockH] = useState(132);
  const W = useWindowDimensions().width;
  const calm = useReducedMotion(); // מי שביקש פחות תנועה: בלי כניסות, קפיצים ומעופים
  const enter = useSharedValue(1); // כניסת קלף חדש: 0 עד 1
  const tx = useSharedValue(0); // כמה הקלף זז הצידה עם האצבע
  const toastT = useRef<ReturnType<typeof setTimeout> | null>(null);

  // טעינה מהמכשיר: אישור גיל, שמות, בחירות, קלפים שנראו ומשחק שמור
  useEffect(() => {
    AsyncStorage.multiGet(['klf_ok', 'klf_names', 'klf_mode', 'klf_new', 'klf_seen', 'klf_game']).then((rows) => {
      const m: Record<string, string | null> = {}; rows.forEach(([k, v]) => { m[k] = v; });
      const j = (k: string): unknown => { try { return JSON.parse(m[k] || 'null'); } catch { return null; } };
      const nm = j('klf_names'); if (Array.isArray(nm) && nm.length === 2) setNames([String(nm[0] || ''), String(nm[1] || '')]);
      setMode(Number(m.klf_mode) || 0); setFresh(m.klf_new === '1');
      const sn = j('klf_seen'); if (sn && typeof sn === 'object') seen.current = sn as Seen;
      savedRaw.current = j('klf_game'); setHasSaved(!!K.restore(savedRaw.current, decks));
      setScreen(m.klf_ok === '1' ? 'home' : 'gate');
    }).catch(() => setScreen('gate'));
  }, []);

  const say = useCallback((msg: string) => {
    setToast(msg); AccessibilityInfo.announceForAccessibility(msg);
    if (toastT.current) clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(''), 3000);
  }, []);

  const show = useCallback((c: Card, animate: boolean) => {
    const cur = g.current; if (!cur) return;
    if (cur.reshuffled) seen.current[cur.reshuffled] = []; // החפיסה של הרמה נגמרה והתערבבה מחדש
    const list = seen.current[c.level] = seen.current[c.level] || [];
    if (!list.includes(c.id)) list.push(c.id);
    save('klf_seen', JSON.stringify(seen.current)); save('klf_game', JSON.stringify(cur));
    savedRaw.current = JSON.parse(JSON.stringify(cur)); setHasSaved(true);
    setCard(c);
    tx.value = 0;
    if (animate && !calm) { enter.value = 0; enter.value = withTiming(1, { duration: 300 }); } else enter.value = 1;
    if (cur.up) say(`עולים רמה: ${LEVELS[cur.up].emoji} ${LEVELS[cur.up].name}`);
    AccessibilityInfo.announceForAccessibility((c.type === 't' ? 'קלף לשניכם. ' : `התור של ${c.name}. `) + K.TYPES[c.type] + '. ' + c.text);
  }, [calm, enter, tx, say]);

  const start = () => {
    const a = names[0].trim().slice(0, 14), b = names[1].trim().slice(0, 14);
    save('klf_names', JSON.stringify([a, b])); save('klf_mode', String(mode)); save('klf_new', fresh ? '1' : '0');
    if (!a || !b) { setErr('כותבים שני שמות, כדי שהקלפים ידעו למי לפנות.'); AccessibilityInfo.announceForAccessibility('כותבים שני שמות'); return; }
    setErr('');
    g.current = K.newGame({ names: [a, b], mode, fresh, seen: seen.current }, decks, Math.random);
    setScreen('game'); show(K.next(g.current, decks, Math.random), false);
  };
  const resume = () => {
    const r = K.restore(savedRaw.current, decks); const c = r && K.view(r, decks);
    if (!r || !c) { setHasSaved(false); return; }
    g.current = r; setScreen('game'); show(c, false);
  };
  const next = () => { if (g.current) { buzz('tap'); show(K.next(g.current, decks, Math.random), true); } };
  const skip = () => { if (g.current) show(K.skip(g.current, decks, Math.random), true); };
  const level = (l: number) => { const cur = g.current; if (!cur || cur.level === l) return; show(K.setLevel(cur, l, decks, Math.random), true); say(`עברתם לרמה: ${LEVELS[l].emoji} ${LEVELS[l].name}`); };
  // הקלף עוקב אחרי האצבע. משחררים רחוק מספיק או בתנופה: הקלף עף החוצה ועוברים לקלף הבא. אחרת הוא חוזר למקום.
  const swipe = Gesture.Pan().activeOffsetX([-14, 14]).failOffsetY([-14, 14])
    .onUpdate((e) => { tx.value = e.translationX; })
    .onEnd((e) => {
      if (Math.abs(tx.value) > W * 0.28 || Math.abs(e.velocityX) > 900) {
        const out = (tx.value >= 0 ? 1 : -1) * W * 1.2;
        tx.value = withTiming(out, { duration: calm ? 0 : 180 }, (fin) => { if (fin) scheduleOnRN(next); });
      } else tx.value = calm ? 0 : withSpring(0, SPRING);
    });
  const cardStyle = useAnimatedStyle(() => ({
    opacity: enter.value * interpolate(Math.abs(tx.value), [0, W], [1, 0.35], 'clamp'),
    transform: [{ translateX: tx.value }, { translateY: (1 - enter.value) * 16 }, { rotate: `${(tx.value / W) * 8}deg` }],
  }));
  const share = () => { Share.share({ message: `הקלפים: משחק קלפים זוגי, נועז בדיוק כמה שתבחרו ${SITE}/` }).catch(() => {}); };

  // המסך נשאר דולק בזמן המשחק, וכפתור "חזרה" של אנדרואיד מחזיר למסך הראשי
  useEffect(() => {
    if (screen !== 'game') return;
    activateKeepAwakeAsync('klafim').catch(() => {});
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setScreen('home'); return true; });
    return () => { sub.remove(); deactivateKeepAwake('klafim').catch(() => {}); };
  }, [screen]);

  const cur = g.current;
  const lv = screen === 'game' && cur ? cur.level : 1;
  const acc = LV[lv];

  const howTo = (
    <Sheet visible={how} onClose={() => setHow(false)} testID="how"
      head={(close) => (
        <View style={s.sheetHead}><Text style={s.h2} accessibilityRole="header">איך משחקים</Text>
          <Pressable testID="how-x" accessibilityRole="button" accessibilityLabel="סגירה" onPress={close} style={s.icon}><Text style={s.iconT}>✕</Text></Pressable></View>
      )}>
      {(close) => (<>
        <ScrollView style={s.howScroll}>
            {['יושבים קרוב. בכל תור אחד מכם פותח קלף.',
              'שאלה: עונים בכנות. וידוי: מספרים משהו מהעבר, בלי להתחמק. משימה: מבצעים. ביחד: קלף לשניכם. צחוקים: בשביל לשחרר.',
              'רק הכרתם? בוחרים "רק הכרנו" במסך הראשי, והקלפים לא יניחו שיש לכם עבר משותף.',
              'קלף עם שעון? לוחצים על השעון, והוא סופר בשבילכם.',
              'לקלף הבא: לוחצים "הקלף הבא", או מחליקים את הקלף הצידה.',
              'לא מתאים עכשיו? לוחצים "דילוג". בלי הסברים ובלי פרצופים.',
              `ארבע רמות חום: ✨ ניצוץ, 🌶️ חום, 🔥 אש, 😈 בלי בלמים. ב"מסע מלא" עולים רמה כל ${K.STEP} קלפים, ותמיד אפשר לעבור רמה בכפתורים שלמעלה.`,
              'משחקים רק מה שנעים לשניכם. עוצרים מתי שרוצים, והמשחק זוכר איפה הייתם.'].map((t, i) => (
              <Text key={i} style={s.howLi}>{i + 1}. {t}</Text>))}
        </ScrollView>
        <Btn testID="how-close" title="הבנו, ממשיכים" onPress={close} />
      </>)}
    </Sheet>
  );

  let body: React.ReactNode = null;
  if (screen === 'gate') {
    body = (
      <View style={s.gate} testID="gate">
        <Logo />
        <Text style={s.h1} accessibilityRole="header">הקלפים</Text>
        <Text style={s.lead}>משחק קלפים זוגי, עם תוכן נועז למבוגרים.</Text>
        <Text style={s.age}>הכניסה מגיל 18 ומעלה בלבד.</Text>
        <Btn testID="enter" title="אנחנו מעל 18, נכנסים" onPress={() => { save('klf_ok', '1'); setScreen('home'); }} />
        <Text style={s.consent}>בכניסה מסכימים ל<Text accessibilityRole="link" style={s.link} onPress={() => open('/terms.html')}>תנאי השימוש</Text> ול<Text accessibilityRole="link" style={s.link} onPress={() => open('/privacy.html')}>מדיניות הפרטיות</Text>.</Text>
        <Text style={s.consent}>עוד לא בני 18? האפליקציה לא מיועדת לכם, וצריך לסגור אותה.</Text>
      </View>
    );
  } else if (screen === 'home') {
    body = (
      <ScrollView contentContainerStyle={s.home} keyboardShouldPersistTaps="handled" testID="home">
        <View style={s.top}><Logo /><Text style={s.h1} accessibilityRole="header">הקלפים</Text><Text style={s.sub}>משחק קלפים זוגי. נועז בדיוק כמה שתבחרו.</Text></View>
        {hasSaved ? <Btn testID="resume" title="ממשיכים מאיפה שעצרנו" onPress={resume} /> : null}
        <Text style={s.legend}>מי משחק?</Text>
        <View style={s.pair}>
          <TextInput testID="n1" style={s.input} value={names[0]} onChangeText={(t) => setNames([t, names[1]])} maxLength={14} placeholder="שם ראשון" placeholderTextColor={C.mute} accessibilityLabel="שם ראשון" returnKeyType="next" autoCorrect={false} onSubmitEditing={() => n2.current?.focus()} submitBehavior="submit" />
          <Text style={s.amp} accessible={false}>+</Text>
          <TextInput testID="n2" ref={n2} style={s.input} value={names[1]} onChangeText={(t) => setNames([names[0], t])} maxLength={14} placeholder="שם שני" placeholderTextColor={C.mute} accessibilityLabel="שם שני" returnKeyType="done" autoCorrect={false} onSubmitEditing={start} />
        </View>
        {err ? <Text testID="err" style={s.err} accessibilityRole="alert">{err}</Text> : null}
        <Text style={s.legend}>מה אתם?</Text>
        <View style={s.rowGap} accessibilityRole="radiogroup">
          <Radio half testID="who-0" checked={!fresh} onPress={() => setFresh(false)} title="כבר זוג" desc="מכירים היטב" color={LV[2]} />
          <Radio half testID="who-1" checked={fresh} onPress={() => setFresh(true)} title="רק הכרנו" desc="דייטים ראשונים" color={LV[2]} />
        </View>
        <Text style={s.legend}>איפה מתחילים?</Text>
        <View style={s.colGap} accessibilityRole="radiogroup">
          <Radio testID="mode-0" checked={mode === 0} onPress={() => setMode(0)} emoji="🎢" title="מסע מלא" tag="מומלץ" desc="מתחילים רגוע, ומתחממים מרמה לרמה" color={LV[0]} />
          {[1, 2, 3, 4].map((l) => <Radio key={l} testID={'mode-' + l} checked={mode === l} onPress={() => setMode(l)} emoji={LEVELS[l].emoji} title={LEVELS[l].name} desc={LEVELS[l].desc} color={LV[l]} />)}
        </View>
        <Btn testID="start" title={hasSaved ? 'משחק חדש' : 'מתחילים'} kind={hasSaved ? 'ghost' : 'primary'} onPress={start} />
        <View style={s.rowGap}><View style={s.flex}><Btn small kind="soft" testID="howto" title="איך משחקים" onPress={() => setHow(true)} /></View><View style={s.flex}><Btn small kind="soft" testID="share" title="שיתוף" onPress={share} /></View></View>
        <Text style={s.stat}>{TOTAL} קלפים · 4 רמות · הכול נשאר על המכשיר שלכם</Text>
        <Text style={s.legal}>
          <Text accessibilityRole="link" style={s.legalA} onPress={() => open('/privacy.html')}>מדיניות פרטיות</Text> · <Text accessibilityRole="link" style={s.legalA} onPress={() => open('/terms.html')}>תנאי שימוש</Text> · <Text accessibilityRole="link" style={s.legalA} onPress={() => open('/accessibility.html')}>הצהרת נגישות</Text>
        </Text>
        <Text style={s.legal}>פיתוח - <Text accessibilityRole="link" style={s.legalA} onPress={() => open('https://roikodev.com')}>roikodev.com</Text></Text>
      </ScrollView>
    );
  } else if (screen === 'game' && cur && card) {
    const where = `${LEVELS[lv].emoji} ${LEVELS[lv].name}` + (cur.mode === 0 && lv < 4 ? ` · קלף ${Math.min(cur.n, K.STEP)} מתוך ${K.STEP}` : '');
    const parts = card.raw.split('{b}');
    body = (
      <View style={s.game} testID="game">
        <View style={s.bar}>
          <Pressable testID="home-x" accessibilityRole="button" accessibilityLabel="חזרה למסך הראשי" onPress={() => setScreen('home')} style={s.icon}><Text style={s.iconT}>✕</Text></Pressable>
          <View style={s.chips} accessibilityLabel="רמת החום">
            {[1, 2, 3, 4].map((l) => (
              <Pressable key={l} testID={'chip-' + l} accessibilityRole="button" accessibilityLabel={LEVELS[l].name} accessibilityState={{ selected: l === lv }} onPress={() => level(l)} style={[s.chip, l === lv && { backgroundColor: LV[l], borderColor: LV[l] }]}>
                <Text style={s.chipE}>{LEVELS[l].emoji}</Text>{l === lv ? <Text style={s.chipN} maxFontSizeMultiplier={1.2}>{LEVELS[l].name}</Text> : null}
              </Pressable>))}
          </View>
          <Pressable testID="howto" accessibilityRole="button" accessibilityLabel="איך משחקים" onPress={() => setHow(true)} style={s.icon}><Text style={s.iconT}>?</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={[s.stage, { paddingBottom: dockH + 12 }]}>
          <Text testID="turn" style={s.turn}>{card.type === 't' ? 'קלף לשניכם' : <>התור של <Text style={[s.turnB, { color: acc }]}>{card.name}</Text></>}</Text>
          <GestureDetector gesture={swipe}>
          <Animated.View testID="card" style={[s.card, { borderTopColor: acc }, cardStyle]}>
            <Text testID="tag" style={[s.tag, card.type === 'c' && s.tagC]}>{K.TYPES[card.type]}</Text>
            <Text testID="card-text" style={s.ctext} maxFontSizeMultiplier={1.5}>
              {parts.map((p, i) => <React.Fragment key={i}>{i > 0 ? <Text style={[s.cname, { backgroundColor: HL[lv] }]}>{card.partner}</Text> : null}{p}</React.Fragment>)}
            </Text>
            <Text testID="where" style={s.cnum}>{where}</Text>
          </Animated.View>
          </GestureDetector>
          <View style={s.tslot}>{card.secs ? <Timer key={card.id} secs={card.secs} color={acc} /> : null}</View>
        </ScrollView>
        <Glass testID="dock" style={s.dock} onLayout={(e) => setDockH(Math.round(e.nativeEvent.layout.height))}>
          <View style={s.actions}><View style={s.flex}><Btn testID="skip" kind="ghost" title="דילוג" onPress={skip} /></View><View style={s.flex2}><Btn testID="next" title="הקלף הבא" color={acc} onPress={next} /></View></View>
          <Text style={s.hint}>משחקים רק מה שנעים לשניכם. כל קלף אפשר לדלג.</Text>
        </Glass>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={s.flex}>
    <SafeAreaProvider>
      <StatusBar style="light" />
      <UpdateGate url={SITE + '/app-version.json'} bg={C.bg} ink={C.ink} mute={C.mute} accent={LV[1]} onAccent={C.dark}>
      <SafeAreaView style={s.root}>
        {body}
        {toast ? <View style={s.toast} pointerEvents="none"><Text testID="toast" style={s.toastT}>{toast}</Text></View> : null}
      </SafeAreaView>
      {howTo}
      </UpdateGate>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// הסמל של המשחק, מצויר מצורות פשוטות: שני קלפים, ולב על הקדמי
function Logo() {
  return (
    <View style={s.logo} accessible={false}>
      <View style={[s.lcard, s.lback]} />
      <View style={[s.lcard, s.lfront]}><Text style={s.lheart}>♥</Text></View>
    </View>
  );
}

// גדלי הטקסט לפי סולם הטקסט של iOS: שום טקסט מתחת ל-13, בלי חצאי נקודות, ולטקסט שנשבר לכמה שורות יש גובה שורה מפורש (כמו ב-iOS: 15/20, 17/22).
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  flex: { flex: 1 }, flex2: { flex: 2 },
  rowC: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowGap: { flexDirection: 'row', gap: 8 }, colGap: { gap: 8 },
  pressed: { opacity: 0.85 },
  btn: { minHeight: 54, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'transparent' },
  btnGhost: { borderColor: C.line }, btnSoft: { backgroundColor: C.soft },
  btnSmall: { minHeight: 46 },
  btnT: { color: C.ink, fontSize: 18, fontWeight: '700', textAlign: 'center' }, btnSmallT: { fontSize: 16, fontWeight: '600' },
  h1: { color: C.ink, fontSize: 42, fontWeight: '800', textAlign: 'center' },
  h2: { color: C.ink, fontSize: 23, fontWeight: '700' },
  logo: { width: 84, height: 84, alignSelf: 'center' },
  lcard: { position: 'absolute', width: 40, height: 56, borderRadius: 9 },
  lback: { left: 14, top: 18, backgroundColor: '#3a1d42', borderWidth: 2.5, borderColor: LV[4], transform: [{ rotate: '-12deg' }] },
  lfront: { left: 34, top: 12, backgroundColor: C.card, transform: [{ rotate: '9deg' }], alignItems: 'center', justifyContent: 'center' },
  lheart: { color: LV[3], fontSize: 24, lineHeight: 28 },
  gate: { flex: 1, justifyContent: 'center', padding: 18, gap: 14 },
  lead: { color: C.ink, fontSize: 19, lineHeight: 26, textAlign: 'center' },
  age: { color: LV[1], fontSize: 17, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  consent: { color: C.mute, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  link: { color: LV[1], textDecorationLine: 'underline' },
  home: { padding: 18, gap: 12, paddingBottom: 28 },
  top: { alignItems: 'center', gap: 2, marginTop: 4, marginBottom: 4 },
  sub: { color: C.mute, fontSize: 17, lineHeight: 22, textAlign: 'center' },
  legend: { color: C.ink, fontSize: 17, fontWeight: '700', marginTop: 4 },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minWidth: 0, minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.soft, color: C.ink, fontSize: 18, textAlign: 'center', paddingHorizontal: 10 },
  amp: { color: LV[2], fontSize: 20, fontWeight: '800' },
  err: { color: C.err, fontSize: 16, lineHeight: 21 },
  radio: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1.5, borderColor: C.line },
  half: { flex: 1, minHeight: 56, paddingHorizontal: 12, gap: 10 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  dotIn: { width: 11, height: 11, borderRadius: 6 },
  emoji: { fontSize: 24, width: 34, textAlign: 'center' },
  radioT: { flex: 1, minWidth: 0 },
  radioTitle: { color: C.ink, fontSize: 17, fontWeight: '700' },
  radioDesc: { color: C.mute, fontSize: 15, lineHeight: 20 },
  tagSmall: { backgroundColor: LV[1], color: C.dark, fontSize: 13, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: 'hidden' },
  stat: { color: C.mute, fontSize: 15, lineHeight: 20, textAlign: 'center', marginTop: 4 },
  legal: { color: C.mute, fontSize: 15, textAlign: 'center', lineHeight: 26 },
  legalA: { color: C.mute, textDecorationLine: 'underline' },
  game: { flex: 1, paddingHorizontal: 18, paddingTop: 10, gap: 8 },
  dock: { position: 'absolute', left: 12, right: 12, bottom: 8, borderRadius: 28, padding: 10, gap: 8 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  iconT: { color: C.ink, fontSize: 18, fontWeight: '700' },
  chips: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  chip: { minHeight: 44, minWidth: 44, paddingHorizontal: 10, borderRadius: 22, borderWidth: 1.5, borderColor: C.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  chipE: { fontSize: 16 }, chipN: { color: C.dark, fontSize: 15, fontWeight: '800' },
  stage: { flexGrow: 1, justifyContent: 'center', gap: 12, paddingVertical: 8 },
  turn: { color: C.mute, fontSize: 18, textAlign: 'center' }, turnB: { fontWeight: '800' },
  card: { backgroundColor: C.card, borderRadius: 26, borderTopWidth: 8, padding: 20, paddingBottom: 16, minHeight: 300, gap: 10, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 10 },
  tag: { alignSelf: 'flex-start', backgroundColor: C.cink, color: C.card, fontSize: 14, fontWeight: '800', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, overflow: 'hidden' },
  tagC: { backgroundColor: '#7a1f4d' },
  ctext: { flexGrow: 1, color: C.cink, fontSize: 25, lineHeight: 38, fontWeight: '600', textAlign: 'center', textAlignVertical: 'center', paddingVertical: 18 },
  cname: { fontWeight: '800' },
  cnum: { color: '#6a5370', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  tslot: { minHeight: 54, alignItems: 'center', justifyContent: 'center' },
  timer: { minHeight: 48, paddingHorizontal: 22, borderRadius: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  timerDone: { borderStyle: 'dashed' },
  timerT: { color: C.ink, fontSize: 17, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10 },
  hint: { color: C.mute, fontSize: 14, lineHeight: 19, textAlign: 'center' },
  howScroll: { flexGrow: 0 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  howLi: { color: C.ink, fontSize: 17, lineHeight: 26, marginBottom: 8 },
  toast: { position: 'absolute', top: 70, left: 0, right: 0, alignItems: 'center' },
  toastT: { backgroundColor: C.ink, color: C.dark, fontSize: 16, fontWeight: '700', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 22, overflow: 'hidden' },
});
