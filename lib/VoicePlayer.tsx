import { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import { C } from './theme';

export function fmt(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function VoicePlayer({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri);
  const st = useAudioPlayerStatus(player);

  // After recording, the phone is still in "recording" audio mode. Switch to playback.
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
  }, []);

  function toggle() {
    if (st.playing) {
      player.pause();
      return;
    }
    if (st.duration > 0 && st.currentTime >= st.duration - 0.2) player.seekTo(0);
    player.play();
  }

  return (
    <View style={s.card}>
      <Pressable style={s.btn} onPress={toggle}>
        <Text style={s.btnT}>{st.playing ? '❚❚' : '▶'}</Text>
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>🎙️ Voice note</Text>
        <Text style={s.time}>{fmt(st.currentTime * 1000)} / {fmt(st.duration * 1000)}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 14 },
  btn: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  btnT: { color: C.onAccent, fontSize: 18 },
  title: { color: C.text, fontSize: 16, fontWeight: '600' },
  time: { color: C.muted, fontSize: 14, marginTop: 2 },
});
