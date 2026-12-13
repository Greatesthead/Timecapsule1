import { View, Text, StyleSheet } from 'react-native';
import { C } from './theme';
import type { Notebook, EmailDraft } from './drafts';

function parse<T>(raw: string | null): T | null {
  try {
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function NotebookView({ raw }: { raw: string | null }) {
  const nb = parse<Notebook>(raw);
  if (!nb) return null;
  return (
    <View style={s.notebook}>
      {!!nb.title && <Text style={s.nbTitle}>{nb.title}</Text>}
      {nb.pages.map((p, i) => (
        <View key={i} style={s.page}>
          <Text style={s.pageNo}>Page {i + 1}</Text>
          {p.pins.length > 0 && (
            <View style={s.pins}>
              {p.pins.map((pin, k) => (
                <View key={k} style={s.pin}><Text style={s.pinT}>{pin.icon} {pin.label}</Text></View>
              ))}
            </View>
          )}
          <Text style={s.pageText}>{p.text}</Text>
        </View>
      ))}
    </View>
  );
}

export function EmailView({ raw }: { raw: string | null }) {
  const em = parse<EmailDraft>(raw);
  if (!em) return null;
  return (
    <View style={s.email}>
      {!!em.to && <Text style={s.meta}>To: {em.to}</Text>}
      {!!em.subject && <Text style={s.subject}>{em.subject}</Text>}
      <View style={s.rule} />
      <Text style={s.body}>{em.body}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  notebook: { gap: 10 },
  nbTitle: { color: C.text, fontSize: 20, fontWeight: '700' },
  page: { backgroundColor: '#EAD9BF', borderRadius: 8, padding: 16, gap: 8 },
  pageNo: { color: '#8A7660', fontSize: 12 },
  pins: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pin: { backgroundColor: '#A5472B', borderRadius: 14, paddingVertical: 4, paddingHorizontal: 10 },
  pinT: { color: '#F7EDE0', fontSize: 13 },
  pageText: { color: '#2A1D16', fontSize: 17, lineHeight: 28 },
  email: { backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 16, gap: 8 },
  meta: { color: C.muted, fontSize: 14 },
  subject: { color: C.text, fontSize: 18, fontWeight: '600' },
  rule: { height: 1, backgroundColor: C.border },
  body: { color: C.text, fontSize: 16, lineHeight: 24 },
});
