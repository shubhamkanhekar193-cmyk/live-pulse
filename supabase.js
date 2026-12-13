
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.https://zqxekdeyuoobosrekoue.supabase.co;
const supabasePublishableKey =
  import.meta.env.sb_publishable_OyQ1CfDTfiKyG2p2R2lqZg_6_rl2erS;

export const supabaseConfigured =
  Boolean(supabaseUrl && supabasePublishableKey);

export const supabase = supabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey)
  : null;
