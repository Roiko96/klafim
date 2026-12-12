// גיליון תחתון שעוקב אחרי האצבע: מושכים את הידית למטה והוא יורד איתה; משחררים מעבר לסף והוא נסגר, אחרת חוזר למקום.
import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { C, SPRING_SHEET } from '../theme';

export function Sheet({ visible, onClose, head, children, testID }: { visible: boolean; onClose: () => void; head: (close: () => void) => React.ReactNode; children: (close: () => void) => React.ReactNode; testID?: string }) {
  const H = useWindowDimensions().height;
  const calm = useReducedMotion();
  const y = useSharedValue(H);
  const [shown, setShown] = useState(visible);

  useEffect(() => {
    if (!visible) return;
    setShown(true);
    y.value = H;
    y.value = calm ? 0 : withSpring(0, SPRING_SHEET);
  }, [visible, H, calm, y]);

  const done = useCallback(() => { setShown(false); onClose(); }, [onClose]);
  const close = useCallback(() => {
    if (calm) { done(); return; }
    y.value = withTiming(H, { duration: 200 }, (fin) => { if (fin) scheduleOnRN(done); });
  }, [H, calm, done, y]);

  const drag = Gesture.Pan()
    .onUpdate((e) => { y.value = Math.max(0, e.translationY); })
    .onEnd((e) => {
      if (y.value > 110 || e.velocityY > 900) y.value = withTiming(H, { duration: calm ? 0 : 180 }, (fin) => { if (fin) scheduleOnRN(done); });
      else y.value = calm ? 0 : withSpring(0, SPRING_SHEET);
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, H], [1, 0], 'clamp') }));

  return (
    <Modal visible={shown} transparent animationType="none" statusBarTranslucent onRequestClose={close}>
      <GestureHandlerRootView style={s.fill}>
        <Animated.View style={[s.dim, dimStyle]}><Pressable style={s.fill} accessibilityLabel="סגירה" onPress={close} /></Animated.View>
        <Animated.View style={[s.wrap, sheetStyle]}>
          <SafeAreaView edges={['bottom']} style={s.sheet} testID={testID}>
            <GestureDetector gesture={drag}>
              <View collapsable={false}>
                <View style={s.grab} accessible={false} />
                {head(close)}
              </View>
            </GestureDetector>
            {children(close)}
          </SafeAreaView>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  dim: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(10,4,14,0.72)' },
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '88%' },
  sheet: { backgroundColor: C.bg2, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingBottom: 20, gap: 10 },
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginTop: 8, marginBottom: 10 },
});
