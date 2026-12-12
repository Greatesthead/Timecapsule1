// Deletes the signed-in user's files and account. Deploy with JWT verification ON (default).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const BUCKET = 'capsule-files';

Deno.serve(async (req) => {
  const auth = req.headers.get('Authorization');
  if (!auth) return new Response('Not signed in', { status: 401 });

  // Who is calling? Use their own token, never a user id sent in the request body.
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: u, error: userErr } = await asUser.auth.getUser();
  if (userErr || !u.user) return new Response('Not signed in', { status: 401 });
  const uid = u.user.id;

  const admin = createClient(url, serviceKey);

  // Files live at {uid}/{capsuleId}/{file}
  const { data: folders } = await admin.storage.from(BUCKET).list(uid, { limit: 1000 });
  for (const f of folders ?? []) {
    const { data: files } = await admin.storage.from(BUCKET).list(`${uid}/${f.name}`, { limit: 1000 });
    const paths = (files ?? []).map((x) => `${uid}/${f.name}/${x.name}`);
    if (paths.length) await admin.storage.from(BUCKET).remove(paths);
  }

  // Deleting the user cascades to capsules, items, notifications and push tokens.
  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) return new Response(error.message, { status: 500 });
  return Response.json({ deleted: true });
});
