import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { supabaseEnv } from '../env';

// service_role: يتجاوز RLS. يُستخدم Server-side فقط وبعد التحقق من الهوية/الصلاحية.
export const admin = () =>
  createClient(supabaseEnv().NEXT_PUBLIC_SUPABASE_URL, supabaseEnv().SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
