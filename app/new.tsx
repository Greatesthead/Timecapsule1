import { createElement, useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, Image, ScrollView, Platform, Modal, Switch, StyleSheet } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../lib/supabase';
import { uploadVideo } from '../lib/upload';
import { C } from '../lib/theme';
import NotebookEditor from '../lib/NotebookEditor';
import EmailEditor from '../lib/EmailEditor';
import VoiceRecorder from '../lib/VoiceRecorder';
import { fmt } from '../lib/VoicePlayer';
import { shareText } from '../lib/share';
import { inviteMessage } from '../lib/invite';
import type { Notebook, EmailDraft } from '../lib/drafts';
import { showAlert } from '../lib/alert';

const toInputDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const MAX_VIDEO_BYTES = 250 * 1024 * 1024;
const PRESETS = [
  { label: '1 month', months: 1 },
  { label: '6 months', months: 6 },
  { label: '1 year', months: 12 },
  { label: '5 years', months: 60 },
  { label: '10 years', months: 120 },
];
function addMonths(n: number) {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return d;
}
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [nbOpen, setNbOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [emails, setEmails] = useState<EmailDraft[]>([]);
  const [voices, setVoices] = useState<{ uri: string; ms: number }[]>([]);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [forSomeone, setForSomeone] = useState(false);
  const { action } = useLocalSearchParams<{ action?: string }>();

  // The bottom menu on the home screen can open the notebook or recorder straight away.
  useEffect(() => {
    const t = setTimeout(() => {
      if (action === 'voice') setVoiceOpen(true);
      if (action === 'notebook') setNbOpen(true);
    }, 400);
    return () => clearTimeout(t);
  }, [action]);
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
      return showAlert('Too big', 'Videos are limited to 250 MB.');
    setVideos((p) => [...p, v]);
  }

  async function seal() {
    if (!title.trim()) return showAlert('Add a title');
    if (!note.trim() && photos.length + videos.length + notebooks.length + emails.length + voices.length === 0)
      return showAlert('Add something to seal', 'A note, photo, video, notebook or email.');

    const unlock = new Date(date);
    unlock.setHours(9, 0, 0, 0);
    if (unlock.getTime() < Date.now() + 60_000) return showAlert('Pick a future date');

    setBusy(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user!.id;

      const { data: cap, error } = await supabase
        .from('capsules')
        .insert({ owner_id: uid, title: title.trim(), unlock_at: unlock.toISOString(), is_shared: forSomeone })
        .select('id, share_code').single();
      if (error) throw error;

      const addItem = async (row: object) => {
        const { error: e } = await supabase.from('items').insert({ capsule_id: cap.id, ...row });
        if (e) throw e;
      };
      const rand = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      if (note.trim()) await addItem({ type: 'text', text_content: note.trim() });
      for (const nb of notebooks) await addItem({ type: 'notebook', text_content: JSON.stringify(nb) });
      for (const em of emails) await addItem({ type: 'email', text_content: JSON.stringify(em) });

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

      for (let i = 0; i < voices.length; i++) {
        const v = voices[i];
        const path = `${uid}/${cap.id}/${rand()}.m4a`;
        await uploadVideo(v.uri, path, 'audio/mp4', (pct) =>
          setStatus(`Uploading voice note ${i + 1}/${voices.length}: ${pct}%`));
        await addItem({ type: 'voice', storage_path: path, text_content: String(Math.round(v.ms / 1000)) });
      }

      if (forSomeone && cap.share_code) {
        router.back();
        await shareText(inviteMessage(title.trim(), unlock, cap.share_code), 'Baada capsule');
      } else {
        showAlert('Sealed 🔒', `Opens ${unlock.toLocaleDateString()}`);
        router.back();
      }
    } catch (e: any) {
      showAlert('Could not seal', e.message ?? String(e));
    } finally {
      setBusy(false);
      setStatus('');
    }
  }

  return (
    <ScrollView contentContainerStyle={s.wrap}>
      <TextInput style={s.input} placeholderTextColor={C.muted} placeholder="Title (e.g. Letter to 2030 me)"
        value={title} onChangeText={setTitle} />
      <TextInput style={[s.input, { height: 120 }]} placeholderTextColor={C.muted} placeholder="Write a note…" multiline
        value={note} onChangeText={setNote} />

      <Text style={s.label}>Opens on</Text>
      <View style={s.chips}>
        {PRESETS.map((p) => (
          <Pressable key={p.label} style={s.chip} onPress={() => setDate(addMonths(p.months))}>
            <Text style={s.chipT}>{p.label}</Text>
          </Pressable>
        ))}
      </View>
      {Platform.OS === 'android' && (
        <Pressable style={s.ghost} onPress={() => setShowPicker(true)}>
          <Text style={s.ghostT}>{date.toLocaleDateString()}</Text>
        </Pressable>
      )}
      {Platform.OS === 'web' &&
        createElement('input', {
          type: 'date',
          value: toInputDate(date),
          min: toInputDate(tomorrow),
          onChange: (ev: any) => {
            if (ev.target.value) setDate(new Date(`${ev.target.value}T12:00:00`));
          },
          style: { padding: 14, fontSize: 16, borderRadius: 10, border: `1px solid ${C.border}`, background: C.field, color: C.text, colorScheme: 'dark' },
        })}
      {showPicker && (
        <DateTimePicker value={date} mode="date" themeVariant="dark" minimumDate={tomorrow}
          onChange={(_, d) => { if (Platform.OS === 'android') setShowPicker(false); if (d) setDate(d); }} />
      )}

      <Pressable style={s.ghost} onPress={() => setMenuOpen(true)}>
        <Text style={s.ghostT}>＋ Add to capsule  ▾</Text>
      </Pressable>
      {notebooks.map((n, i) => (
        <View key={`n${i}`} style={s.attach}>
          <Text style={s.attachT}>📓 {n.title || 'Notebook'} · {n.pages.length} page{n.pages.length === 1 ? '' : 's'}</Text>
          <Pressable onPress={() => setNotebooks((a) => a.filter((_, j) => j !== i))}><Text style={s.attachX}>✕</Text></Pressable>
        </View>
      ))}
      {voices.map((v, i) => (
        <View key={`v${i}`} style={s.attach}>
          <Text style={s.attachT}>🎙️ Voice note · {fmt(v.ms)}</Text>
          <Pressable onPress={() => setVoices((a) => a.filter((_, j) => j !== i))}><Text style={s.attachX}>✕</Text></Pressable>
        </View>
      ))}
      {emails.map((e, i) => (
        <View key={`e${i}`} style={s.attach}>
          <Text style={s.attachT}>✉️ {e.subject || 'Email'}</Text>
          <Pressable onPress={() => setEmails((a) => a.filter((_, j) => j !== i))}><Text style={s.attachX}>✕</Text></Pressable>
        </View>
      ))}
      <View style={s.row}>
        {photos.map((p, i) => <Image key={i} source={{ uri: p.uri }} style={s.thumb} />)}
        {videos.map((v, i) => <View key={`v${i}`} style={[s.thumb, s.vthumb]}><Text style={s.ghostT}>🎬</Text></View>)}
      </View>

      <View style={s.shareRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.shareT}>Send to someone else</Text>
          <Text style={s.shareHint}>You get a code to give them. They see the title, not what is inside, until it opens.</Text>
        </View>
        <Switch value={forSomeone} onValueChange={setForSomeone}
          trackColor={{ false: C.border, true: C.accent }} thumbColor={C.text} />
      </View>

      <Pressable style={[s.btn, busy && { opacity: 0.5 }]} disabled={busy} onPress={seal}>
        <Text style={s.btnT}>{busy ? 'Sealing…' : 'Seal capsule'}</Text>
      </Pressable>
      {!!status && <Text style={s.status}>{status}</Text>}
      <Text style={s.warn}>Once sealed, you can't view or delete it until the date.</Text>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={s.menuBack} onPress={() => setMenuOpen(false)}>
          <View style={s.menu}>
            {[
              { label: '🖼️  Photos', run: pickPhotos },
              { label: '🎬  Video (max 250 MB)', run: pickVideo },
              { label: '📓  Notebook', run: () => setNbOpen(true) },
              { label: '🎙️  Voice note', run: () => setVoiceOpen(true) },
              { label: '✉️  Email', run: () => setEmailOpen(true) },
            ].map((o) => (
              <Pressable key={o.label} style={s.menuItem} onPress={() => { setMenuOpen(false); setTimeout(o.run, 250); }}>
                <Text style={s.menuItemT}>{o.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
      <NotebookEditor visible={nbOpen} onClose={() => setNbOpen(false)}
        onSave={(nb) => { setNotebooks((a) => [...a, nb]); setNbOpen(false); }} />
      <VoiceRecorder visible={voiceOpen} onClose={() => setVoiceOpen(false)}
        onSave={(v) => { setVoices((a) => [...a, v]); setVoiceOpen(false); }} />
      <EmailEditor visible={emailOpen} onClose={() => setEmailOpen(false)}
        onSave={(em) => { setEmails((a) => [...a, em]); setEmailOpen(false); }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 16, gap: 12 },
  input: { borderWidth: 1, borderColor: C.border, backgroundColor: C.field, color: C.text, borderRadius: 10, padding: 14, fontSize: 16, textAlignVertical: 'top' },
  label: { fontWeight: '600', color: C.muted },
  ghost: { borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 10, padding: 14, alignItems: 'center' },
  ghostT: { color: C.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14 },
  chipT: { color: C.tan, fontSize: 14 },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 10, padding: 12 },
  shareT: { color: C.text, fontSize: 16, fontWeight: '600' },
  shareHint: { color: C.muted, fontSize: 13, marginTop: 2, lineHeight: 18 },
  attach: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 10, padding: 12 },
  attachT: { color: C.text, flex: 1 },
  attachX: { color: C.muted, fontSize: 18, paddingHorizontal: 8 },
  menuBack: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  menu: { backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 12, paddingBottom: 32 },
  menuItem: { padding: 18, borderBottomWidth: 1, borderBottomColor: C.border },
  menuItemT: { color: C.text, fontSize: 17 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  thumb: { width: 70, height: 70, borderRadius: 8 },
  vthumb: { backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  btn: { backgroundColor: C.accent, padding: 16, borderRadius: 10, alignItems: 'center' },
  btnT: { color: C.onAccent, fontWeight: '600', fontSize: 16 },
  status: { textAlign: 'center', color: C.tan },
  warn: { textAlign: 'center', color: C.muted, fontSize: 13 },
});
