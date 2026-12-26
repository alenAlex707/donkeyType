import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
// This key is meant to be public. The rules in supabase/schema.sql protect the data.
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Without these settings the game runs as before, just with no sign-in.
export const supabase = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null;
