import { useEffect, useState } from 'react';
import { View, Text, Image, Pressable, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { supabase, Capsule, Item } from '../../lib/supabase';
import { countdown, isPast } from '../../lib/time';
import { C } from '../../lib/theme';
import { NotebookView, EmailView } from '../../lib/ItemViews';
import VoicePlayer from '../../lib/VoicePlayer';
import ImageViewer from '../../lib/ImageViewer';
import { shareFile, shareText, notebookToText, emailToText } from '../../lib/share';
import { inviteMessage, prettyCode } from '../../lib/invite';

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
  const [viewer, setViewer] = useState<string | null>(null);
  const [uid, setUid] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: c } = await supabase.from('capsules').select('*').eq('id', id).single();
      setCap(c as Capsule);
      const { data: u } = await supabase.auth.getUser();
      setUid(u.user?.id ?? null);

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
  const x = cap as Capsule & { owner_id?: string; is_shared?: boolean; share_code?: string | null };
  const isOwner = !!uid && x.owner_id === uid;

  if (sealed) {
    return (
      <View style={s.center}>
        <Text style={s.big}>🔒</Text>
        <Text style={s.title}>{cap.title}</Text>
        <Text style={s.meta}>{cap.item_count} item{cap.item_count === 1 ? '' : 's'} sealed inside</Text>
        <Text style={s.meta}>{countdown(cap.unlock_at)}</Text>
        <Text style={s.meta}>Opens {new Date(cap.unlock_at).toLocaleString()}</Text>
        {!isOwner && <Text style={s.from}>A capsule sent to you</Text>}
        {isOwner && x.is_shared && !!x.share_code && (
          <View style={s.codeBox}>
            <Text style={s.codeLabel}>Invite code</Text>
            <Text selectable style={s.code}>{prettyCode(x.share_code)}</Text>
            <Pressable onPress={() => shareText(inviteMessage(cap.title, new Date(cap.unlock_at), x.share_code!), 'Baada capsule')}>
              <Text style={s.share}>↗ Send invite again</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }

  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18 }}>
        <Text style={s.title}>🔓 {cap.title}</Text>
        {!isOwner && <Text style={s.from}>Sent to you</Text>}
        {items.map((it) => {
          const kind = it.type as string;
          let body: React.ReactNode;
          let onShare: (() => void) | null = null;

          if (it.type === 'photo' && it.url) {
            const url = it.url;
            body = (
              <Pressable onPress={() => setViewer(url)}>
                <Image source={{ uri: url }} style={s.photo} resizeMode="cover" />
                <Text style={s.tap}>Tap to enlarge</Text>
              </Pressable>
            );
            onShare = () => shareFile(url, 'jpg', 'image/jpeg');
          } else if (it.type === 'video' && it.url) {
            const url = it.url;
            body = <VideoItem url={url} />;
            onShare = () => shareFile(url, 'mp4', 'video/mp4');
          } else if (kind === 'voice' && it.url) {
            const url = it.url;
            body = <VoicePlayer uri={url} />;
            onShare = () => shareFile(url, 'm4a', 'audio/mp4');
          } else if (kind === 'notebook') {
            body = <NotebookView raw={it.text_content} />;
            onShare = () => shareText(notebookToText(it.text_content), cap.title);
          } else if (kind === 'email') {
            body = <EmailView raw={it.text_content} />;
            onShare = () => shareText(emailToText(it.text_content), cap.title);
          } else {
            body = <Text style={s.note}>{it.text_content}</Text>;
            onShare = () => shareText(it.text_content ?? '', cap.title);
          }

          return (
            <View key={it.id} style={{ gap: 6 }}>
              {body}
              {onShare && (
                <Pressable onPress={onShare}><Text style={s.share}>↗ Share</Text></Pressable>
              )}
            </View>
          );
        })}
      </ScrollView>
      <ImageViewer
        uri={viewer}
        onClose={() => setViewer(null)}
        onShare={viewer ? () => shareFile(viewer, 'jpg', 'image/jpeg') : undefined}
      />
    </>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  big: { fontSize: 64 },
  title: { fontSize: 24, fontWeight: '700', color: C.text },
  meta: { color: C.muted, fontSize: 16 },
  photo: { width: '100%', height: 320, borderRadius: 12 },
  tap: { color: C.muted, fontSize: 12, marginTop: 4 },
  share: { color: C.tan, fontSize: 14, textAlign: 'right' },
  from: { color: C.tan, fontSize: 15 },
  codeBox: { alignItems: 'center', gap: 6, marginTop: 16, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  codeLabel: { color: C.muted, fontSize: 13 },
  code: { color: C.text, fontSize: 24, fontWeight: '700', letterSpacing: 2 },
  note: { fontSize: 17, lineHeight: 25, color: C.text, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, padding: 16, borderRadius: 12 },
});
