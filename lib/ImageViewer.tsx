import { useEffect } from 'react';
import { Modal, Image, Pressable, Text, View, StyleSheet } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';

type Props = { uri: string | null; onClose: () => void; onShare?: () => void };

export default function ImageViewer({ uri, onClose, onShare }: Props) {
  const scale = useSharedValue(1);
  const saved = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);

  useEffect(() => {
    scale.value = 1; saved.value = 1; x.value = 0; y.value = 0; sx.value = 0; sy.value = 0;
  }, [uri]);

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = Math.min(6, Math.max(1, saved.value * e.scale));
    })
    .onEnd(() => {
      saved.value = scale.value;
      if (scale.value <= 1) {
        x.value = withTiming(0); y.value = withTiming(0); sx.value = 0; sy.value = 0;
      }
    });

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      if (scale.value > 1) {
        x.value = sx.value + e.translationX;
        y.value = sy.value + e.translationY;
      }
    })
    .onEnd(() => {
      sx.value = x.value; sy.value = y.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1) {
        scale.value = withTiming(1); saved.value = 1;
        x.value = withTiming(0); y.value = withTiming(0); sx.value = 0; sy.value = 0;
      } else {
        scale.value = withTiming(2.5); saved.value = 2.5;
      }
    });

  const gesture = Gesture.Exclusive(doubleTap, Gesture.Simultaneous(pinch, pan));
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  return (
    <Modal visible={!!uri} animationType="fade" onRequestClose={onClose}>
      <GestureHandlerRootView style={s.root}>
        {uri && (
          <GestureDetector gesture={gesture}>
            <Animated.View style={[s.fill, animStyle]}>
              <Image source={{ uri }} style={s.img} resizeMode="contain" />
            </Animated.View>
          </GestureDetector>
        )}
        <View style={s.top}>
          <Pressable onPress={onClose} style={s.btn}><Text style={s.btnT}>✕  Close</Text></Pressable>
          {onShare && <Pressable onPress={onShare} style={s.btn}><Text style={s.btnT}>↗ Share</Text></Pressable>}
        </View>
        <Text style={s.hint}>Pinch or double-tap to zoom</Text>
      </GestureHandlerRootView>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  fill: { flex: 1, justifyContent: 'center' },
  img: { width: '100%', height: '100%' },
  top: { position: 'absolute', top: 48, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  btn: { backgroundColor: 'rgba(43,29,24,0.85)', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20 },
  btnT: { color: '#EBDCC3', fontSize: 15 },
  hint: { position: 'absolute', bottom: 40, alignSelf: 'center', color: '#B39B7E', fontSize: 13 },
});
