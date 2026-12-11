import { useState } from 'react';
import { View, Text, TextInput, Pressable, Image, ScrollView, Alert, Platform, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../lib/supabase';
import { uploadVideo } from '../lib/upload';

const MAX_VIDEO_BYTES = 250 * 1024 * 1024;
type Asset = ImagePicker.ImagePickerAsset;

export default function NewCapsule() {
  const router = useRouter();
  const tomorrow = new Date(Date.now() + 864e5);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(tomorrow);
  const [showPicker, setShowPicker] = useState(Platform.OS === 'ios');
  const [photos, setPhotos] = useState<Asset[]>([]);
  const [videos, setVideos] = useState<Asset[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  async function pickPhotos() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsMultipleSelection: true, base64: true, quality: 0.8,
    });
    if (!res.canceled) setPhotos((p) => [...p, ...res.assets]);
  }

  async function pickVideo() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'] });
    if (res.canceled) return;
    const v = res.assets[0];
    if (v.fileSize && v.fileSize > MAX_VIDEO_BYTES)
      return Alert.alert('Too big', 'Videos are limited to 250 MB.');
    setVideos((p) => [...p, v]);
  }

  async function seal() {
    if (!title.trim()) return Alert.alert('Add a title');
    if (!note.trim() && photos.length + videos.length === 0)
      return Alert.alert('Add a note, photo or video');

    const unlock = new Date(date);
    unlock.setHours(9, 0, 0, 0);
    if (unlock.getTime() < Date.now() + 60_000) return Alert.alert('Pick a future date');

    setBusy(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user!.id;

      const { data: cap, error } = await supabase
        .from('capsules')
        .insert({ owner_id: uid, title: title.trim(), unlock_at: unlock.toISOString() })
        .select('id').single();
      if (error) throw error;

      const addItem = async (row: object) => {
        const { error: e } = await supabase.from('items').insert({ capsule_id: cap.id, ...row });
        if (e) throw e;
      };
      const rand = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      if (note.trim()) await addItem({ type: 'text', text_content: note.trim() });

      for (let i = 0; i < photos.length; i++) {
        setStatus(`Uploading photo ${i + 1}/${photos.length}…`);
        const path = `${uid}/${cap.id}/${rand()}.jpg`;
        const up = await supabase.storage.from('capsule-files')
          .upload(path, decode(photos[i].base64!), { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        await addItem({ type: 'photo', storage_path: path });
      }

      for (let i = 0; i < videos.length; i++) {
        const v = videos[i];
        const mime = v.mimeType === 'video/quicktime' ? 'video/quicktime' : 'video/mp4';
        const ext = mime === 'video/quicktime' ? 'mov' : 'mp4';
        const path = `${uid}/${cap.id}/${rand()}.${ext}`;
        await uploadVideo(v.uri, path, mime, (pct) =>
          setStatus(`Uploading video ${i + 1}/${videos.length}: ${pct}%`));
        await addItem({ type: 'video', storage_path: path });
      }

      Alert.alert('Sealed 🔒', `Opens ${unlock.toLocaleDateString()}`);
      router.back();
    } catch (e: any) {
      Alert.alert('Could not seal', e.message ?? String(e));
    } finally {
      setBusy(false);
      setStatus('');
    }
  }

  return (
    <ScrollView contentContainerStyle={s.wrap}>
      <TextInput style={s.input} placeholder="Title (e.g. Letter to 2030 me)"
        value={title} onChangeText={setTitle} />
      <TextInput style={[s.input, { height: 120 }]} placeholder="Write a note…" multiline
        value={note} onChangeText={setNote} />

      <Text style={s.label}>Opens on</Text>
      {Platform.OS === 'android' && (
        <Pressable style={s.ghost} onPress={() => setShowPicker(true)}>
          <Text>{date.toLocaleDateString()}</Text>
        </Pressable>
      )}
      {showPicker && (
        <DateTimePicker value={date} mode="date" minimumDate={tomorrow}
          onChange={(_, d) => { if (Platform.OS === 'android') setShowPicker(false); if (d) setDate(d); }} />
      )}

      <Pressable style={s.ghost} onPress={pickPhotos}>
        <Text>＋ Add photos ({photos.length})</Text>
      </Pressable>
      <Pressable style={s.ghost} onPress={pickVideo}>
        <Text>＋ Add video ({videos.length}) · max 250 MB</Text>
      </Pressable>
      <View style={s.row}>
        {photos.map((p, i) => <Image key={i} source={{ uri: p.uri }} style={s.thumb} />)}
        {videos.map((v, i) => <View key={`v${i}`} style={[s.thumb, s.vthumb]}><Text>🎬</Text></View>)}
      </View>

      <Pressable style={[s.btn, busy && { opacity: 0.5 }]} disabled={busy} onPress={seal}>
        <Text style={s.btnT}>{busy ? 'Sealing…' : 'Seal capsule'}</Text>
      </Pressable>
      {!!status && <Text style={s.status}>{status}</Text>}
      <Text style={s.warn}>Once sealed, you can't view or delete it until the date.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 16, gap: 12 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 10, padding: 14, fontSize: 16, textAlignVertical: 'top' },
  label: { fontWeight: '600' },
  ghost: { borderWidth: 1, borderColor: '#ccc', borderRadius: 10, padding: 14, alignItems: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  thumb: { width: 70, height: 70, borderRadius: 8 },
  vthumb: { backgroundColor: '#eee', alignItems: 'center', justifyContent: 'center' },
  btn: { backgroundColor: '#111', padding: 16, borderRadius: 10, alignItems: 'center' },
  btnT: { color: '#fff', fontWeight: '600', fontSize: 16 },
  status: { textAlign: 'center', color: '#06c' },
  warn: { textAlign: 'center', color: '#888', fontSize: 13 },
});
