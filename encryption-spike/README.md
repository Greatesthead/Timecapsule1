# Encryption spike

## Step 1: prove the idea (10 minutes, no app needed)
On your computer (Node 18+, internet on):

    mkdir spike && cd spike && npm init -y && npm i tlock-js
    # put roundtrip.mjs here
    node roundtrip.mjs

Expected: two PASS lines ("early unlock refused", "file recovered byte-for-byte").
If you see FAIL or an import error, send me the output. Likely just an API name that
differs in your tlock-js version.

## Step 2: only if step 1 passes
- Run `004_encryption.sql` in the Supabase SQL editor.
- `lib/vault.ts` is the app-side module (untested). Next I wire it into new.tsx
  (seal text + photos) and capsule/[id].tsx (open them after unlock).

## Honest limits
- Protects the CONTENT of text and photos. Title, unlock date and item count stay visible.
- Encrypted capsules have a final unlock date (key is locked to one drand round).
- Depends on the public drand network still running when the capsule opens.
- Video is not covered: 250 MB can't be encrypted in JS on a phone. Needs native chunked
  crypto (react-native-quick-crypto). Decide after the text/photo version works.
- tlock/drand is real, published cryptography, but this exact app code hasn't been audited.
