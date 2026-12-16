// Byt ut dessa två värden mot era egna nycklar från Supabase (Project Settings -> API)
const SUPABASE_URL = "https://uahexivlsqyvgfkadvxt.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_vhDDoFIBgmG5y4UA0SFcjw_0hohFlTr";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
