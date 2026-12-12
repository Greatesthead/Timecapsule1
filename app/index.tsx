import { useCallback, useState } from 'react';
import { View, Text, FlatList, Pressable, RefreshControl, Alert, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase, Capsule } from '../lib/supabase';
import { countdown, isPast } from '../lib/time';
import { C } from '../lib/theme';

export default function Home() {
  const [capsules, setCapsules] = useState<Capsule[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('capsules').select('*').order('unlock_at', { ascending: true });
    setCapsules((data as Capsule[]) ?? []);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  function confirmDelete() {
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your account and every capsule, including sealed ones. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase.functions.invoke('delete-account');
            if (error) return Alert.alert('Could not delete', error.message);
            await supabase.auth.signOut();
          },
        },
      ]
    );
  }

  return (
    <View style={s.wrap}>
      <FlatList
        data={capsules}
        keyExtractor={(c) => c.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={C.tan} colors={[C.tan]} />}
        ListEmptyComponent={<Text style={s.empty}>No capsules yet. Seal your first one.</Text>}
        renderItem={({ item }) => {
          const open = isPast(item.unlock_at);
          return (
            <Pressable style={s.card} onPress={() => router.push(`/capsule/${item.id}`)}>
              <Text style={s.title}>{open ? '🔓' : '🔒'} {item.title}</Text>
              <Text style={s.meta}>
                {item.item_count} item{item.item_count === 1 ? '' : 's'} · {countdown(item.unlock_at)}
              </Text>
              <Text style={s.meta}>Opens {new Date(item.unlock_at).toLocaleDateString()}</Text>
            </Pressable>
          );
        }}
      />
      <Pressable style={s.fab} onPress={() => router.push('/new')}>
        <Text style={s.fabT}>+ New capsule</Text>
      </Pressable>
      <Pressable onPress={() => supabase.auth.signOut()}>
        <Text style={s.out}>Sign out</Text>
      </Pressable>
      <Pressable onPress={confirmDelete}>
        <Text style={s.del}>Delete account</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, padding: 16 },
  empty: { textAlign: 'center', marginTop: 60, color: C.muted },
  card: { padding: 16, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, marginBottom: 10 },
  title: { fontSize: 18, fontWeight: '600', color: C.text },
  meta: { color: C.muted, marginTop: 4 },
  fab: { backgroundColor: C.accent, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  fabT: { color: C.onAccent, fontWeight: '600', fontSize: 16 },
  out: { textAlign: 'center', color: C.muted, padding: 12 },
  del: { textAlign: 'center', color: C.accent, paddingBottom: 12 },
});
