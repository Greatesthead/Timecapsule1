import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { C } from '../lib/theme';
import { showAlert } from '../lib/alert';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(mode: 'in' | 'up') {
    setBusy(true);
    const creds = { email: email.trim(), password };
    const { error } =
      mode === 'in'
        ? await supabase.auth.signInWithPassword(creds)
        : await supabase.auth.signUp(creds);
    setBusy(false);
    if (error) return showAlert('Error', error.message);
    if (mode === 'up') showAlert('Check your email', 'Confirm your address, then sign in.');
  }

  return (
    <View style={s.wrap}>
      <Text style={s.h1}>Send it to the future.</Text>
      <TextInput style={s.input} placeholderTextColor={C.muted} placeholder="Email" autoCapitalize="none"
        keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={s.input} placeholderTextColor={C.muted} placeholder="Password" secureTextEntry
        value={password} onChangeText={setPassword} />
      <Pressable style={s.btn} disabled={busy} onPress={() => submit('in')}>
        <Text style={s.btnT}>Sign in</Text>
      </Pressable>
      <Pressable onPress={() => submit('up')} disabled={busy}>
        <Text style={s.link}>Create account</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/forgot')} disabled={busy}>
        <Text style={s.link}>Forgot password?</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  h1: { fontSize: 28, fontWeight: '700', marginBottom: 12, color: C.text },
  input: { borderWidth: 1, borderColor: C.border, backgroundColor: C.field, color: C.text, borderRadius: 10, padding: 14, fontSize: 16 },
  btn: { backgroundColor: C.accent, padding: 16, borderRadius: 10, alignItems: 'center' },
  btnT: { color: C.onAccent, fontSize: 16, fontWeight: '600' },
  link: { textAlign: 'center', color: C.tan, marginTop: 8 },
});
