import { createBrowserClient } from "@supabase/ssr";

let client;
export function getSupabase() {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error("Add your Supabase URL and publishable key to Vercel Environment Variables.");
    client = createBrowserClient(url, key);
  }
  return client;
}