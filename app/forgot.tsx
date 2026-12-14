import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { C } from '../lib/theme';
import { showAlert } from '../lib/alert';

export default function Forgot() {
  const router = useRouter();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    if (!email.trim()) return showAlert('Enter your email');
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setBusy(false);
    if (error) return showAlert('Error', error.message);
    setStep('code');
  }

  async function reset() {
    if (password.length < 6) return showAlert('Password too short', 'Use at least 6 characters.');
    setBusy(true);
    const { error: e1 } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'recovery',
    });
    if (e1) {
      setBusy(false);
      return showAlert('Code not accepted', e1.message);
    }
    const { error: e2 } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (e2) return showAlert('Error', e2.message);
    showAlert('Password updated', 'You are now signed in.');
    router.replace('/');
  }

  return (
    <View style={s.wrap}>
      {step === 'email' ? (
        <>
          <Text style={s.h1}>Reset your password</Text>
          <Text style={s.p}>We will email you a code.</Text>
          <TextInput style={s.input} placeholder="Email" placeholderTextColor={C.muted}
            autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
          <Pressable style={[s.btn, busy && { opacity: 0.5 }]} disabled={busy} onPress={sendCode}>
            <Text style={s.btnT}>Send code</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={s.h1}>Check your email</Text>
          <Text style={s.p}>Enter the code we sent to {email.trim()} and choose a new password.</Text>
          <TextInput style={s.input} placeholder="Code from the email" placeholderTextColor={C.muted}
            keyboardType="number-pad" value={code} onChangeText={setCode} />
          <TextInput style={s.input} placeholder="New password" placeholderTextColor={C.muted}
            secureTextEntry value={password} onChangeText={setPassword} />
          <Pressable style={[s.btn, busy && { opacity: 0.5 }]} disabled={busy} onPress={reset}>
            <Text style={s.btnT}>Set new password</Text>
          </Pressable>
          <Pressable onPress={() => setStep('email')}>
            <Text style={s.link}>Use a different email</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  h1: { fontSize: 26, fontWeight: '700', color: C.text },
  p: { color: C.muted, fontSize: 15, lineHeight: 21, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: C.border, backgroundColor: C.field, color: C.text, borderRadius: 10, padding: 14, fontSize: 16 },
  btn: { backgroundColor: C.accent, padding: 16, borderRadius: 10, alignItems: 'center' },
  btnT: { color: C.onAccent, fontSize: 16, fontWeight: '600' },
  link: { textAlign: 'center', color: C.tan, marginTop: 8 },
});
