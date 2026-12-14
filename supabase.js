import { createClient } from '@supabase/supabase-js';

// PASTE YOUR TWO VALUES BETWEEN THE QUOTES BELOW
// Use only the PUBLISHABLE (or anon) key. Never the secret or service_role key.
const MY_SUPABASE_URL = '';
const MY_SUPABASE_KEY = '';

// Remove accidental spaces or quotes copied along with a value
const clean = (value) => (value || '').trim().replace(/^["']|["']$/g, '').trim();

let supabaseUrl = clean(MY_SUPABASE_URL || import.meta.env.https://zqxekdeyuoobosrekoue.supabase.co)
  .replace(/\/+$/, '')
  .replace(/\/rest\/v1$/, '');

// Add https:// if it was left out
if (supabaseUrl && !/^https?:\/\//.test(supabaseUrl)) {
  supabaseUrl = 'https://' + supabaseUrl;
}

const supabaseKey = clean(MY_SUPABASE_KEY || import.meta.env.eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpxeGVrZGV5dW9vYm9zcmVrb3VlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxMjYwNjEsImV4cCI6MjExMjcwMjA2MX0.esFZipQN24JII0jhZU14WX1Lv7erqgYjd7TxhM-sn0g);

export const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase = supabaseConfigured
  ? createClient(supabaseUrl, supabaseKey)
  : null;
