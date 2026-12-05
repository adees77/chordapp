import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { type SupabaseClient, createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** Null when app/.env has no Supabase settings: the app then runs on bundled songs only. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: Platform.OS === 'web' ? undefined : AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

let signingIn: Promise<void> | null = null;

/** Every user has a session: anonymous until they create an account. */
export async function ensureSession(client: SupabaseClient): Promise<void> {
  const { data } = await client.auth.getSession();
  if (data.session) return;
  signingIn ??= client.auth
    .signInAnonymously()
    .then(({ error }) => {
      if (error) throw error;
    })
    .finally(() => {
      signingIn = null;
    });
  await signingIn;
}
