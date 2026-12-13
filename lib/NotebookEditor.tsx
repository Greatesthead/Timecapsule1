import { useState } from 'react';
import { Modal, View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { C } from './theme';
import { Notebook, NotebookPage, PIN_ICONS } from './drafts';

type Props = { visible: boolean; onSave: (nb: Notebook) => void; onClose: () => void };
const blank = (): NotebookPage => ({ text: '', pins: [] });

export default function NotebookEditor({ visible, onSave, onClose }: Props) {
  const [title, setTitle] = useState('');
  const [pages, setPages] = useState<NotebookPage[]>([blank()]);
  const [i, setI] = useState(0);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinIcon, setPinIcon] = useState(PIN_ICONS[0]);
  const [pinLabel, setPinLabel] = useState('');
  const page = pages[i];

  const update = (p: Partial<NotebookPage>) =>
    setPages((ps) => ps.map((x, j) => (j === i ? { ...x, ...p } : x)));

  function dropPin() {
    if (!pinLabel.trim()) return;
    update({ pins: [...page.pins, { icon: pinIcon, label: pinLabel.trim() }] });
    setPinLabel('');
    setPinOpen(false);
  }
  function addPage() {
    setPages((ps) => [...ps, blank()]);
    setI(pages.length);
  }
  function removePage() {
    if (pages.length === 1) return update(blank());
    setPages((ps) => ps.filter((_, j) => j !== i));
    setI(Math.max(0, i - 1));
  }
  function save() {
    const used = pages.filter((p) => p.text.trim() || p.pins.length);
    if (!used.length) return;
    onSave({ title: title.trim(), pages: used });
    setTitle('');
    setPages([blank()]);
    setI(0);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.screen}>
        <View style={s.bar}>
          <Pressable onPress={onClose}><Text style={s.barT}>Cancel</Text></Pressable>
          <Text style={s.barTitle}>Notebook</Text>
          <Pressable onPress={save}><Text style={[s.barT, { color: C.tan }]}>Add</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          <TextInput style={s.title} placeholder="Notebook title" placeholderTextColor={C.muted}
            value={title} onChangeText={setTitle} />
          <View style={s.nav}>
            <Pressable disabled={i === 0} onPress={() => setI(i - 1)}><Text style={[s.navT, i === 0 && s.dim]}>‹ Prev</Text></Pressable>
            <Text style={s.navT}>Page {i + 1} of {pages.length}</Text>
            <Pressable disabled={i === pages.length - 1} onPress={() => setI(i + 1)}><Text style={[s.navT, i === pages.length - 1 && s.dim]}>Next ›</Text></Pressable>
          </View>

          <View style={s.paper}>
            <View style={s.margin} />
            <View style={s.pins}>
              {page.pins.map((p, k) => (
                <Pressable key={k} style={s.pin}
                  onPress={() => update({ pins: page.pins.filter((_, j) => j !== k) })}>
                  <Text style={s.pinT}>{p.icon} {p.label}  ✕</Text>
                </Pressable>
              ))}
            </View>
            <TextInput style={s.text} multiline placeholder="Write here…" placeholderTextColor="#8A7660"
              value={page.text} onChangeText={(t) => update({ text: t })} />
          </View>

          {pinOpen ? (
            <View style={s.pinForm}>
              <View style={s.icons}>
                {PIN_ICONS.map((ic) => (
                  <Pressable key={ic} onPress={() => setPinIcon(ic)} style={[s.icon, pinIcon === ic && s.iconOn]}>
                    <Text style={{ fontSize: 22 }}>{ic}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput style={s.input} placeholder="Pin label (a place, a feeling, a date…)"
                placeholderTextColor={C.muted} value={pinLabel} onChangeText={setPinLabel} />
              <Pressable style={s.btn} onPress={dropPin}><Text style={s.btnT}>Drop pin</Text></Pressable>
            </View>
          ) : (
            <Pressable style={s.ghost} onPress={() => setPinOpen(true)}><Text style={s.ghostT}>📍 Drop a pin on this page</Text></Pressable>
          )}
          <View style={s.row}>
            <Pressable style={[s.ghost, { flex: 1 }]} onPress={addPage}><Text style={s.ghostT}>＋ New page</Text></Pressable>
            <Pressable style={[s.ghost, { flex: 1 }]} onPress={removePage}><Text style={s.ghostT}>Remove page</Text></Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, paddingTop: 48 },
  barT: { color: C.text, fontSize: 16 },
  barTitle: { color: C.text, fontSize: 18, fontWeight: '600' },
  body: { padding: 16, gap: 12 },
  title: { color: C.text, fontSize: 22, fontWeight: '700', borderBottomWidth: 1, borderBottomColor: C.border, paddingVertical: 8 },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  navT: { color: C.tan, fontSize: 15 },
  dim: { opacity: 0.3 },
  paper: { backgroundColor: '#EAD9BF', borderRadius: 8, minHeight: 320, padding: 16, paddingLeft: 36 },
  margin: { position: 'absolute', left: 24, top: 0, bottom: 0, width: 2, backgroundColor: '#C9806A' },
  pins: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  pin: { backgroundColor: '#A5472B', borderRadius: 14, paddingVertical: 4, paddingHorizontal: 10 },
  pinT: { color: '#F7EDE0', fontSize: 13 },
  text: { color: '#2A1D16', fontSize: 17, lineHeight: 30, minHeight: 260, textAlignVertical: 'top' },
  pinForm: { gap: 10, backgroundColor: C.card, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: C.border },
  icons: { flexDirection: 'row', gap: 8 },
  icon: { padding: 8, borderRadius: 10, borderWidth: 1, borderColor: C.border },
  iconOn: { borderColor: C.tan, backgroundColor: C.field },
  input: { borderWidth: 1, borderColor: C.border, backgroundColor: C.field, color: C.text, borderRadius: 10, padding: 12, fontSize: 16 },
  btn: { backgroundColor: C.accent, padding: 14, borderRadius: 10, alignItems: 'center' },
  btnT: { color: C.onAccent, fontWeight: '600', fontSize: 16 },
  ghost: { borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 10, padding: 14, alignItems: 'center' },
  ghostT: { color: C.text },
  row: { flexDirection: 'row', gap: 12 },
});
