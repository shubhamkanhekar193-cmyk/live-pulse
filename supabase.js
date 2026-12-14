import { createClient } from '@supabase/supabase-js';

// The anon key is meant to be public. Protect your data with Row Level Security.
const supabaseUrl = 'https://zqxekdeyuoobosrekoue.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpxeGVrZGV5dW9vYm9zcmVrb3VlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxMjYwNjEsImV4cCI6MjExMjcwMjA2MX0.esFZipQN24JII0jhZU14WX1Lv7erqgYjd7TxhM-sn0g';

export const supabaseConfigured = true;

export const supabase = createClient(supabaseUrl, supabaseKey);
