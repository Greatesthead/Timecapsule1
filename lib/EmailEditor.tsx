import { useState } from 'react';
import { Modal, View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { C } from './theme';
import { EmailDraft } from './drafts';

type Props = { visible: boolean; onSave: (e: EmailDraft) => void; onClose: () => void };

export default function EmailEditor({ visible, onSave, onClose }: Props) {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  function save() {
    if (!body.trim() && !subject.trim()) return;
    onSave({ to: to.trim(), subject: subject.trim(), body: body.trim() });
    setTo('');
    setSubject('');
    setBody('');
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.screen}>
        <View style={s.bar}>
          <Pressable onPress={onClose}><Text style={s.barT}>Cancel</Text></Pressable>
          <Text style={s.barTitle}>Email to the future</Text>
          <Pressable onPress={save}><Text style={[s.barT, { color: C.tan }]}>Add</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          <TextInput style={s.input} placeholder="To (name or email, optional)" placeholderTextColor={C.muted}
            autoCapitalize="none" value={to} onChangeText={setTo} />
          <TextInput style={s.input} placeholder="Subject" placeholderTextColor={C.muted}
            value={subject} onChangeText={setSubject} />
          <TextInput style={[s.input, { minHeight: 280 }]} multiline placeholder="Write your email…"
            placeholderTextColor={C.muted} value={body} onChangeText={setBody} />
          <Text style={s.hint}>It is stored sealed inside this capsule. Nothing is emailed to anyone yet.</Text>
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
  input: { borderWidth: 1, borderColor: C.border, backgroundColor: C.field, color: C.text, borderRadius: 10, padding: 14, fontSize: 16, textAlignVertical: 'top' },
  hint: { color: C.muted, fontSize: 13, textAlign: 'center' },
});
