import { useEffect, useState } from 'react';
import { View, Text, Image, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { supabase, Capsule, Item } from '../../lib/supabase';
import { countdown, isPast } from '../../lib/time';
import { NotebookView, EmailView } from '../../lib/ItemViews';
import VoicePlayer from '../../lib/VoicePlayer';
import { C } from '../../lib/theme';

type Loaded = Item & { url?: string };

function VideoItem({ url }: { url: string }) {
  const player = useVideoPlayer(url);
  return <VideoView player={player} style={s.photo} nativeControls />;
}

export default function CapsuleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [cap, setCap] = useState<Capsule | null>(null);
  const [items, setItems] = useState<Loaded[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: c } = await supabase.from('capsules').select('*').eq('id', id).single();
      setCap(c as Capsule);

      // The database decides: before unlock_at this returns zero rows.
      const { data: rows } = await supabase.from('items').select('*').eq('capsule_id', id);
      const loaded: Loaded[] = [];
      for (const it of (rows as Item[]) ?? []) {
        if (it.storage_path) {
          const { data } = await supabase.storage
            .from('capsule-files').createSignedUrl(it.storage_path, 3600);
          loaded.push({ ...it, url: data?.signedUrl });
        } else loaded.push(it);
      }
      setItems(loaded);
      setLoading(false);
    })();
  }, [id]);

  if (loading || !cap) return <ActivityIndicator color={C.tan} style={{ marginTop: 80 }} />;

  const sealed = !isPast(cap.unlock_at) || (items.length === 0 && cap.item_count > 0);

  if (sealed) {
    return (
      <View style={s.center}>
        <Text style={s.big}>🔒</Text>
        <Text style={s.title}>{cap.title}</Text>
        <Text style={s.meta}>{cap.item_count} item{cap.item_count === 1 ? '' : 's'} sealed inside</Text>
        <Text style={s.meta}>{countdown(cap.unlock_at)}</Text>
        <Text style={s.meta}>Opens {new Date(cap.unlock_at).toLocaleString()}</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Text style={s.title}>🔓 {cap.title}</Text>
      {items.map((it) => {
        if (it.type === 'photo' && it.url)
          return <Image key={it.id} source={{ uri: it.url }} style={s.photo} resizeMode="cover" />;
        if (it.type === 'video' && it.url) return <VideoItem key={it.id} url={it.url} />;
        const kind = it.type as string;
        if (kind === 'voice' && it.url) return <VoicePlayer key={it.id} uri={it.url} />;
        if (kind === 'notebook') return <NotebookView key={it.id} raw={it.text_content} />;
        if (kind === 'email') return <EmailView key={it.id} raw={it.text_content} />;
        return <Text key={it.id} style={s.note}>{it.text_content}</Text>;
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  big: { fontSize: 64 },
  title: { fontSize: 24, fontWeight: '700', color: C.text },
  meta: { color: C.muted, fontSize: 16 },
  photo: { width: '100%', height: 320, borderRadius: 12 },
  note: { fontSize: 17, lineHeight: 25, color: C.text, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, padding: 16, borderRadius: 12 },
});
