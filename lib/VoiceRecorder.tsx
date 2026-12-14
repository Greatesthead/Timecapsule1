import { useEffect, useState } from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import {
  useAudioRecorder,
  useAudioRecorderState,
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
} from 'expo-audio';
import { C } from './theme';
import VoicePlayer, { fmt } from './VoicePlayer';
import { showAlert } from './alert';

type Props = { visible: boolean; onSave: (v: { uri: string; ms: number }) => void; onClose: () => void };
const MAX_MS = 10 * 60 * 1000; // 10 minutes

export default function VoiceRecorder({ visible, onSave, onClose }: Props) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder);
  const [uri, setUri] = useState<string | null>(null);
  const [ms, setMs] = useState(0);

  async function start() {
    const perm = await AudioModule.requestRecordingPermissionsAsync();
    if (!perm.granted) {
      return showAlert('Microphone needed', 'Allow microphone access to record voice notes.');
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    setUri(null);
    await recorder.prepareToRecordAsync();
    recorder.record();
  }

  async function stop() {
    const dur = state.durationMillis;
    await recorder.stop();
    setMs(dur);
    setUri(recorder.uri);
    await setAudioModeAsync({ allowsRecording: false });
  }

  useEffect(() => {
    if (state.isRecording && state.durationMillis > MAX_MS) stop();
  }, [state.isRecording, state.durationMillis]);

  async function close() {
    if (state.isRecording) await recorder.stop();
    setUri(null);
    setMs(0);
    onClose();
  }

  function save() {
    if (!uri) return;
    onSave({ uri, ms });
    setUri(null);
    setMs(0);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <View style={s.screen}>
        <View style={s.bar}>
          <Pressable onPress={close}><Text style={s.barT}>Cancel</Text></Pressable>
          <Text style={s.barTitle}>Voice note</Text>
          <Pressable onPress={save} disabled={!uri}><Text style={[s.barT, { color: C.tan }, !uri && { opacity: 0.3 }]}>Add</Text></Pressable>
        </View>

        <View style={s.center}>
          <Text style={s.timer}>{fmt(state.isRecording ? state.durationMillis : ms)}</Text>
          <Pressable style={[s.rec, state.isRecording && s.recOn]} onPress={state.isRecording ? stop : start}>
            <Text style={s.recT}>{state.isRecording ? '■' : '●'}</Text>
          </Pressable>
          <Text style={s.hint}>
            {state.isRecording ? 'Recording… tap to stop' : uri ? 'Tap to record again, or listen below' : 'Tap to start recording (up to 10 minutes)'}
          </Text>
          {uri && !state.isRecording && (
            <View style={{ width: '100%', paddingHorizontal: 24, marginTop: 24 }}>
              <VoicePlayer key={uri} uri={uri} />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, paddingTop: 48 },
  barT: { color: C.text, fontSize: 16 },
  barTitle: { color: C.text, fontSize: 18, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
  timer: { color: C.text, fontSize: 56, fontWeight: '200' },
  rec: { width: 96, height: 96, borderRadius: 48, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  recOn: { backgroundColor: '#7A2E1B', borderWidth: 3, borderColor: C.tan },
  recT: { color: C.onAccent, fontSize: 34 },
  hint: { color: C.muted, fontSize: 15, textAlign: 'center', paddingHorizontal: 32 },
});
