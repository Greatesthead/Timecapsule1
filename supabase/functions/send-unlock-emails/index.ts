// Sends email + push for rows in public.notifications. Replaces the earlier version.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!;
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') ?? 'Time Capsule <onboarding@resend.dev>';
const CRON_SECRET = Deno.env.get('CRON_SECRET')!;

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return new Response('forbidden', { status: 403 });
  }

  const { data: pending, error } = await supabase
    .from('notifications')
    .select('id, user_id, capsule_id, capsules(title)')
    .is('sent_at', null)
    .limit(50);
  if (error) return new Response(error.message, { status: 500 });

  let sent = 0;
  for (const n of pending ?? []) {
    // Claim first so overlapping runs never double-send.
    const { data: claimed } = await supabase
      .from('notifications')
      .update({ sent_at: new Date().toISOString() })
      .eq('id', n.id).is('sent_at', null).select('id');
    if (!claimed?.length) continue;

    const cap: any = Array.isArray(n.capsules) ? n.capsules[0] : n.capsules;
    const title = cap?.title ?? 'Your capsule';

    const emailOk = await sendEmail(n.user_id, title).catch(() => false);
    const pushOk = await sendPush(n.user_id, n.capsule_id).catch(() => false);

    if (emailOk || pushOk) sent++;
    else await supabase.from('notifications').update({ sent_at: null }).eq('id', n.id); // retry
  }
  return Response.json({ sent });
});

async function sendEmail(userId: string, title: string): Promise<boolean> {
  const { data: u } = await supabase.auth.admin.getUserById(userId);
  const to = u?.user?.email;
  if (!to) return false;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to,
      subject: `🔓 "${title}" is ready to open`,
      html: `<p>Your time capsule <b>${escapeHtml(title)}</b> has unlocked.</p>
             <p>Open the app to see what past-you sent.</p>`,
    }),
  });
  return res.ok;
}

async function sendPush(userId: string, capsuleId: string): Promise<boolean> {
  const { data: rows } = await supabase.from('push_tokens').select('token').eq('user_id', userId);
  const tokens = (rows ?? []).map((r) => r.token);
  if (!tokens.length) return false;

  // Generic text: capsule titles stay off the lock screen.
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(tokens.map((to) => ({
      to,
      title: '🔓 A capsule just unlocked',
      body: 'Tap to see what past-you sent.',
      data: { capsuleId },
    }))),
  });
  if (!res.ok) return false;

  const { data: tickets } = await res.json();
  let ok = false;
  for (let i = 0; i < (tickets ?? []).length; i++) {
    const t = tickets[i];
    if (t.status === 'ok') ok = true;
    else if (t.details?.error === 'DeviceNotRegistered') {
      await supabase.from('push_tokens').delete().eq('token', tokens[i]); // prune dead tokens
    }
  }
  return ok;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
