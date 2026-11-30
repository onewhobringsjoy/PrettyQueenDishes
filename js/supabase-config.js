// Pretty Queen Dishes - Supabase configuration
// The publishable/anon key is intended for browser use.
// Never place a Supabase secret or service_role key in frontend code.

const SUPABASE_URL = "https://mjxyobpcqyemmieuwuqz.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_QpiLsfEvI0mcSr-sNiDugg_3Ps1wDdu";

if (!window.supabase) {
  console.error("Supabase library did not load. Check your internet connection.");
} else {
  window.pqdSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
}
