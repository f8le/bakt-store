import { createBrowserClient } from '@supabase/ssr';
export const browserClient = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim());
