// Supabase configuration. Replace these two values with your own project details.
const SUPABASE_URL = "https://nyynoxrclqalszuuaigy.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_OlVN5DoN2sBRxi8zVfDJhw_LvfDWYac";

if (SUPABASE_URL.startsWith("YOUR_") || SUPABASE_PUBLISHABLE_KEY.startsWith("YOUR_")) {
  console.warn("Supabase is not configured yet. Add your Project URL and Publishable Key in js/cloud.js.");
}

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
);
