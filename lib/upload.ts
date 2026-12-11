import * as tus from 'tus-js-client';
import { supabase } from './supabase';

// Resumable upload to Supabase Storage (TUS). Retries on network drops.
export async function uploadVideo(
  uri: string,
  path: string,
  contentType: string,
  onProgress: (pct: number) => void
): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Not signed in');

  const blob = await (await fetch(uri)).blob();

  return new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(blob as any, {
      endpoint: `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/upload/resumable`,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: {
        authorization: `Bearer ${token}`,
        apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
      },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      chunkSize: 6 * 1024 * 1024, // required by Supabase
      metadata: {
        bucketName: 'capsule-files',
        objectName: path,
        contentType,
        cacheControl: '3600',
      },
      onError: reject,
      onProgress: (sent, total) => onProgress(Math.round((sent / total) * 100)),
      onSuccess: () => resolve(),
    });
    upload.start();
  });
}
