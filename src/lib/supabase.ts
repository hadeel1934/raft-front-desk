import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  'https://ncenqcqzmolamcwlazba.supabase.co',
  'sb_publishable_hcDfgDcpM80bvq50-wDInw_6NVR_rm9',
  { db: { schema: 'raft' } }
);
