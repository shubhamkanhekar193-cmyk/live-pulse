import { createClient } from '@supabase/supabase-js';

// Remove accidental spaces or quotes copied along with a value
const clean = (value) => (value || '').trim().replace(/^["']|["']$/g, '').trim();

// createClient needs the project URL only, without /rest/v1 at the end
const supabaseUrl = clean(import.meta.env.VITE_SUPABASE_URL)
  .replace(/\/+$/, '')
  .replace(/\/rest\/v1$/, '');

const supabasePublishableKey = clean(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const supabaseConfigured =
  /^https?:\/\//.test(supabaseUrl) && Boolean(supabasePublishableKey);

export const supabase = supabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey)
  : null;
