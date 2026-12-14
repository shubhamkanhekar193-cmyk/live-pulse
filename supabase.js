import { createClient } from '@supabase/supabase-js';

// PASTE YOUR TWO VALUES BETWEEN THE QUOTES BELOW
// Use only the PUBLISHABLE (or anon) key. Never the secret or service_role key.
const MY_SUPABASE_URL = '';
const MY_SUPABASE_KEY = '';

// Remove accidental spaces or quotes copied along with a value
const clean = (value) => (value || '').trim().replace(/^["']|["']$/g, '').trim();

let supabaseUrl = clean(MY_SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL)
  .replace(/\/+$/, '')
  .replace(/\/rest\/v1$/, '');

// Add https:// if it was left out
if (supabaseUrl && !/^https?:\/\//.test(supabaseUrl)) {
  supabaseUrl = 'https://' + supabaseUrl;
}

const supabaseKey = clean(MY_SUPABASE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY);

export const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase = supabaseConfigured
  ? createClient(supabaseUrl, supabaseKey)
  : null;
