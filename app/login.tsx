import { useState } from 'react';
import { View, Text, TextInput, Pressable, Alert, StyleSheet } from 'react-native';
import { supabase } from '../lib/supabase';

export default function Login() {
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
    if (error) return Alert.alert('Error', error.message);
    if (mode === 'up') Alert.alert('Check your email', 'Confirm your address, then sign in.');
  }

  return (
    <View style={s.wrap}>
      <Text style={s.h1}>Send it to the future.</Text>
      <TextInput style={s.input} placeholder="Email" autoCapitalize="none"
        keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={s.input} placeholder="Password" secureTextEntry
        value={password} onChangeText={setPassword} />
      <Pressable style={s.btn} disabled={busy} onPress={() => submit('in')}>
        <Text style={s.btnT}>Sign in</Text>
      </Pressable>
      <Pressable onPress={() => submit('up')} disabled={busy}>
        <Text style={s.link}>Create account</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  h1: { fontSize: 28, fontWeight: '700', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 10, padding: 14, fontSize: 16 },
  btn: { backgroundColor: '#111', padding: 16, borderRadius: 10, alignItems: 'center' },
  btnT: { color: '#fff', fontSize: 16, fontWeight: '600' },
  link: { textAlign: 'center', color: '#06c', marginTop: 8 },
});
