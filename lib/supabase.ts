import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// The build machine runs this file in plain Node, where phone storage doesn't exist.
const onPhone = typeof window !== 'undefined';

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      storage: onPhone ? AsyncStorage : undefined,
      autoRefreshToken: onPhone,
      persistSession: onPhone,
      detectSessionInUrl: false,
    },
  }
);

export type Capsule = {
  id: string;
  title: string;
  unlock_at: string;
  status: 'sealed' | 'unlocked';
  item_count: number;
  created_at: string;
};

export type Item = {
  id: string;
  type: 'photo' | 'video' | 'text' | 'email';
  storage_path: string | null;
  text_content: string | null;
};
