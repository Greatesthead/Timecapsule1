# Time Capsule Vault

Send photos, videos and notes to your future self. Sealed until the date you pick.
Stack: Expo (React Native) + Supabase (Postgres, Auth, Storage, Edge Functions) + Resend + Expo Push.
All code is untested: it was written without being able to run it. Expect small fixes.

## Folder map
    app/, lib/                       the mobile app (login, capsules, create, view, video, push)
    supabase/migrations/001-003      database, in order
    supabase/schedule_email_worker.sql   cron for the email/push worker
    supabase/functions/send-unlock-emails   worker: email + push when a capsule unlocks
    encryption-spike/                OPTIONAL time-lock encryption test (not wired into the app)

## Setup, in order
1. Create a Supabase project. In the SQL editor run, in order:
   001_schema.sql, 002_video_quota.sql, 003_push_tokens.sql
2. Create the Expo app and install everything:

       npx create-expo-app@latest timecapsule && cd timecapsule
       npx expo install @supabase/supabase-js @react-native-async-storage/async-storage \
         react-native-url-polyfill expo-image-picker @react-native-community/datetimepicker \
         expo-video expo-notifications expo-device expo-constants
       npm install base64-arraybuffer tus-js-client

3. Delete the template's `app/` contents, then copy this zip's `app/` and `lib/` in.
4. Copy `.env.example` to `.env`; add your Supabase URL and ANON key (never the service key).
5. Email + push worker (needs a Resend API key):

       supabase functions deploy send-unlock-emails --no-verify-jwt
       supabase secrets set RESEND_API_KEY=re_xxx CRON_SECRET=a-long-random-string

   Then fill in `supabase/schedule_email_worker.sql` (project ref + same secret) and run it.
6. `npx expo start`. Push needs a real phone, an EAS project (`npx eas init`) and, on Android,
   a development build (Expo Go doesn't receive push).

## Good to know
- Free Supabase plan caps files at 50 MB. The 250 MB video limit needs Pro + a raised limit.
- Quota is 1 GB per user, enforced server-side. Video is your main long-term cost: plan pricing.
- Sealed content is blocked by the database (row-level security), but as the admin you can
  still read it. True "even I can't peek" needs the encryption spike (text + photos only).
- To test unlocking: in the SQL editor, set a capsule's `unlock_at` to the past. The app itself
  cannot do this. The cron flips it and the email/push goes out within a minute.

## Encryption spike (optional, do last)
See encryption-spike/README.md. Run roundtrip.mjs first; only if it passes, run its SQL
and I'll wire vault.ts into the create/view screens.
