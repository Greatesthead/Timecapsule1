import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { registerForPush } from '../lib/push';
import Welcome from '../lib/Welcome';
import { C } from '../lib/theme';

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const onLogin = segments[0] === 'login';
    const onAuth = onLogin || segments[0] === 'forgot';
    if (!session && !onAuth) router.replace('/login');
    if (session && onLogin) router.replace('/');
  }, [session, ready, segments]);

  // Register this device for push once signed in.
  useEffect(() => {
    if (session) registerForPush().catch(() => {});
  }, [session?.user.id]);

  // Tapping a notification opens that capsule.
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
      const id = resp.notification.request.content.data?.capsuleId;
      if (id) router.push(`/capsule/${id}`);
    });
    return () => sub.remove();
  }, []);

  return (
    <>
    <StatusBar style="light" />
    <Stack
      screenOptions={{
        headerTitleAlign: 'center',
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.text,
        headerTitleStyle: { color: C.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: C.bg },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'My Capsules' }} />
      <Stack.Screen name="forgot" options={{ title: 'Reset password' }} />
      <Stack.Screen name="shared" options={{ title: 'Shared with me' }} />
      <Stack.Screen name="login" options={{ title: 'Baada' }} />
      <Stack.Screen name="new" options={{ title: 'New Capsule', presentation: 'modal' }} />
      <Stack.Screen name="capsule/[id]" options={{ title: 'Capsule' }} />
    </Stack>
    {showWelcome && <Welcome onDone={() => setShowWelcome(false)} />}
    </>
  );
}
