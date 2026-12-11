import { useCallback, useState } from 'react';
import { View, Text, FlatList, Pressable, RefreshControl, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase, Capsule } from '../lib/supabase';
import { countdown, isPast } from '../lib/time';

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

  return (
    <View style={s.wrap}>
      <FlatList
        data={capsules}
        keyExtractor={(c) => c.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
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
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, padding: 16 },
  empty: { textAlign: 'center', marginTop: 60, color: '#777' },
  card: { padding: 16, borderRadius: 12, backgroundColor: '#f3f3f3', marginBottom: 10 },
  title: { fontSize: 18, fontWeight: '600' },
  meta: { color: '#666', marginTop: 4 },
  fab: { backgroundColor: '#111', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  fabT: { color: '#fff', fontWeight: '600', fontSize: 16 },
  out: { textAlign: 'center', color: '#999', padding: 12 },
});
