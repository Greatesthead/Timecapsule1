import { useCallback, useState } from 'react';
import { View, Text, TextInput, FlatList, Pressable, RefreshControl, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase, Capsule } from '../lib/supabase';
import { countdown, isPast } from '../lib/time';
import { showAlert } from '../lib/alert';
import { C } from '../lib/theme';

export default function Shared() {
  const router = useRouter();
  const [list, setList] = useState<Capsule[]>([]);
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: u } = await supabase.auth.getUser();
    const { data } = await supabase
      .from('capsules').select('*').eq('recipient_id', u.user?.id ?? '')
      .order('unlock_at', { ascending: true });
    setList((data as Capsule[]) ?? []);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function claim() {
    if (!code.trim()) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('claim_capsule', { code: code.trim() });
    setBusy(false);
    if (error) return showAlert('Could not add it', error.message);
    setCode('');
    await load();
    router.push(`/capsule/${data}`);
  }

  return (
    <View style={s.wrap}>
      <Text style={s.h}>Got a code?</Text>
      <View style={s.row}>
        <TextInput style={s.input} placeholder="XXXX-XXXX-XXXX" placeholderTextColor={C.muted}
          autoCapitalize="characters" autoCorrect={false} value={code} onChangeText={setCode} />
        <Pressable style={[s.btn, busy && { opacity: 0.5 }]} disabled={busy} onPress={claim}>
          <Text style={s.btnT}>Add</Text>
        </Pressable>
      </View>

      <FlatList
        style={{ marginTop: 16 }}
        data={list}
        keyExtractor={(c) => c.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={C.tan} colors={[C.tan]} />}
        ListEmptyComponent={<Text style={s.empty}>Nothing has been sent to you yet.</Text>}
        renderItem={({ item }) => (
          <Pressable style={s.card} onPress={() => router.push(`/capsule/${item.id}`)}>
            <Text style={s.title}>{isPast(item.unlock_at) ? '🔓' : '🔒'} {item.title}</Text>
            <Text style={s.meta}>{item.item_count} item{item.item_count === 1 ? '' : 's'} · {countdown(item.unlock_at)}</Text>
            <Text style={s.meta}>Opens {new Date(item.unlock_at).toLocaleDateString()}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, padding: 16 },
  h: { color: C.text, fontSize: 20, fontWeight: '700', marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10 },
  input: { flex: 1, borderWidth: 1, borderColor: C.border, backgroundColor: C.field, color: C.text, borderRadius: 10, padding: 14, fontSize: 16, letterSpacing: 1 },
  btn: { backgroundColor: C.accent, borderRadius: 10, paddingHorizontal: 22, justifyContent: 'center' },
  btnT: { color: C.onAccent, fontWeight: '600', fontSize: 16 },
  empty: { textAlign: 'center', marginTop: 40, color: C.muted },
  card: { padding: 16, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, marginBottom: 10 },
  title: { fontSize: 18, fontWeight: '600', color: C.text },
  meta: { color: C.muted, marginTop: 4 },
});
