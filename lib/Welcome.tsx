import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Text, StyleSheet } from 'react-native';
import { C } from './theme';
import { LOGO_URI } from './logoData';
import { MESSAGES } from './welcomeMessages';

export default function Welcome({ onDone }: { onDone: () => void }) {
  const [msg] = useState(() => MESSAGES[Math.floor(Math.random() * MESSAGES.length)]);
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const t = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => onDone());
    }, 2200);
    return () => clearTimeout(t);
  }, []);

  return (
    <Animated.View style={[s.wrap, { opacity: fade }]}>
      <Image source={{ uri: LOGO_URI }} style={s.logo} resizeMode="contain" />
      <Text style={s.brand}>Baada</Text>
      <Text style={s.msg}>{msg}</Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 32, zIndex: 10 },
  logo: { width: 160, height: 160 },
  brand: { color: C.tan, fontSize: 34, fontWeight: '700', marginTop: 8, letterSpacing: 1 },
  msg: { color: C.muted, fontSize: 18, textAlign: 'center', marginTop: 12, lineHeight: 26, fontStyle: 'italic' },
});
