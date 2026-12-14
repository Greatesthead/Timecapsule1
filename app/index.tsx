import { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, Pressable, RefreshControl, Modal, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase, Capsule } from '../lib/supabase';
import { countdown, isPast } from '../lib/time';
import { C } from '../lib/theme';
import { showAlert } from '../lib/alert';

export default function Home() {
  const [capsules, setCapsules] = useState<Capsule[]>([]);
  const [loading, setLoading] = useState(false);
  const [acctOpen, setAcctOpen] = useState(false);
  const [email, setEmail] = useState('');
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const load = useCallback(async () => {
    setLoading(true);
    const { data: u } = await supabase.auth.getUser();
    const { data } = await supabase
      .from('capsules').select('*').eq('owner_id', u.user?.id ?? '').order('unlock_at', { ascending: true });
    setCapsules((data as Capsule[]) ?? []);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ''));
  }, []);

  function confirmDelete() {
    setAcctOpen(false);
    showAlert(
      'Delete your account?',
      'This permanently deletes your account and every capsule, including sealed ones. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase.functions.invoke('delete-account');
            if (error) return showAlert('Could not delete', error.message);
            await supabase.auth.signOut();
          },
        },
      ]
    );
  }

  const go = (action: string) => router.push({ pathname: '/new', params: { action } });

  const tabs = [
    { icon: '🏠', label: 'Capsules', onPress: () => {}, active: true },
    { icon: '📓', label: 'Notebook', onPress: () => go('notebook'), active: false },
    { icon: '🎙️', label: 'Voice', onPress: () => go('voice'), active: false },
    { icon: '📨', label: 'Shared', onPress: () => router.push('/shared'), active: false },
    { icon: '👤', label: 'Account', onPress: () => setAcctOpen(true), active: false },
  ];

  return (
    <View style={s.root}>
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
          <Text style={s.fabT}>New capsule</Text>
        </Pressable>
      </View>

      <View style={[s.bar, { paddingBottom: insets.bottom + 8 }]}>
        {tabs.map((t) => (
          <Pressable key={t.label} style={s.tab} onPress={t.onPress}>
            <Text style={s.tabIcon}>{t.icon}</Text>
            <Text style={[s.tabLabel, t.active && s.tabLabelOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <Modal visible={acctOpen} transparent animationType="fade" onRequestClose={() => setAcctOpen(false)}>
        <Pressable style={s.back} onPress={() => setAcctOpen(false)}>
          <View style={[s.sheet, { paddingBottom: insets.bottom + 24 }]}>
            {!!email && <Text style={s.email}>{email}</Text>}
            <Pressable style={s.sheetItem} onPress={() => { setAcctOpen(false); supabase.auth.signOut(); }}>
              <Text style={s.sheetT}>Sign out</Text>
            </Pressable>
            <Pressable style={s.sheetItem} onPress={confirmDelete}>
              <Text style={[s.sheetT, { color: C.accent }]}>Delete account</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  wrap: { flex: 1, padding: 16 },
  empty: { textAlign: 'center', marginTop: 60, color: C.muted },
  card: { padding: 16, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, marginBottom: 10 },
  title: { fontSize: 18, fontWeight: '600', color: C.text },
  meta: { color: C.muted, marginTop: 4 },
  fab: { backgroundColor: C.accent, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  fabT: { color: C.onAccent, fontWeight: '600', fontSize: 16 },
  bar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.card, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  tabIcon: { fontSize: 22 },
  tabLabel: { fontSize: 12, color: C.muted, marginTop: 2 },
  tabLabelOn: { color: C.tan },
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 12 },
  email: { color: C.muted, textAlign: 'center', padding: 12 },
  sheetItem: { padding: 18, borderTopWidth: 1, borderTopColor: C.border },
  sheetT: { color: C.text, fontSize: 17, textAlign: 'center' },
});
